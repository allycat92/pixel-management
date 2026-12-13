'use strict';
// node tools/sim/measure/d4-browser-fixtures.cjs <disposable output directory>
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {run,makeScript}=require('../bot');
const OUT=process.argv[2];assert(OUT);
const prelude=`var UI={h:{soldierLook(f,i){const sd=FACTIONS[f].soldier||FACTIONS.crown.soldier;return {cls:sd.classes[i%sd.classes.length],skin:sd.skins[i%sd.skins.length],hair:sd.hairs[i*7%sd.hairs.length],longHair:i%3===1,tint:{outfit:FACTIONS[f].color,accent:FACTIONS[f].accent}};}}};var Sprites={};var Art=undefined;`;
const script=makeScript(['battle.js'],prelude);
fs.mkdirSync(OUT,{recursive:true});
const index={};
function save(mode,seed,r,g,b){
 const snapshot=JSON.parse(JSON.stringify(g.state));
 snapshot.pendingReports=[];snapshot.reportSlot={item:JSON.parse(JSON.stringify(r)),stage:'battle'};snapshot.settings.battle=true;
 index[mode]={seed,day:snapshot.day,id:r.quest.id,hash:r.battle?.hash??null,ults:b.ults,t:b.t};
 fs.writeFileSync(path.join(OUT,mode+'.json'),JSON.stringify(snapshot));
}
for(const mode of ['battle','roll']){
 for(const seed of (mode==='battle'?[11,13,1,5]:[11,1,7,12,19])){
  run(seed,150,'default',{resolve:mode,script,shadow:false,onReport(r,g,{Battle}){
   if(index[mode])return;
   if(mode==='battle'){
    if((r.battle?.ults||[]).length<3)return;
    const res=Battle.run(r.battle.spec);assert.equal(res.hash,r.battle.hash);save(mode,seed,r,g,res);return;
   }
   if(!r.companies.some(c=>c.members?.some(m=>m.ult)))return;
   const result=Battle.findBattle(Battle.plan(r),r.outcome,r.seed);
   if((result.res.ults||[]).length>=1)save(mode,seed,r,g,result.res);
  }});
  if(index[mode])break;
 }
}
assert(index.battle&&index.roll,JSON.stringify(index));
fs.writeFileSync(path.join(OUT,'index.json'),JSON.stringify(index));
console.log(JSON.stringify(index));
