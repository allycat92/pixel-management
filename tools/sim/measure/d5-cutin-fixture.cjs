'use strict';
// Write disposable current-version report snapshots. Select one native offered
// battle with a cluster of cut-ins near the actual end, without editing the battle.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {run,makeScript}=require('../bot');
const [out,lo='39',hi='39']=process.argv.slice(2); assert(out);
const prelude='var UI={h:{soldierLook(f,i){const d=FACTIONS[f].soldier||FACTIONS.crown.soldier;return {cls:d.classes[i%d.classes.length],skin:d.skins[i%d.skins.length],hair:d.hairs[i*7%d.hairs.length],longHair:i%3===1,tint:{outfit:FACTIONS[f].color,accent:FACTIONS[f].accent}};}}};var Art=undefined,Sprites={};';
const script=makeScript(['battle.js'],prelude);
fs.mkdirSync(out,{recursive:true});
let best=null;
for(let seed=+lo;seed<=+hi;seed++){
 run(seed,150,'default',{resolve:'battle',script,shadow:false,onReport(r,g,{Battle}){
  const b=r.battle, n=b?.ults?.length||0;if(n<3)return;
  const rec=Battle.run(b.spec);assert.equal(b.hash,rec.hash);
  const times=rec.ults.map(u=>u.t);
  const last=times.at(-1);
  // A burst of >=2 in the final simulation seconds gives the real 4×
  // queue very little wall time before the report.
  const score=times.filter(t=>rec.t-t<5).length*10+times.filter(t=>last-t<2).length*2-(rec.t-last);
  if(best&&score<=best.score)return;
  best={seed,id:r.quest.id,day:g.state.day,hash:b.hash,ults:rec.ults,t:rec.t,score};
  const snap=JSON.parse(JSON.stringify(g.state));
  snap.pendingReports=[];snap.reportSlot={item:JSON.parse(JSON.stringify(r)),stage:'battle'};snap.settings.battle=true;
  fs.writeFileSync(path.join(out,'battle.json'),JSON.stringify(snap));
  fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(best));
 }});
 if(best?.score>41)break;
}
assert(best);console.log(JSON.stringify(best));
