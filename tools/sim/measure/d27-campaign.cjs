'use strict';
const assert=require('node:assert/strict');
const [arm,seedArg,mode='battle']=process.argv.slice(2);
const seed=Number(seedArg);
assert(['HOn','HOff','F1','F2'].includes(arm)&&['battle','roll'].includes(mode)&&seed>=1&&seed<=48);
process.env.SIM_PACE_KNOBS='{"on":true}';
if(arm==='HOff') process.env.SIM_HERO_KNOBS='{"ch3":false}';
if(arm[0]==='F') process.env.SIM_UNIT_KNOBS=JSON.stringify({on:true,fxScale:Number(arm[1])});
const {run}=require('../bot.js');
const o={arm,seed,mode,chapters:[],duels:[],gold:{},grade:[],game:null};
let heroAtStart=new Set();
const ret=run(seed,400,'all',{resolve:mode,
 onStart(g){
  assert.equal(g.state.paceRule,8);
  if(arm[0]==='F')assert.equal(g.state.unitRule,2);
  if(arm[0]==='H')assert.equal(Boolean(g.state.heroCh3),arm==='HOn');
  const orig=g.completeStory;
  g.completeStory=function(row,...rest){
   const m=this.state.mercs.find(x=>x.hero===row.hero), old=m?.level;
   const result=orig.call(this,row,...rest);
   if(m&&this.heroCh(m)>row.ch) o.chapters.push([row.hero,row.ch+1,this.state.day,old,m.level]);
   return result;
  };
 },
 onDay(g){
  const s=g.state;
  heroAtStart=new Set(s.mercs.filter(m=>m.hero).map(m=>m.id));
  if(s.day===90||s.day===200)o.gold[s.day]=s.gold;
 },
 onReport(r,g){
  if(!r.final)return;
  for(const d of r.final.duels){
   const units=d.spec.groups[0].units;
   const hero=units.some(u=>Boolean(u.hero)||heroAtStart.has(u.id)||heroAtStart.has(u.mid));
   const m=units.filter(u=>!u.recruit&&!u.leader);
   o.duels.push([g.state.day,d.slot,hero,d.winner===0,m.length?m.reduce((sum,u)=>sum+u.level,0)/m.length:null]);
  }
 },
});
o.game={end:ret.w2?.ending??ret.over??null,day:ret.day,fallen:ret.fallen,gold:ret.gold,finalTries:ret.finalTries};
console.log(JSON.stringify(o));
