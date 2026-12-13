#!/usr/bin/env node
'use strict';
// Apply D50-bot-policy.patch to tools/sim/bot.js of a disposable copy ONLY.
// Usage: node D50-scout-gate-bot-pair.cjs ORIGINAL_ROOT PATCHED_BOT_ROOT OUT [JOBS=8] [N=24]
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const [r0,r1,oo,jobs='8',n0='24',worker,seed0,arm]=process.argv.slice(2);
const base=path.resolve(r0||'.'),scratch=path.resolve(r1||'.'),out=path.resolve(oo||'/tmp/d50');
if(base===scratch)throw Error('Use a separate scratch directory for the patched bot');
const pin='45d198c907b83832f1a20a9ba7b58c84feedb431',flags={base:'',keep:'keep',master:'master',rotate:'rotate',all:'keep,master,rotate'};
const GATE=[[3,2,52,45],[5,2,50,0]],copy=x=>x==null?null:JSON.parse(JSON.stringify(x)),round=x=>Math.round(x*1000)/1000;
const median=v=>{const a=[...v].sort((x,y)=>x-y);return a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:null;};
function one(){
 const {run}=require(path.join(arm==='base'?base:scratch,'tools/sim/bot.js')),seed=+seed0;
 const daily=[],pay=[],born=[],first={},spot={},trial=[];let live;
 function start(g,c){
  live=g;
  const raw=g.weeklyPayday;g.weeklyPayday=function(...args){
    const s=this.state,pre=s.gold,pay0=this.paydayForecast(s.day,pre),p0=this.capBackPay(),ids=s.mercs.length,companies=this.extCompanies().length;
    const r=raw.apply(this,args);
    if(pre-s.gold!==pay0.deduct)throw Error('payroll differs '+JSON.stringify([s.day,pre,s.gold,pay0]));
    pay.push({day:s.day,gold:pre,need:pay0.need,deduct:pay0.deduct,headroom:pre-pay0.need,short:pay0.short,staff:pay0.staffLeave.length,ext:pay0.extLeave.length,crew:pay0.mercLeave.length,leave:pay0.staffLeave.length+pay0.extLeave.length+pay0.mercLeave.length,capBack:pay0.reBackSum,capMiss:pay0.capOwed.length,defer:pay0.defer.length,p0,unitsRemoved:ids-s.mercs.length,externalRemoved:companies-this.extCompanies().length});
    return r;
  };
  const rise=g.riseCalamity;g.riseCalamity=function(...a){const s=this.state,opt=a[2];born.push({day:s.day,id:a[0],by:opt?.by,annih:this.annihSeal(opt?.by),ready:copy(s.sealReady),A:this.examCount(GATE[0]),B:this.examCount(GATE[1])});return rise.apply(this,a);};
 }
 function sample(g){
  const s=g.state,d=s.day,A=g.examCount(GATE[0]),B=g.examCount(GATE[1]),rank=g.rank().name;
  if(JSON.stringify(g.rkT().sealGate.clauses)!==JSON.stringify(GATE))throw Error('unexpected gate');
  if(rank==='S'){first.S??=d;if(A>=3)first.A??=d;if(B>=5)first.B??=d;if(A>=3&&B>=5)first.all??=d;}
  if(s.sealWait)first.hold??=d;
  const cos=g.ownCompanies().map(c=>{
   const ms=g.members(c),crew=ms.filter(m=>!g.isCaptain(m)),n=crew.length,avg=n?crew.reduce((z,x)=>z+x.level,0)/n:0,cap=ms.find(m=>g.isCaptain(m)),master=crew.filter(m=>g.examTier(m)>=2).length;
   return {id:c.id,head:ms.length,n,avg,cap:cap?.level??null,master,onlyLvl:ms.length>=4&&n&&master===n&&avg<50};
  });
  const row={day:d,A,B,rank,ready:copy(s.sealReady),hold:!!s.sealWait,cal:s.calamity||null,gold:s.gold,
   mode:s.resolve,pace:s.paceRule,scout:s.scoutRule,own:cos,
   bMissing:Math.max(0,5-B),gaps:cos.filter(x=>x.onlyLvl).map(x=>round(50-x.avg)),
   shortHead:cos.filter(x=>x.head<4).length,shortTier:cos.filter(x=>x.head>=4&&x.master<x.n).length};
  if(daily.at(-1)?.day===d)daily.pop();daily.push(row);
 }
 const z=run(seed,299,'all',{resolve:'battle',onStart:start,onDay:sample});sample(live);
 const s=live.state,f=daily.at(-1);if(f.mode!=='battle'||f.pace!==8||f.scout!==1||f.day!==z.day||z.day>300)throw Error('mode');
 const raw={pin,seed,arm,flags:flags[arm],first,born,pay,daily:daily.filter(x=>x.day%10===0||x.day===z.day),finish:{day:z.day,over:z.over||null,ready:copy(s.sealReady),ending:copy(s.ending),gold:z.gold,rank:z.rank,A:f.A,B:f.B,bMissing:f.bMissing,gaps:f.gaps,head:f.shortHead,tier:f.shortTier,cos:f.own,swaps:z.scout?.swap??0,dispatch:z.finalTries,help:z.d50||null}};
 const file=path.join(out,arm+'-'+seed+'.json');fs.writeFileSync(file+'.tmp',JSON.stringify(raw));fs.renameSync(file+'.tmp',file);
 console.log(arm,seed,z.day,z.over||'D300',s.sealReady?.by||'held',f.A,f.B,pay.filter(q=>q.headroom<0).length, JSON.stringify(z.d50||{}));
}
if(worker==='--worker')one();
else(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const arcs=(process.env.D50_ARMS||'base,keep,master,rotate,all').split(',');
 // Round-robin each seed among policies; all arms get parity even if paused and resumed.
 const todo=Array.from({length:+n0},(_,i)=>arcs.map(a=>[i+1,a])).flat().filter(([s,a])=>!fs.existsSync(path.join(out,a+'-'+s+'.json')));
 async function lane(){while(todo.length){const [s,a]=todo.shift(),env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('SIM_')));
  Object.assign(env,{SIM_ROOT:base,SIM_MOR_KNOBS:'{"on":0}',SIM_UNIT_KNOBS:'{"on":true}',SIM_PACE_KNOBS:'{"on":true}',SIM_SCOUT_KNOBS:'{"on":true}',SIM_D50:flags[a]});
  await new Promise((ok,no)=>{const p=spawn(process.execPath,[__filename,base,scratch,out,jobs,n0,'--worker',String(s),a],{env,stdio:'inherit'});p.once('error',no);p.once('exit',v=>v===0?ok():no(Error([a,s,v].join(' '))));});}}
 await Promise.all(Array.from({length:Math.min(+jobs,todo.length)},lane));
})().catch(e=>{console.error(e);process.exitCode=1;});
