#!/usr/bin/env node
'use strict';
// Usage: node D48-gold-surplus.cjs CHECKOUT OUT [JOBS=8] [base|sinks|both] [N=24]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawn}=require('node:child_process');
const [ra,oa,jobs='8',arm0='base',n0='24',worker,mode,arm,seed0]=process.argv.slice(2);
const root=path.resolve(ra||'.'),out=path.resolve(oa||'/tmp/d48'),pin='39e07a5595b586982351a13d9530304b69a94869';
const files=['data.js','classes.js','worlds/v1.js','worlds/v2.js','world.js','content.js','unit_rules.js','game.js','company.js','faction.js','contract.js','evil_path.js','captains.js','scout.js','stats.js','morale.js','muster.js','battle.js'].filter(f=>fs.existsSync(path.join(root,'js',f)));
const names={
 resolveMission:'rewards',sell:'sales',tiebreakReward:'other_in',applyEffects:'event',captainJoin:'other_in',
 staffPayday:'staff_wage',scoutHireStaff:'staff_sign',staffInspect:'staff_inspect',contractCompany:'ext_sign',renewCompany:'ext_renew',
 hire:'hire',hireUnit:'hire',scoutHire:'hire',capTrialPay:'cap_join',promote:'promote',promoteMaster:'promote',refine:'refine',
 buy:'gear',buyHerb:'herb',upgrade:'facility',createCompany:'company',buildBranch:'branch',scoutSend:'scout_send',scoutHunt:'scout_hunt',
 scoutRefresh:'scout_refresh',scoutInspect:'scout_inspect',sponsorOperation:'sponsor',feast:'feast',retaliate:'other_out'
};
const sum=(a,f=x=>x)=>a.reduce((n,x)=>n+f(x),0);
function go(){
 const {run}=require(path.join(root,'tools/sim/bot.js')),seed=+seed0,days=[],flows={},points={},unknown={},sites={},ops={};
 let s,G,C,cash,initial,week,checks=0,short=0,wageSplitErrors=0,setCount=0,changed=false;
 // makeScript() prepends exactly 1 blank line and one var line per active *_KNOBS. This orchestrator uses only these four.
 let offset=2+['MOR','UNIT','PACE','SCOUT'].filter(k=>process.env['SIM_'+k+'_KNOBS']).length;
 const spans=files.map(f=>{const n=fs.readFileSync(path.join(root,'js',f),'utf8').split('\n').length, v=[offset,offset+n,f];offset+=n;return v;});
 const site=(frame)=>{const m=frame.match(/game-bundle\.js:(\d+):/);if(!m)return frame.trim();const n=+m[1],a=spans.find(([lo,hi])=>n>=lo&&n<hi);return a?a[2]+':'+(n-a[0]+1):'bundle:'+n;};
 const put=(day,k,x,at)=>{if(!x)return;const f=flows[day]??={};f[k]=(f[k]||0)+x;(sites[k]??={})[at]=((sites[k]??{})[at]||0)+1;(ops[day]??={})[k]=((ops[day]??{})[k]||0)+1;};
 function splitWages(d,where){
   const now=new Map(s.mercs.map(m=>[m.id,m])),ext=new Set(s.companies.map(c=>c.id));
   const full=where==='game.js:1587',defer=week.deferred;
   let wage=0,back=0,cap=0,upkeep=0;
   for(const m of week.ms){
     const after=now.get(m.id);if(!after||(!full&&(after.owed||0)>m.back))continue;
     wage+=m.w;
     if(defer.has(m.id))continue;
     if(m.cap)cap+=m.back;else back+=m.back;
   }
   for(const c of week.ext)if(ext.has(c.id))upkeep+=c.upkeep;
   const got=wage+back+cap+upkeep;checks++;if(!full)short++;
   if(got!==d){wageSplitErrors++;put(s.day,'pay_unallocated',d,where);return;}
   for(const [k,x] of Object.entries({wages:wage,member_back:back,captain_back:cap,ext_upkeep:upkeep}))put(s.day,k,x,where);
 }
 function wallet(g,ctx){
   G=g;C=ctx;s=g.state;cash=initial=s.gold;
   const old=g.weeklyPayday;g.weeklyPayday=function(){
     const ms=s.mercs.map(m=>({id:m.id,w:g.wage(m),back:m.owed||0,cap:g.isCaptain(m)}));
     const ext=g.extCompanies().filter(c=>g.upkeepDue(c,s.day)).map(c=>({id:c.id,upkeep:c.upkeep}));
     week={ms,ext,total:sum(ms,m=>m.w+m.back)+sum(ext,x=>x.upkeep)};week.deferred=new Set(g.capBackDefer(cash,week.total).map(m=>m.id));
     try{return old.apply(g,arguments);}finally{week=null;}
   };
   const staff=g.staffPayday;g.staffPayday=function(){const r=staff.apply(g,arguments);if(week)week.deferred=new Set(g.capBackDefer(cash,week.total).map(m=>m.id));return r;};
   Object.defineProperty(s,'gold',{enumerable:true,configurable:true,get:()=>cash,set(v){
     const d=v-cash;if(!d){cash=v;return;}setCount++;
     const stacks=String(new Error().stack).split('\n').slice(2);const game=stacks.find(x=>x.includes('game-bundle.js'))||stacks[0]||'unknown';
     const raw=game.match(/at (?:Object\.|Game\.)?([\w$]+)/)?.[1],where=site(game);let cat=names[raw];
     if(raw==='weeklyPayday'&&week&&d<0)splitWages(-d,where);
     else{
       if(cat==='event')cat=d>0?'other_in':'other_out';
       if(!cat){cat=d>0?'other_in':'other_out';if(!/^data\.js:(357|361|374)$/.test(where))unknown[where+' '+raw]=(unknown[where+' '+raw]||0)+1;}
       put(s.day,cat==='rewards'||cat==='sales'||cat==='other_in'?d>0?cat:'other_out':d<0?cat:'other_in',Math.abs(d),where);
     }
     cash=v;
   }});
 }
 function capacity(){
   const v=vm.runInContext('JSON.parse(JSON.stringify({fac:FACILITIES,prov:PROVINCE_KEYS}))',C);
   const fac=Object.entries(v.fac).flatMap(([k,x])=>Array.from({length:Math.max(0,x.max-s.facilities[k])},(_,i)=>Math.round(x.baseCost*Math.pow(1.8,s.facilities[k]+i))));
   const branch=v.prov.filter(k=>G.canBranch(k)).map(k=>G.branchCost(k));
   const items=[...s.inventory,...s.mercs.flatMap(m=>Object.values(m.equip||{}).filter(Boolean))];
   const seen=new Set();const ref=items.filter(x=>{if(seen.has(x.id))return false;seen.add(x.id);return G.canRefine(x.id);});
   const r=ref.flatMap(it=>Array.from({length:G.REFINE_MAX-(it.ref||0)},(_,i)=>G.refineCost({...it,ref:(it.ref||0)+i})));
   const zero=ref.flatMap(it=>{
     const pre=it.base0||it.bonus;const k=(it.ref||0)+1;if(Object.keys(pre).every(s=>Math.round(pre[s]*(1+0.05*k))===it.bonus[s]))return [G.refineCost(it)];return [];
   });
   const shop=s.shop.map(it=>G.shopPrice(it));
   const a={facility:[fac.length,sum(fac)],branch:[branch.length,sum(branch)],refine:[r.length,sum(r)],gear:[shop.length,sum(shop)]};
   const budget=sum(Object.values(a),x=>x[1]);return {a,budget,left:Math.max(0,s.gold-budget),zero:[zero.length,sum(zero)],rawGold:s.gold};
 }
 let lastD=0,meta;
 const obs=(g,ctx)=>{
   if(g.state!==s)changed=true;
   const t=s.day;lastD=t;meta??={pace:s.paceRule||0,scout:s.scoutRule||0,mode:s.resolve,mor:ctx.Stats.MOR.ON};
   days.push([t,s.gold]);
   if(([60,120,160,200,250,300].includes(t)||(t>120&&t%10===0&&['both','sinks'].includes(arm0)))&&!points[t])points[t]={...capacity()};
 };
 const R=run(seed,299,'all',{resolve:'battle',sinks:mode==='sinks'?['refine','sponsor']:[],onStart:wallet,onDay:obs});
 if(changed||lastD>300||R.day>300||meta.mode!=='battle'||meta.mor!==0||meta.scout!==+(arm==='scout')||meta.pace!==(arm==='scout'?8:0))throw Error(JSON.stringify({R,meta,changed,lastD}));
 if(days.at(-1)?.[0]===s.day)days.pop();days.push([s.day,s.gold]);
 points[s.day]??=capacity();points[s.day].terminal=true;
 const cashOut=new Set(['rewards','sales','other_in']),net=(a)=>sum(Object.entries(a||{}),([k,x])=>cashOut.has(k)?x:-x);
 const balance=initial+sum(Object.values(flows),net);
 if(balance!==s.gold)throw Error('cash balance mismatch '+JSON.stringify({balance,cash,initial,R:R.gold,arm,seed}));
 const intervals={};
 for(const [d,k] of Object.entries(flows)){ const end=Math.min(s.day,Math.ceil(+d/10)*10),q=intervals[end]??={day:end,flow:{},ops:{}};for(const [z,n] of Object.entries(k))q.flow[z]=(q.flow[z]||0)+n;for(const [z,n] of Object.entries(ops[d]||{}))q.ops[z]=(q.ops[z]||0)+n; }
 for(const [d,n] of days)if(d%10===0||d===s.day)(intervals[d]??={day:d,flow:{},ops:{}}).open=n;
 for(const [p,a] of Object.entries(intervals))a.end=initial+sum(Object.entries(flows).filter(([d])=>+d<=a.day),([d,k])=>net(k));
 const result={pin,arm,mode,seed,initial,points,intervals:Object.values(intervals),days,flows,ops,sites,unknown,checks,short,wageSplitErrors,setCount,finish:{day:R.day,over:R.over||null,gold:R.gold,rank:R.rank,sinks:R.sinks||null}};
 const file=path.join(out,mode+'-'+arm+'-'+seed+'.json');fs.writeFileSync(file+'.tmp',JSON.stringify(result));fs.renameSync(file+'.tmp',file);
 console.log(mode,arm,seed,R.day,R.over||'cap',R.gold,'pay',checks,'unallocated',wageSplitErrors,'unmapped',Object.keys(unknown).length);
}
if(worker==='--worker')go();else if(arm0==='summary')summary();else if(arm0==='edges')edges();else(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const runs=(arm0==='both'?['base','sinks']:[arm0]).flatMap(m=>['basic','scout'].flatMap(a=>Array.from({length:+n0},(_,i)=>[m,a,i+1])));
 const todo=runs.filter(([m,a,s])=>!fs.existsSync(path.join(out,m+'-'+a+'-'+s+'.json')));
 async function lane(){while(todo.length){
  const [m,a,s]=todo.shift();const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('SIM_')));
  Object.assign(env,{SIM_ROOT:root,SIM_MOR_KNOBS:'{"on":0}'});
  if(a==='scout')Object.assign(env,{SIM_UNIT_KNOBS:'{"on":true}',SIM_PACE_KNOBS:'{"on":true}',SIM_SCOUT_KNOBS:'{"on":true}'});
  await new Promise((ok,no)=>{const p=spawn(process.execPath,[__filename,root,out,jobs,arm0,n0,'--worker',m,a,s],{env,stdio:'inherit'});p.once('error',no);p.once('exit',v=>v===0?ok():no(Error([m,a,s,v].join(' '))));});
 }}
 await Promise.all(Array.from({length:Math.min(todo.length,+jobs)},lane));
})().catch(e=>{console.error(e);process.exitCode=1;});

