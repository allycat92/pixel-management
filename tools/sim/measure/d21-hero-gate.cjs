'use strict';
// P1past sensitivity: rate heroes by level as specified by plan §3.3, not
// their absent class promotion field. Thresholds are read-only, not applied.
const assert=require('node:assert/strict');
const {run,makeScript}=require('../bot');
assert(!Object.keys(process.env).some(k=>/^SIM_/.test(k)));
process.env.SIM_W2_PAST_SALVATION='1';
const script=makeScript(['battle.js'],'var PACE_KNOBS={on:true};');
const seeds=(process.argv[2]||Array.from({length:16},(_,i)=>i+1).join(',')).split(',').map(Number);
for(const seed of seeds){
 const first={}, at={};
 let last;
 const result=run(seed,365,'default',{resolve:'battle',script,shadow:false,onStart(g){
  const s=g.state;
  function snap(){
   const tier=m=>(m.hero||m.hcls)?m.level>=20?2:m.level>=10?1:0:g.classTier(m);
   const teams=g.ownCompanies().map(c=>{
     const ms=g.members(c).filter(m=>!g.isCaptain(m));
     return {id:c.id,n:ms.length,avg:ms.length?ms.reduce((a,m)=>a+m.level,0)/ms.length:null,captain:g.captainOf(c)?.level??0,
       plan:ms.map(tier), strict:ms.map(m=>g.classTier(m)),heroes:ms.filter(m=>m.hero||m.hcls).map(m=>m.level)};
   }).sort((a,b)=>(b.avg??-1)-(a.avg??-1)||a.id-b.id);
   return {day:s.day,rank:g.rank().name,rep:s.rep,teams};
  }
  function record(p){
   const full=u=>u.n===4&&u.plan.every(t=>t===2);
   const qualified=(tier,avg,lead)=>p.teams.filter(u=>u.n>=3&&u.avg>=avg&&u.captain>=lead&&u.plan.every(t=>t>=tier)).length;
   const u=p.teams[0];
   const t3=p.teams.length===5&&p.teams.every(full);
   const tests={
     main:!!u&&full(u)&&u.avg>=20,
     aExam:qualified(2,22,20)>=1&&qualified(1,15,0)>=3,
     sExam:qualified(2,35,30)>=3&&qualified(1,25,0)>=5,
     seal:p.rank==='S'&&qualified(2,50,45)>=3&&qualified(2,46,0)>=5,
     strict50:t3&&p.teams.every(x=>x.avg>=50),
     plan50:t3&&p.teams.every(x=>x.avg>=45)&&p.teams.reduce((a,b)=>a+b.avg,0)>=250,
     allFullMaster:t3,
   };
   for(const [k,yes] of Object.entries(tests))if(yes)first[k]??=p.day;
   for(const [k,n] of [['A',1900],['S',3200]])if(p.rep>=n)at[k]??={...p,tests};
   last={...p,tests};
  }
  const next=g.nextDay,end=g.endGame;
  g.nextDay=function(){const v=next.apply(this,arguments);record(snap());return v;};
  g.endGame=function(key){const v=end.apply(this,arguments);if(key==='salvation'&&!at.salvation){record(snap());at.salvation=last;}return v;};
  record(snap());
 }});
 console.log(JSON.stringify({seed,day:result.day,over:result.over,first,at,last}));
}
