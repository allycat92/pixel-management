'use strict';
// node tools/sim/measure/d3-native-fixtures.cjs <temporary output dir> [p1]
// Play in an isolated browser profile. Each file is a disposable export with
// reportSlot.stage = battle. The old export must use SIM_ROOT=<actual P1>.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {run}=require('../bot');
const out=process.argv[2], legacy=process.argv[3]==='p1';assert(out);
fs.mkdirSync(out,{recursive:true});const saved={};
const seeds=legacy?[1]:[1,7,29,41];
for(const seed of seeds){
 run(seed,legacy?5:220,'default',{resolve:'battle',shadow:false,onReport(report,g,{Battle}){
  if(!report.battle?.spec)return;
  const b=report.battle,us=b.spec.groups.filter(x=>x.side===0).flatMap(x=>x.units);
  assert.equal(b.ver,legacy?3:4);
  const key=legacy?'p1-early':report.quest.final?'final':us.some(u=>u.p?.some(p=>p.revive||p.succeed))?'role':g.state.day<=25?'early':null;
  if(!key||saved[key])return;
  const x=JSON.parse(JSON.stringify(g.state));
  x.pendingReports=[];x.reportSlot={item:JSON.parse(JSON.stringify(report)),stage:'battle'};x.settings.battle=true;
  const recorded=Battle.run(x.reportSlot.item.battle.spec);assert.equal(recorded.hash,b.hash);
  saved[key]={seed,day:x.day,id:report.quest.id,hash:b.hash,winner:recorded.winner,ver:recorded.ver,t:recorded.t,p:us.flatMap(u=>u.p?.map(x=>x.name)||[])};
  fs.writeFileSync(path.join(out,'ui-'+key+'.json'),JSON.stringify(x));
 }});
 if(legacy?!!saved['p1-early']:['role','final','early'].every(k=>saved[k]))break;
}
assert(Object.keys(saved).length===(legacy?1:3),JSON.stringify(saved));
console.log(JSON.stringify(saved));
