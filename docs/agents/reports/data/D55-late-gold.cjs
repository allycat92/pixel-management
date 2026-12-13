#!/usr/bin/env node
'use strict';
// D55_ROOT=/path/to/6915786 node D55-late-gold.cjs basic|scout SEED OUTPUT [sinks|control]
// Writes one daily ledger and an unchanged D300 save to OUTPUT, never game files.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const [mode,seedArg,out,variant='stock']=process.argv.slice(2),seed=+seedArg;
if(!['basic','scout'].includes(mode)||!Number.isInteger(seed)||seed<1||!out||!['stock','sinks','control'].includes(variant))throw Error('D55-late-gold.cjs basic|scout SEED OUTPUT [sinks|control]');
const root=path.resolve(process.env.D55_ROOT||process.cwd());
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=root;
process.env.SIM_UNIT_KNOBS=process.env.SIM_PACE_KNOBS='{"on":true}';
if(mode==='scout')process.env.SIM_SCOUT_KNOBS='{"on":true}';
const {run}=require(path.join(root,'tools/sim/bot.js'));
const SITES={
 weeklyPayday:'pay', resolveMission:'mission', upgrade:'facility', createCompany:'company',
 contractCompany:'externalSign', renewCompany:'externalRenew', sponsorOperation:'sponsor',
 applyEffects:'storyChoice', tiebreakReward:'tiebreak', captainJoin:'captainJoin', retaliate:'theft',
 buildBranch:'branch', promote:'promotion', promoteMaster:'master', feast:'feast', hireUnit:'hireUnit',
 hire:'hireSpecial', buy:'shop', sell:'sell', refine:'refine', buyHerb:'herb', nextDay:'event',
 scoutHire:'scoutHire', scoutInspect:'scoutInfo', scoutRefresh:'scoutInfo', scoutSend:'scoutSend',
 scoutHunt:'scoutSend', scoutHireStaff:'staffHire', staffInspect:'staffInfo', staffPayday:'staffWage',
 capTrialPay:'captainTrial', annex:'world',
};
const kind=q=>q.final?'final':q.kings?'kings':q.sponsored?'sponsored':q.relief?'relief':q.story?'story':q.capStory?'captainStory':q.boss?'boss':q.campaign?'campaign':'normal';
const md5=x=>crypto.createHash('md5').update(JSON.stringify(x)).digest('hex');
let G,CTX,init,cur,pg,tx=[],daily=[],mission,pay,hire,prov,fac,unknown={},shortPay=0;
function add(cat,amount){if(amount)tx.push([G.state.day,cat,amount]);}
const isFull=(o,max)=>Object.entries(max).filter(([k,f])=>o[k]<f.max).map(([k])=>k);
function snapshot(){
 const g=G,s=g.state, rank=g.rank().name,facOpen=isFull(s.facilities,fac),fCost=facOpen.map(k=>g.facilityCost(k));
 let bOpen=[],bLock={},rOpen=[],rIdleLeft=0,rAway=0,rAwayLeft=0,rScount=0;
 for(const key of prov){if(g.canBranch(key))bOpen.push(g.branchCost(key));else{const w=g.canBranchWhy(key);bLock[w]=(bLock[w]||0)+1;}}
 const items=[...s.inventory.map(i=>[i,false]),...s.mercs.flatMap(m=>Object.values(m.equip||{}).filter(Boolean).map(i=>[i,m.status==='quest']))];
 for(const [it,away] of items){if(it.tier!==5||it.loan||(it.ref||0)>=g.REFINE_MAX)continue;
  let remaining=0;for(let k=it.ref||0;k<g.REFINE_MAX;k++)remaining+=g.refineCost({...it,ref:k});
  if(away&&g.equipGuard){rAway++;rAwayLeft+=remaining;}else{rOpen.push(g.refineCost(it));rIdleLeft+=remaining;rScount++;}
 }
 const shop=s.shop.map(i=>g.shopPrice(i)), costs=[...fCost,...bOpen,...rOpen];
 const sponsorSample=s.day%30===0;
 const options=sponsorSample&&typeof g.sponsorOptions==='function'?g.sponsorOptions():[],fees=options.flatMap(o=>Object.values(o.bands||{}).map(x=>x&&x.fee).filter(Number.isFinite));
 return {rank,fac:facOpen.length,facCost:fCost.reduce((x,y)=>x+y,0),branch:bOpen.length,branchCost:bOpen.reduce((x,y)=>x+y,0),branchLock:bLock,refine:rScount,refineLeft:rIdleLeft,awayRefine:rAway,awayRefineLeft:rAwayLeft,
  canBuy:costs.filter(c=>c<=s.gold).length,lowest:costs.length?Math.min(...costs):null, shop:shop.length,shopAffordable:shop.filter(x=>x<=s.gold).length,
  sponsor:sponsorSample?fees.length:null,sponsorAffordable:sponsorSample?fees.filter(x=>x<=s.gold).length:null,sponsorMin:fees.length?Math.min(...fees):null,
  upkeep:g.paydayUpkeepTotal(),wage:g.weeklyWageTotal(),back:g.backPayTotal(),staff:g.staffWageTotal?g.staffWageTotal():0};
}
function observe(full=false){const s=G.state;if(s.day>500)return;
 if(daily.at(-1)?.day===s.day)return;
 const row=variant==='control'?{}:snapshot();daily.push({day:s.day,gold:s.gold,...row,terminal:full});
 if(s.day===300&&variant==='stock')fs.writeFileSync(path.join(out,mode+'-'+seed+'-D300.save'),JSON.stringify(s));
}
fs.mkdirSync(out,{recursive:true});
const result=run(seed,499,'all',{resolve:'battle',shadow:false,equipGuard:true,sinks:variant==='sinks'?['refine','sponsor']:[],scoutBot:'base',
onStart(g,ctx){
 G=g;CTX=ctx;const s=g.state; init=cur=s.gold;
 if(ctx.Stats.MOR.ON!==1||s.paceRule!==8||s.unitRule!==2||+!!s.scoutRule!==+(mode==='scout'))throw Error('incorrect default rules '+JSON.stringify([ctx.Stats.MOR.ON,s.paceRule,s.scoutRule]));
 prov=vm.runInContext('PROVINCE_KEYS',ctx);fac=vm.runInContext('FACILITIES',ctx);
 if(variant==='control')return;
 function wrap(n,arg,end){
  const f=g[n];if(typeof f!=='function')throw Error('missing '+n);
  g[n]=function(...a){const k=arg(a,this);try{return f.apply(this,a);}finally{end(k,a,this);}};
 }
 wrap('resolveMission',a=>{const old=mission;mission={kind:kind(a[0].contract),d:0,at:s.pendingReports.length};return old;},old=>{
  const x=mission,p=s.pendingReports.slice(x.at).find(p=>p.quest&&p.outcome);mission=old;
  add((p&&['success','great'].includes(p.outcome)?'reward.':'lossPay.')+x.kind,x.d);
 });
 wrap('weeklyPayday',()=>{const old=pay;pay={d:0,w:g.weeklyWageTotal(),u:g.paydayUpkeepTotal(s.day),b:g.backPayTotal(),g:s.gold};return old;},old=>{
  const x=pay;pay=old;if(!x.d)return;
  if(-x.d===x.w+x.u+x.b){add('wage',-x.w);add('externalUpkeep',-x.u);add('backPay',-x.b);}
  else {shortPay++;add('payShortfallMixed',x.d);}
 });
 wrap('hire',a=>{const old=hire;hire=g.isCaptain(s.recruits.find(x=>x.id===a[0])||{});return old;},old=>{hire=old;});
 Object.defineProperty(s,'gold',{enumerable:true,configurable:true,get:()=>cur,set(v){
  const d=v-cur;cur=v;if(!d)return;
  const frames=new Error().stack.split('\n').filter(l=>l.includes('game-bundle.js')).map(l=>/at (?:[\w$]+\.)*([\w$]+) \(/.exec(l)?.[1]).filter(Boolean);
  const loc=frames.find(n=>SITES[n]);let cat=SITES[loc];
  if(cat==='mission'&&mission){mission.d+=d;return;}
  if(cat==='pay'&&pay){pay.d+=d;return;}
  if(cat==='hireSpecial'&&hire)cat='captainHire';
  if(cat==='event'||cat==='world')cat=d>0?'eventIncome':'eventCost';
  if(!cat){cat='unclassified.'+(frames[0]||'host');unknown[cat]=(unknown[cat]||0)+1;}
  add(cat,d);
 }});
},onDay(){const before=G.state.gold;observe();if(G.state.gold!==before)throw Error('read probe changed gold');}});
observe(true);
const s=G.state,stateHash=md5(s),recon=variant==='control'?null:s.gold-init-tx.reduce((a,x)=>a+x[2],0);
if(recon)throw Error('ledger mismatch '+recon);
const end=s.ending?.key||s.over||'D500';
fs.writeFileSync(path.join(out,mode+'-'+seed+'-'+variant+'.json'),JSON.stringify({version:2,mode,seed,variant,end,day:s.day,gold:s.gold,init,stateHash,recon,shortPay,unknown,daily,tx,stats:{completed:result.completed,failed:result.failed}}));
console.log(mode,seed,variant,end,s.day,s.gold,stateHash,Object.keys(unknown).join(','));
