'use strict';
const assert=require('node:assert/strict');
const [arm,seed0,override]=process.argv.slice(2),seed=Number(seed0);
assert(['P3','K0','K1'].includes(arm)&&Number.isInteger(seed)&&seed>=1&&seed<=48);
process.env.SIM_PACE_KNOBS=JSON.stringify(arm==='P3'?{on:true,rule:3}:{on:true});
const longer=process.env.D24_CONTINUATION==='1';
assert(!longer||arm==='K0');if(longer)process.env.SIM_W2_PAST_SALVATION='1';
const {run}=require('../bot.js');
const opt=override?JSON.parse(require('node:fs').readFileSync(override,'utf8')):undefined;
assert(arm!=='K1'||(opt&&Object.keys(opt).length));
const out={arm,seed,duration:longer?600:500,levels:{},dispatch:[],reports:[],calDay:null};let G,S,savedFinal;const early={};
const snap=(g,c,q)=>{const a=g.members(c);return {companyId:c.id,memberIds:a.map(m=>m.id),levels:a.filter(m=>!g.isCaptain(m)).map(m=>m.level)}};
const result=run(seed,out.duration,'default',{resolve:'battle',shadow:false,knobs:opt,onStart(g){G=g;S=g.state;assert.equal(S.paceRule,arm==='P3'?3:4);
 const fn=G.dispatch;G.dispatch=function(id,u){const q=S.contracts.find(c=>c.id===id),n=S.missions.length,r=fn.call(G,id,u);if(q?.final&&S.missions.length>n)out.dispatch.push({day:S.day,n:u.length,left:q.kings?Array.from(G.kingsOpen(q.target)):null,available:G.ownCompanies().length});return r;};
},onDay(g){
 if(S.calamity)out.calDay??=S.day;
 const posted=S.contracts.find(x=>x.kings); if(posted)savedFinal=posted;
 const q=posted||(longer?savedFinal:null);
 if(arm!=='K0'||(!q&&!longer))return;
 const candidates=g.ownCompanies().filter(c=>g.members(c).length>=4).map(c=>snap(g,c,q));
 if(candidates.length<4)return;
 const u=(q?candidates.sort((a,b)=>g.unitsPower(q,[b])-g.unitsPower(q,[a])):candidates).slice(0,4);
 const levels=u.flatMap(x=>Array.from(x.levels)),mean=levels.reduce((a,b)=>a+b,0)/levels.length;
 for(const target of [40,50,60]){
  const distance=Math.abs(mean-target),old=out.levels[target];
  if(!q){if(!early[target]||distance<early[target].distance)early[target]={distance,mean,day:S.day,levels,u,state:JSON.stringify(S)};continue;}
  if(old&&distance>=old.distance)continue;
  const spec=g.muster(q,u),groups=Array.from(spec.groups).filter(x=>x.side===0);
  if(groups.length!==4)continue;
  out.levels[target]={distance,mean,day:S.day,contract:q,groups,levels};
 }
},onReport(r,g){
 if(!r.final&&!r.quest?.final)return;
 const f=r.final;
 out.reports.push({day:S.day,outcome:r.outcome,dead:r.members?.filter(m=>m.dead).length??0,injured:r.members?.filter(m=>m.injury>0).length??0,
   slots:f?.duels?.map(d=>[d.slot,d.winner,d.t,d.end])??null,joined:f?.joined??null,down:f?.downNow??null,raid:f?.raid?[f.raid.winner,f.raid.t,f.raid.end]:null,
   members:r.members?.map(m=>[m.id,!!m.dead,m.injury??0])??null});
}});
if(longer&&savedFinal)for(const [l,e] of Object.entries(early)){
 if(out.levels[l]&&out.levels[l].distance<=e.distance)continue;
 G.state=JSON.parse(e.state);
 try{
  const g=G.muster(savedFinal,e.u).groups.filter(x=>x.side===0);
  if(g.length===4)out.levels[l]={distance:e.distance,mean:e.mean,day:e.day,contract:savedFinal,groups:g,levels:e.levels,preFinal:true};
 }finally{G.state=S;}
}
console.log(JSON.stringify({...out,day:result.day,over:result.over,calDay:result.calDay,ending:result.w2?.ending,finalTries:result.finalTries,fallen:result.fallen,gold:result.gold}));
