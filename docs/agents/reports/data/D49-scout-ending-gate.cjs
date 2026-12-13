#!/usr/bin/env node
'use strict';
// Usage: node D49-scout-ending-gate.cjs CHECKOUT OUT [JOBS=8] [N=24]
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const [rr,oo,jobs='8',ns='24',worker,arm,ss]=process.argv.slice(2);
const root=path.resolve(rr||'.'),out=path.resolve(oo||'/tmp/d49'),pin='ef413a31c561c2e5037989a515f037c2f0b03b50';
const GATE=[[3,2,52,45],[5,2,50,0]],ALT={four:[[3,2,52,45],[4,2,50,0]],lower:[[3,2,50,45],[5,2,48,0]],cap40:[[3,2,52,40],[5,2,50,0]]};
const copy=x=>x==null?null:JSON.parse(JSON.stringify(x)),round=x=>Math.round(x*1000)/1000;
function one(){
 const {run}=require(path.join(root,'tools/sim/bot.js')),seed=+ss,daily=[],events=[],promo=[],gaps=[],fits={},fitFirst={},bypass=[];
 let game,ctx,meta,checks=0,prev=null,last;
 const byDay={promote:{},upgrade:{},hire:{}},pulse={};
 const call=(g,k,hook)=>{const old=g[k];if(!old)return;g[k]=function(...args){return hook.call(this,old,args);};};
 const loc=(p,k)=>{const n=p[k]??={};return n;};
 function start(g,c){
  game=g;ctx=c;
  for(const key of ['promote','promoteMaster']){
   call(g,key,function(old,a){
    const x=this.state.mercs.find(m=>m.id===a[0]),s=this.state,t=x&&this.examTier(x),l=x?.level,gold=s.gold,status=x?.status;
    const r=old.apply(this,a);if(x&&this.examTier(x)>t){const k=this.examTier(x)===2?'master':'basic';(byDay.promote[s.day]??=[]).push({k,id:x.id,co:x.companyId??null,level:l,after:x.level,status,gold,spent:gold-s.gold});
      promo.push([s.day,k,x.id,x.companyId??null,l,x.level,gold-s.gold]);}
    return r;
   });
  }
  call(g,'riseCalamity',function(old,a){
   const s=this.state,z=a[2],why={day:s.day,cal:a[0],seal:z?.seal?.key||null,by:z?.by||null,annih:this.annihSeal(z?.by),gate:this.sealGateOn(),ready:copy(s.sealReady),now:this.sealGateOn()?this.sealReadyNow():null,
    hold:copy(s.sealWait),cause:copy(s.annih)};
   const r=old.apply(this,a);bypass.push(why);return r;
  });
  call(g,'endGame',function(old,a){const r=old.apply(this,a);events.push({day:this.state.day,event:'end',key:a[0],v:copy(r)});return r;});
 }
 function see(g,c,at='open'){
   const s=g.state, d=s.day, cs=g.ownCompanies(),roster=s.mercs;
   meta??={mode:s.resolve,mor:c.Stats.MOR.ON,pace:s.paceRule||0,scout:s.scoutRule||0,rule:g.sealGateOn()?copy(g.rkT().sealGate):null,goal:GATE,rankCap:g.levelCap(roster.find(m=>!g.isCaptain(m)&&!m.hero)||roster[0])};
   const groups=cs.map((co,i)=>{
    const ms=g.members(co),crew=ms.filter(m=>!g.isCaptain(m)),lead=ms.find(m=>g.isCaptain(m)),sumLv=crew.reduce((a,m)=>a+m.level,0),avg=crew.length?sumLv/crew.length:0;
    return {no:i+1,id:co.id,name:co.name,head:ms.length,lead:lead?{id:lead.id,name:lead.name,lv:lead.level}:null,avg,crew:crew.map(m=>[m.id,m.level,g.examTier(m),!!m.hero,m.status,m.xpBank||0]),
      minTier:crew.length?Math.min(...crew.map(m=>g.examTier(m))):-1,masters:crew.filter(m=>g.examTier(m)>=2).length,cohesion:co.cohesion,away:!!co.missionId};
   });
   const fact=([n,t,l,cap])=>groups.map(x=>{
    const b={head:x.head>=4&&x.crew.length>0,tier:x.crew.length>0&&x.minTier>=t,level:x.avg>=l,cap:(x.lead?.lv||0)>=cap};
    return {n:x.no,ok:Object.values(b).every(Boolean),shortAvg:round(Math.max(0,l-x.avg)),shortCap:Math.max(0,cap-(x.lead?.lv||0)),nonMaster:Math.max(0,x.crew.length-x.masters),shortHead:Math.max(0,4-x.head),b};
   });
   const rank=g.rank().name, cl=GATE.map((h,i)=>{
    const v=fact(h),count=v.filter(a=>a.ok).length,eng=g.examCount(h);checks++;if(count!==eng)throw Error('examCount mismatch '+JSON.stringify([d,h,v,eng]));
    // Min level gaps among groups otherwise eligible. A missing group is not turned into a made-up level gap.
    const pure=v.filter(a=>a.b.head&&a.b.tier&&a.b.cap).sort((a,b)=>a.shortAvg-b.shortAvg).slice(0,h[0]);
    const reasons={head:v.filter(z=>!z.b.head).length,tier:v.filter(z=>z.b.head&&!z.b.tier).length,
      lvOnly:v.filter(z=>z.b.head&&z.b.tier&&z.b.cap&&!z.b.level).length,lvAndCap:v.filter(z=>z.b.head&&z.b.tier&&!z.b.cap&&!z.b.level).length,
      capOnly:v.filter(z=>z.b.head&&z.b.tier&&!z.b.cap&&z.b.level).length};
    return {count,need:h[0],lack:Math.max(0,h[0]-count),all:v,reasons,pureLv:pure.map(x=>[x.n,x.shortAvg])};
   });
   const pass=[rank==='S',cl[0].lack===0,cl[1].lack===0],match=[g.sealGateOn()?g.sealReadyNow():null];
   if(meta.rule&&(match[0]==='guild')!==pass.every(Boolean))throw Error('readiness mismatch '+JSON.stringify([d,pass,match]));
   ['S','A','B'].forEach((k,i)=>{if(pass[i])fitFirst[k]??=d;});
   const together=pass.every(Boolean);if(together&&!fitFirst.all){fitFirst.all=d;fits.last=prev?.pass.map((x,i)=>!x?['S','A','B'][i]:null).filter(Boolean)||[];}
   if(rank==='S')for(const [k,a] of Object.entries(ALT))if(a.every(h=>fact(h).filter(x=>x.ok).length>=h[0]))fitFirst[k]??=d;
   const pp=loc(pulse,d), w=g.weeklyWageTotal()+g.weeklyUpkeepTotal(),cost=g.promoteCost(2),emp=roster.filter(m=>g.canMaster(m));
   const pay=emp.reduce((r,m)=>{const k=m.status==='quest'?'away':s.gold<cost?'cash':s.gold<=cost+w*2+200?'reserve':'ready';r[k]++;if(m.companyId!=null)r['assigned_'+k]++;return r;},
    {away:0,cash:0,reserve:0,ready:0,assigned_away:0,assigned_cash:0,assigned_reserve:0,assigned_ready:0});
   const key=r=>r.join(':');
   const p={day:d,at,rank,rep:s.rep,pass,ready:copy(s.sealReady),readiness:match[0],hold:copy(s.sealWait),cal:s.calamity||null,
    annih:s.annih?{f:s.annih.f,r:s.annih.r,day:s.annih.day,paused:!!s.annih.paused,end:s.annih.end||null}:null,total:s.totalWar?.f||null,
    gold:s.gold,pay:w,price:cost,beds:[g.bedsUsed(),g.capacity()],companyMax:g.maxCompanies(),captains:roster.filter(m=>g.isCaptain(m)).length,
    reserveCaps:roster.filter(m=>g.isCaptain(m)&&m.companyId==null).length,par:round(g.parLevel()),trainCeil:g.trainCeiling(),
    groups,cl,promote:pay,masterCount:roster.filter(m=>!g.isCaptain(m)&&g.examTier(m)>=2).length,battle:s.stats.completed+s.stats.failed};
   if(prev&&prev.day!==d){
    for(const row of groups){
     const was=prev.groups.find(t=>t.id===row.id);if(!was)continue;
     const a0=was.crew.filter(y=>!row.crew.some(x=>x[0]===y[0])),a1=row.crew.filter(y=>!was.crew.some(x=>x[0]===y[0]));
     if(a0.length&&a1.length)gaps.push([d,row.no,a0.map(m=>[m[1],m[2]]),a1.map(m=>[m[1],m[2]]),round(row.avg-was.avg)]);
    }
   }
   if(prev&&prev.day===d)daily.pop();daily.push(p);prev=last=p;
 }
 const R=run(seed,299,'all',{resolve:'battle',onStart:start,onDay:see});
 see(game,ctx,'terminal');const s=game.state;
 if(last.day!==R.day||R.day>300||meta.mode!=='battle'||meta.mor!==0||meta.scout!==+(arm==='scout')||meta.pace!==(arm==='scout'?8:0))throw Error(JSON.stringify({meta,last:last.day,R:R.day}));
 if(meta.rule&&JSON.stringify(meta.rule.clauses)!==JSON.stringify(GATE))throw Error('pin gate changed');
 const clean={
  seed,arm,pin,meta,checks,first:fitFirst,last:fits.last||null,bypass,events,promo,gaps,
  daily,ten:daily.filter(x=>x.day%10===0||x.day===R.day),finish:{day:R.day,over:R.over||null,rank:R.rank,gold:R.gold,record:copy(s.ending),ready:copy(s.sealReady),cal:copy(s.calamityLog),annih:copy(s.annihs),scout:R.scout?{swap:R.scout.swap,hire:R.scout.hire,fee:R.scout.fee,lastSwap:R.scout.lastSwap}:null,finalTries:R.finalTries}
 };
 const f=path.join(out,arm+'-'+seed+'.json');fs.writeFileSync(f+'.tmp',JSON.stringify(clean));fs.renameSync(f+'.tmp',f);
 console.log(arm,seed,R.day,R.over||'D300',clean.finish.ready?.by||'-','A',last.cl[0].count,'B',last.cl[1].count,'held',daily.filter(x=>x.hold).length,'swap',clean.finish.scout?.swap||0);
}
if(worker==='--worker')one();else(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const todo=['basic','scout'].flatMap(a=>Array.from({length:+ns},(_,i)=>[a,i+1])).filter(([a,s])=>!fs.existsSync(path.join(out,a+'-'+s+'.json')));
 async function lane(){while(todo.length){const [a,s]=todo.shift(),env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('SIM_')));
  Object.assign(env,{SIM_ROOT:root,SIM_MOR_KNOBS:'{"on":0}'});if(a==='scout')Object.assign(env,{SIM_UNIT_KNOBS:'{"on":true}',SIM_PACE_KNOBS:'{"on":true}',SIM_SCOUT_KNOBS:'{"on":true}'});
  await new Promise((ok,no)=>{const p=spawn(process.execPath,[__filename,root,out,jobs,ns,'--worker',a,s],{env,stdio:'inherit'});p.once('error',no);p.once('exit',v=>v===0?ok():no(Error([a,s,v].join(' '))));});}}
 await Promise.all(Array.from({length:Math.min(+jobs,todo.length)},lane));
})().catch(e=>{console.error(e);process.exitCode=1;});
