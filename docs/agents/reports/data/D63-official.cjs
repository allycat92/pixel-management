'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{hook}=require('./D63-rules.cjs');
const [root,out,seed0,mode='basic',arm='base']=process.argv.slice(2),seed=Number(seed0);
if(!root||!out||!Number.isInteger(seed)||seed<1||!['basic','scout'].includes(mode)||!['base','timer','hp'].includes(arm))throw Error('CHECKOUT OUTPUT SEED basic|scout base|timer|hp');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=path.resolve(root);
process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
if(mode==='scout')process.env.SIM_SCOUT_KNOBS='{"on":true}';
const {makeScript,run}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
let script;const read=fs.readFileSync;
try {fs.readFileSync=hook(read,arm);script=makeScript(['battle.js']);}
finally {fs.readFileSync=read;}
const meta=new Map(),seen=new WeakSet(),stages=[];
let missing=0,duplicate=0,roll=0,oldest=0;
const lookup=(spec,hash)=>spec.seed+':'+hash+':'+spec.groups.length;
const result=run(seed,299,'all',{script,resolve:'battle',shadow:false,scoutBot:'base',
 onStart(g,c){
  assert.ok(g.state.paceRule===8&&g.state.unitRule===2&&Boolean(g.state.scoutRule)===(mode==='scout')&&c.Stats.MOR.ON);
  const B=c.Battle, run0=B.run;
  B.run=s=>{
   const rec=run0(s);
   const cap=new Map();let j=0;
   for(const gr of s.groups)for(const u of gr.units){
    if(gr.side===0&&gr.kind==='own'&&u.capKey&&u.ult&&!u.recruit)cap.set(j,u.capKey);
    j++;
   }
   const casts=(rec.ults||[]).filter(a=>a.s===0&&cap.get(a.i)===a.k).map(a=>[a.k,a.t]);
   meta.set(lookup(s,rec.hash),{caps:[...cap.values()],casts,win:rec.winner===0,t:rec.t,end:rec.end,hash:rec.hash});
   return rec;
  };
 },
 onReport(r,g){
  if(!r.quest)return;
  if(seen.has(r)){duplicate++;return;}seen.add(r);
  if(!r.final&&!r.battle){roll++;return;}
  assert.ok(g.state.day>=oldest);oldest=g.state.day;
  const battle=r.final?[...r.final.duels,r.final.raid]:[r.battle];
  for(const [i,b] of battle.entries()){
   if(!b?.spec)continue;
   const k=lookup(b.spec,b.hash), rec=meta.get(k);if(!rec){missing++;continue;}meta.delete(k);
   const stage=r.final?(i===r.final.duels.length?'raid':'duel'):'report';
   stages.push({day:g.state.day,quest:r.quest.id,stage,star:r.quest.level,seed:b.spec.seed,...rec});
  }
 }
});
assert.ok(!missing&&(result.over||result.day===300),JSON.stringify({missing,roll,duplicate,day:result.day}));
const tmp=out+'.tmp';fs.writeFileSync(tmp,JSON.stringify({mode,arm,seed,day:result.day,terminal:result.over,missing,roll,duplicate,stages}));
fs.renameSync(tmp,out);
console.log(JSON.stringify({arm,mode,seed,day:result.day,missing,roll,stages:stages.length,casts:stages.filter(a=>a.casts.length).length}));