function summary(){
 const income=new Set(['rewards','sales','other_in']);
 const quant=(a,p)=>{const v=[...a].sort((x,y)=>x-y);if(!v.length)return null;const j=(v.length-1)*p,l=Math.floor(j);return Math.round(v[l]+(v[Math.ceil(j)]-v[l])*(j-l));};
 const describe=a=>({n:a.length,p50:quant(a,.5),p90:quant(a,.9)});
 const add=(a,b)=>{for(const [k,x] of Object.entries(b||{}))a[k]=(a[k]||0)+x;return a;};
 const io=f=>[sum(Object.entries(f),([k,x])=>income.has(k)?x:0),sum(Object.entries(f),([k,x])=>income.has(k)?0:x)];
 const goldAt=(r,d)=>r.initial+sum(Object.entries(r.flows).filter(([t])=>+t<=d),([t,f])=>{const [i,o]=io(f);return i-o;});
 const all=fs.readdirSync(out).filter(f=>/^(base|sinks)-(basic|scout)-\d+\.json$/.test(f)).map(f=>JSON.parse(fs.readFileSync(path.join(out,f),'utf8')));
 const results={};
 for(const arm of ['basic','scout']){
  const base=all.filter(r=>r.arm===arm&&r.mode==='base').sort((a,b)=>a.seed-b.seed), sinks=all.filter(r=>r.arm===arm&&r.mode==='sinks').sort((a,b)=>a.seed-b.seed);
  const phases=[[1,60],[61,120],[121,200],[201,300]].map(([lo,hi])=>{
   const r=base.filter(x=>x.finish.day>=lo),now=r.map(x=>goldAt(x,Math.min(x.finish.day,hi)));
   const flow={},ops={};let personDays=0;
   for(const x of r){personDays+=Math.min(x.finish.day,hi)-lo+1;for(let d=lo;d<=Math.min(x.finish.day,hi);d++){add(flow,x.flows[d]);add(ops,x.ops[d]);}}
   return {lo,hi,stage:describe(now),completedHi:r.filter(x=>x.finish.day>=hi).length,personDays,flow,ops,io:io(flow)};
  });
  const ten=Array.from({length:30},(_,i)=>10*(i+1)).map(d=>{
   const rr=base.filter(x=>x.finish.day>d-10),full=rr.filter(x=>x.finish.day>=d),flow={};let personDays=0;
   for(const r of rr){personDays+=Math.min(d,r.finish.day)-(d-10);for(let x=d-9;x<=Math.min(d,r.finish.day);x++)add(flow,r.flows[x]);}
   return {d,stage:describe(full.map(r=>goldAt(r,d))),partial:rr.length-full.length,personDays,flow,io:io(flow)};
  }).filter(x=>x.personDays);
  const budget=[60,120,160,200,250,300,'end'].map(d=>{
   const s=base.map(r=>r.points[d==='end'?r.finish.day:d]).filter(Boolean);
   const col=k=>describe(s.map(v=>v.a[k][1])),endCash=s.map(v=>v.rawGold);
   return {d,cash:describe(endCash),gear:col('gear'),facility:col('facility'),branch:col('branch'),refine:col('refine'),
    total:describe(s.map(v=>v.budget)),leftBasic:describe(s.map(v=>Math.max(0,v.rawGold-v.a.gear[1]-v.a.facility[1]))),
    leftWithBranch:describe(s.map(v=>Math.max(0,v.rawGold-v.a.gear[1]-v.a.facility[1]-v.a.branch[1]))),
    leftAll:describe(s.map(v=>v.left)),nLeftAll:s.filter(v=>v.left>0).length,
    refineOptions:sum(s,v=>v.a.refine[0]>0?1:0),zero:sum(s,v=>v.zero[0]>0?1:0),zeros:sum(s,v=>v.zero[0])};
  });
  const r0=base.filter(r=>sinks.some(x=>x.seed===r.seed));
  const endings=a=>a.reduce((p,r)=>{const q=r.finish.over||'D300';p[q]=(p[q]||0)+1;return p;},{});
  const byPair=sinks.map(r=>{const b=r0.find(v=>v.seed===r.seed),day=Math.min(b?.finish.day||0,r.finish.day);return {seed:r.seed,day,delta:day?goldAt(r,day)-goldAt(b,day):null,end:r.finish.day,base:b?.finish.day,sinks:r.finish.sinks};});
  results[arm]={n:base.length,ends:endings(base),endDay:describe(base.map(x=>x.finish.day)),endGold:describe(base.map(x=>x.finish.gold)),phases,ten,budget,ledger:{
    weekly:sum(base,x=>x.checks),short:sum(base,x=>x.short),unallocated:sum(base,x=>x.wageSplitErrors),writes:sum(base,x=>x.setCount),
    sites:base.reduce((p,r)=>{for(const [k,x] of Object.entries(r.sites))add(p[k]??={},x);return p;},{}),unknown:base.reduce((p,r)=>add(p,r.unknown),{}),
  },comparison:{paired:byPair,endBefore:describe(r0.map(x=>x.finish.gold)),endAfter:describe(sinks.map(x=>x.finish.gold)),sameDayDelta:describe(byPair.map(x=>x.delta).filter(x=>x!=null)),endingsBefore:endings(r0),endingsAfter:endings(sinks),refine:describe(sinks.map(x=>x.finish.sinks?.refineGold||0)),sponsor:describe(sinks.map(x=>x.finish.sinks?.sponsorGold||0))}};
 }console.log(JSON.stringify(results,null,2));
}

