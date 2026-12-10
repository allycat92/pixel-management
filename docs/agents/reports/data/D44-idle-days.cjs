#!/usr/bin/env node
'use strict';
// D44 / 58b1c0b. Usage: node D44-idle-days.cjs /path/to/pinned-checkout OUTDIR [jobs=6|--summary] [seed-count=24] [days=160]
// Keeps the default battle/roll knobs except Q109's three switches in the scouting arm.
const fs = require('node:fs'), path = require('node:path');
const {spawn} = require('node:child_process');
const vm = require('node:vm');
const [rootArg, outArg, j='6', n='24', d='160', worker, arm, seedArg] = process.argv.slice(2);
const root=path.resolve(rootArg||'.'), dir=path.resolve(outArg||'/tmp/d44-output');
const N=Number(n), days=Number(d), jobs=Number(j);
const pinned='58b1c0b9239fdb35c5846c6c88f52d611f003a11', recVersion=2;
const kinds=['normal','support','story','trial','seal','boss','otherBattle'];
const sum=(a)=>a.reduce((t,x)=>t+x,0);
function observe(G,ctx) {
  const s=G.state, ready=s.companies.filter(c=>!c.missionId), clean=c=>G.availableMembers(c);
  const avail=new Map(ready.filter(c=>c.own).map(c=>[c.id,clean(c)]));
  const members=[...avail.values()].flat(), manual=members.length, auto=members.filter(m=>m.fatigue<80).length;
  const board=Object.fromEntries(kinds.map(k=>[k,0])), all={...board}, defaults={...board}, full={...board};
  const block={stale:0,storyHero:0,noIdle:0,exhausted:0,external:0,noMember:0,headcount:0,underfillSupport:0};
  const stars={}, levels={}, supportCount={}, normalDuration={};
  for(const q of s.contracts){
    const trial=G.capTrialHit(q).length>0, kind=q.lmFeather?'seal':q.boss||q.scourge?'boss':q.capStory?'trial':q.story?'story':q.campaign?(q.campaign.champ&&!q.campaign.lead&&!q.final?'support':'otherBattle'):trial?'trial':'normal';
    // Posted rank is checked on publishing; level/stars and stated headcount are not hard dispatch locks.
    // Story requires its actual hero; final kings require own companies; count manually selectable tired units separately.
    board[kind]++;
    if ((q.lmFeather&&G.lmStale(q))||G.capStale(q)||G.deadTarget(q)){block.stale++;continue;}
    const allowed=ready.filter(c=>c.own||(!q.kings&&!G.extRefusal(c,q)));
    let a=allowed.filter(c=>!q.story||c.own&&avail.get(c.id).some(m=>m.hero===q.story.hero));
    if(q.story&&!a.length&&ready.length){block.storyHero++;continue;}
    if(!a.length){block[ready.length?'external':'noIdle']++;continue;}
    const sizes=a.map(c=>c.own?avail.get(c.id).length:c.size).filter(Boolean);
    if(!sizes.length){block.noMember++;continue;}
    all[kind]++;
    const nas=a.map(c=>c.own?avail.get(c.id).filter(m=>m.fatigue<80||m.hero&&m.hero===q.story?.hero).length:c.size).filter(Boolean);
    if(!nas.length){block.exhausted++;continue;}
    defaults[kind]++;
    const slots=G.dispatchSlots(q);
    const need=q.size||1, have=sum(nas.sort((x,y)=>y-x).slice(0,slots));
    if(have>=need)full[kind]++;else {block.headcount++;if(kind==='support')block.underfillSupport++;}
    stars[q.level]=(stars[q.level]||0)+1;
    if(!q.campaign&&!q.story&&!q.boss&&!q.capStory&&!q.lmFeather&&!q.scourge) {
      levels[q.level]=(levels[q.level]||0)+1;
      normalDuration[q.days]=(normalDuration[q.days]||0)+1;
    }
    if(kind==='support')supportCount[q.campaign.side||'none']=(supportCount[q.campaign.side||'none']||0)+1;
  }
  const gold=s.gold, wage=G.weeklyWageTotal()+G.weeklyUpkeepTotal()+(s.staff?G.staffWageTotal():0);
  const FAC=vm.runInContext('FACILITIES',ctx);
  const facOptions=Object.keys(FAC).filter(k=>s.facilities[k]<FAC[k].max).map(k=>[k,G.facilityCost(k)]);
  const promoOptions=s.mercs.filter(m=>m.status!=='quest').flatMap(m=>G.canMaster(m)?[[m.id,2,G.promoteCost(2)]]:G.canPromote(m)?[[m.id,1,G.promoteCost(1)]]:[]);
  const staffOptions=s.staff?G.staffCards().filter(c=>c.until>=s.day&&G.staffSeatOpen(c.role)).map(c=>[c.role,G.staffAsk(c),G.staffCardUp(c)]):[];
  const prices=[...facOptions.map(x=>x[1]),...promoOptions.map(x=>x[2]),...staffOptions.filter(x=>x[2]).map(x=>x[1])];
  const wallet=(limit)=>[facOptions.filter(x=>x[1]<=limit).length,promoOptions.filter(x=>x[2]<=limit).length,staffOptions.filter(x=>x[2]&&x[1]<=limit).length];
  const rumors=G.capRumorUnmet?.()||[];
  const rumorOptions=rumors.map(k=>{const I=G.capRumorInfo(k);if(!I)return [k,null,null,false];if(I.contact)return [k,I.p,0,true];const p=I.can?I.p:G.capRumorAlt(k);return [k,p,p?G.branchCost(p):null,false];});
  const trips=s.missions.map(m=>[m.contract.title,m.returnDay-s.day,m.returnDay-m.startDay,m.units.map(u=>u.companyId),m.contract.campaign?1:0]);
  return {day:s.day,rank:G.rank().name,rankIndex:G.rankIndex(),gold,wage,onPayReserve:gold>=wage,own:s.companies.filter(c=>c.own).length,coManual:avail.size?[...avail.values()].filter(a=>a.length).length:0,coAuto:[...avail.values()].filter(a=>a.some(m=>m.fatigue<80)).length,
    manual,auto,reserveIdle:s.mercs.filter(m=>m.status==='idle'&&m.companyId==null).length,ext:ready.filter(c=>!c.own).length,
    board,all,defaults,full,block,stars,levels,supportCount,normalDuration,
    buy:wallet(gold),safeBuy:wallet(gold-wage),anyPrice:prices.length,skillStaffAny:staffOptions.filter(x=>x[1]<=gold).length,minPrice:prices.length?Math.min(...prices):null,
    rumors:rumorOptions,branchNow:rumorOptions.filter(x=>x[1]&&x[2]>0&&x[2]<=gold).length,branchSafe:rumorOptions.filter(x=>x[1]&&x[2]>0&&x[2]<=gold-wage).length,
    branchPending:rumorOptions.filter(x=>x[3]).length,trips};
}
const file=(a,s)=>path.join(dir,a+'-'+s+'.json');
const optionKinds=(r,key)=>kinds.filter(k=>r[key][k]>0);
const hasBuy=r=>sum(r.buy)+r.branchNow>0;
const safeBuy=r=>sum(r.safeBuy)+r.branchSafe>0;
const metrics={
  noLegal:r=>sum(Object.values(r.all))===0,
  sameLegalNoBuy:r=>optionKinds(r,'all').length===1&&!hasBuy(r),
  narrowRecommended:r=>optionKinds(r,'full').length<=1&&!safeBuy(r),
};
function runs(rows, test){
  const out=[];let start=null;
  rows.forEach((r,i)=>{if(test(r)&&start==null)start=r.day;
    if(start!=null&&(!test(r)||i===rows.length-1)){
      const end=test(r)?r.day:r.day-1;out.push({start,end,length:end-start+1});start=null;
    }});
  return out;
}
const median=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length?(b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2:null;};
function summarize(arm, data) {
  const flat=data.flatMap(g=>g.rows.map(r=>({...r,seed:g.result.seed}))), bins=[];
  for(let day=1;day<=days;day+=10){
    const fr=flat.filter(r=>r.day>=day&&r.day<day+10);
    bins.push({day,n:fr.length,seeds:new Set(fr.map(r=>r.seed)).size,counts:Object.fromEntries(Object.entries(metrics).map(([k,f])=>[k,fr.filter(f).length])),
      autoMen:median(fr.map(r=>r.auto)),autoCo:median(fr.map(r=>r.coAuto)),legalN:median(fr.map(r=>sum(Object.values(r.all)))),readyKinds:Object.fromEntries(kinds.map(k=>[k,fr.filter(r=>r.all[k]>0).length]))});
  }
  const causes={
    emptyBoard:r=>!sum(Object.values(r.board)),noHomeWithTrip:r=>r.own>0&&r.coManual===0&&r.trips.length>0,
    anyLongAway:r=>r.trips.some(t=>t[2]>=4),longLeft2:r=>r.trips.some(t=>t[2]>=4&&t[1]>=2),
    manualOnly:r=>optionKinds(r,'all').length>0&&!optionKinds(r,'defaults').length,
    noDefault:r=>!optionKinds(r,'defaults').length,
    belowRecommended:r=>optionKinds(r,'defaults').length>0&&!optionKinds(r,'full').length,
    supportShort:r=>r.defaults.support>0&&r.block.underfillSupport>0,
    supportAllShort:r=>r.defaults.support>0&&!r.full.support,
    soleSupport:r=>optionKinds(r,'all').join(',')==='support',
    recommendOnlySupport:r=>optionKinds(r,'full').join(',')==='support',
    shortNormalMissing:r=>!(r.normalDuration[1]||r.normalDuration[2]),
    noLiteralBuy: r=>!hasBuy(r),
    paycheckBudgetOnly:r=>hasBuy(r)&&!safeBuy(r),
    goldBlocksAll:r=>!hasBuy(r)&&r.anyPrice>0&&r.gold<r.minPrice,
    noPurchaseCandidate:r=>r.anyPrice===0,
    branchPending:r=>r.branchPending>0,
  };
  const series={};
  for(const [k,test] of Object.entries(metrics)){
    const subset=flat.filter(test),rr=data.flatMap(g=>runs(g.rows,test).map(r=>({...r,seed:g.result.seed})));
    rr.sort((a,b)=>b.length-a.length||a.seed-b.seed||a.start-b.start);
    series[k]={n:subset.length,episodes:rr.length,median:median(rr.map(r=>r.length)),max:rr[0]?.length??0,
      seeds:new Set(rr.map(r=>r.seed)).size,top:rr.slice(0,4),
      causes:Object.fromEntries(Object.entries(causes).map(([name,f])=>[name,subset.filter(f).length]))};
  }
  const slice=(a,b)=>{const sub=flat.filter(r=>r.day>=a&&r.day<=b);return {n:sub.length,seeds:new Set(sub.map(r=>r.seed)).size,
    metric:Object.fromEntries(Object.entries(metrics).map(([k,f])=>[k,sub.filter(f).length])),
    cause:Object.fromEntries(Object.entries(causes).map(([k,f])=>[k,sub.filter(f).length])),
    autoMen:median(sub.map(r=>r.auto)),autoCo:median(sub.map(r=>r.coAuto)),
    legalN:median(sub.map(r=>sum(Object.values(r.all)))), purchases:median(sub.map(r=>sum(r.buy))), safePurchases:median(sub.map(r=>sum(r.safeBuy)))
  };};
  return {arm,n:flat.length,games:data.length,endings:data.filter(x=>x.result.over).length,bin:bins,series,
    earliestEnding:Math.min(...data.filter(x=>x.result.over).map(x=>x.result.day)),
    windows:{'64–77':slice(64,77),'88–89':slice(88,89),'41–110':slice(41,110),'1–160':slice(1,160)},
    seed2:data.find(x=>x.result.seed===2)?.rows.filter(r=>r.day>=64&&r.day<=77),
    seed24:data.find(x=>x.result.seed===24)?.rows.filter(r=>r.day>=88&&r.day<=89)};
}
if(j==='--summary'){
  const dataFor=a=>fs.readdirSync(dir).filter(f=>f.startsWith(a+'-')&&f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(path.join(dir,f)))).sort((x,y)=>x.result.seed-y.result.seed);
  for(const a of ['basic','scout']){
    const data=dataFor(a);if(!data.length||data.length>N)throw Error('unexpected number of runs: '+data.length);
    if(data.some(x=>x.recVersion!==recVersion||x.pinned!==pinned))throw Error('stale cache; rerun the worker');
    fs.writeFileSync(path.join(dir,'summary-'+a+'.json'),JSON.stringify(summarize(a,data),null,2));
  }
}else if(worker==='--worker'){
  const {run}=require(path.join(root,'tools','sim','bot.js'));
  const seed=Number(seedArg), rows=[];let mode;
  const result=run(seed,days,'all',{resolve:'battle',onDay(G,ctx){
    if(G.state.day<=days){mode??=[G.state.paceRule||0,G.state.scoutRule||0,G.state.resolve];rows.push(observe(G,ctx));}
  }});
  if(!mode||mode[2]!=='battle'||(arm==='scout'?(mode[0]!==8||mode[1]!==1):(mode[0]!==0||mode[1]!==0)))throw new Error('unexpected knobs '+JSON.stringify(mode));
  if(!rows.length||rows.some((x,i)=>x.day!==i+1))throw new Error('non-consecutive observations');
  const p=file(arm,seed),tmp=p+'.tmp';fs.writeFileSync(tmp,JSON.stringify({recVersion,pinned,arm,mode,result,rows}));fs.renameSync(tmp,p);
  console.log([arm,seed,rows.length,result.over||'through-cap',result.completed,result.failed].join(' '));
}else (async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const pairs=Array.from({length:N},(_,i)=>[['basic',i+1],['scout',i+1]]).flat().filter(([a,s])=>{try{const p=JSON.parse(fs.readFileSync(file(a,s)));return p.recVersion!==recVersion||p.pinned!==pinned||!(p.rows.length===days||p.result.over&&p.rows.length<=days);}catch{return true;}});
  async function runOne(a,s){
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('SIM_')));
    Object.assign(env,{SIM_ROOT:root});if(a==='scout')Object.assign(env,{SIM_UNIT_KNOBS:'{"on":true}',SIM_PACE_KNOBS:'{"on":true}',SIM_SCOUT_KNOBS:'{"on":true}'});
    await new Promise((resolve,reject)=>{const p=spawn(process.execPath,[__filename,root,dir,j,n,d,'--worker',a,String(s)],{env,stdio:'inherit'});p.once('error',reject);p.once('exit',c=>c===0?resolve():reject(new Error(a+' '+s+' failed '+c)));});
  }
  await Promise.all(Array.from({length:Math.min(jobs,pairs.length)},async()=>{for(let x;(x=pairs.shift());)await runOne(...x);}));
})().catch(e=>{console.error(e);process.exitCode=1;});