function edges(){
 const {makeScript,mulberry}=require(path.join(root,'tools/sim/bot.js'));
 const m=Object.create(Math);m.random=mulberry(480024);
 const c=vm.createContext({Math:m,console,localStorage:{setItem(){},getItem(){return null;},removeItem(){}}});
 makeScript(['battle.js'],'var UNIT_KNOBS={on:true};var PACE_KNOBS={on:true};var SCOUT_KNOBS={on:true};').runInContext(c);
 const v=vm.runInContext(`(()=>{
  const g=Game;g.newGame('battle');g.chooseStarter(STARTER_CAPTAINS[0]);const s=g.state;s.day=200;s.gold=100000;s.facilities.dorm=5;
  const D={facility:Object.fromEntries(Object.entries(FACILITIES).map(([k,a])=>[k,{max:a.max,total:Array.from({length:a.max},(_,i)=>Math.round(a.baseCost*Math.pow(1.8,i))).reduce((x,y)=>x+y,0)}])),
    branches:PROVINCE_KEYS.length,branchRange:[Math.min(...PROVINCE_KEYS.map(k=>g.branchCost(k))),Math.max(...PROVINCE_KEYS.map(k=>g.branchCost(k)))],
    staff:SCOUT_RULES.staff.wage.map((w,i)=>[w,g.staffFeeOf(i)]),capFees:{...SCOUT_RULES.capEvent.fee},herb:HERB_PRICE};
  const p=s.mercs[0];s.mercs=[p];p.status='idle';p.morale=100;p.fatigue=0;
  const f={before:[s.gold,p.morale,p.fatigue],cost:g.feastCost(),blockedBefore:g.feastBlock()};g.feast();f.after=[s.gold,p.morale,p.fatigue];f.usedWeek=!g.feastReady();
  const sc=g.scoutState();s.staff={keeper:{name:'대조 A',g:0,wage:g.staffWage(0)}};sc.staffCards=[{key:'d48-keeper',role:'keeper',name:'대조 B',g:0,lo:0,hi:0,known:true,until:s.day+2,from:'home'}];
  const t={before:[s.gold,g.staffFx('keeper','morale'),s.staff.keeper.wage],cost:g.staffAsk(sc.staffCards[0])};const q=g.scoutHireStaff('d48-keeper');t.after=[s.gold,g.staffFx('keeper','morale'),s.staff.keeper.wage];t.hired=!!q;
  const r={id:700001,tier:5,bonus:{str:8,int:8},name:'D48 왕홀 사본'};s.inventory=[r];
  const levels=[];for(let i=0;i<g.REFINE_MAX;i++){const price=g.refineCost(r),prev={...r.bonus};if(!g.refine(r.id))throw Error('refine not possible');levels.push([r.ref,price,prev,{...r.bonus}]);}
  return {D,feast:f,sameStaff:t,refine:levels};
 })()`,c);
 console.log(JSON.stringify(v,null,2));
}
