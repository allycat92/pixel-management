'use strict';
// node tools/sim/measure/d3-roles.cjs [first=1] [last=96] [role substring] [enemy scenario]
// Engine itself is unmodified. Outcomes are battlefield downs, not campaign deaths.
const {fixture,Battle,C}=require('./d3-kit.cjs');
const assert=require('node:assert/strict');
const A=(k,c)=>['adv',k,c,20], M=(k,c)=>['master',k,c,20], H=k=>['hero',k,20], E=(k,c)=>['elite',k,c,20], L=k=>['captain',k,20];
const cases=[
 ['guard-paladin',A('paladin','warrior')],['guard-guardian',M('guardian','warrior')],
 ['guard-crusader',M('crusader','warrior')],['guard-templar',M('templar','cleric')],
 ['guard-ironwall',L('ironwall')],['guard-oswin',H('oswin')],['guard-crown',E('crown','warrior')],
 ['aim-sniper',A('sniper','archer')],['aim-skyarcher',M('skyarcher','archer')],
 ['aim-seal',M('sealmaster','mage')],['aim-inquisitor',M('inquisitor','cleric')],
 ['aim-assassin',A('assassin','rogue')],['aim-swordmaster',A('swordmaster','warrior')],
 ['cover-ranger',A('ranger','archer')],['cover-elves',E('elves','archer')],
 ['taunt-champion',H('grom')],['taunt-berserker',M('berserker','warrior')],
 ['heir-oswin',H('oswin')],['revive-saint',M('saint','cleric')],
];
const scenarios=['mixed','divers','boss'];
const pos=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y);
function inputs(job,label,scenario,variant){
 const test=fixture(job,true), x=test.candidate;
 const custom={other:[[1,'rogue','nightblade'],[2,'cleric','oracle'],[3,'mage','chronomancer']]};
 const e=fixture(scenario==='divers'?M('nightblade','rogue'):H('astel'),true,custom).g;
 // Mixed scenarios use a weaker leader than the stress/succession fixture, with
 // matched rolls for the two arms (including movement, timeouts, and collateral).
 const foe=e.units.map((u,i)=>{
  let v={...u,id:9000+i,st:{...u.st},p:scenario==='divers'?u.p:u.p?.map(p=>({...p}))};
  if(scenario==='boss'&&i===0)v={...v,boss:true,bigMon:true,st:{hp:v.st.hp*1.25,atk:v.st.atk*1.1,def:v.st.def}};
  if(scenario==='healer-exposed'&&v.sk[0]?.tgt==='hurt')v.st.hp=Math.round(v.st.hp*.70);
  if(i===3&&v.sk.length===1)v.sk=[...v.sk,e.units[0].sk[1]];
  return v;
 });
 let units=test.g.units.map(u=>({...u,st:{...u.st}}));
 const v=units.find(u=>u.id===x.id);
 if(variant==='off'){
  if(label.startsWith('heir'))v.p=v.p.map(o=>({...o,succeed:false}));
  else if(label==='aim-seal'){
    // Isolate silence and leave the same target preference/other effects.
    v.p=v.p.map(o=>o.onHit?.silence?{...o,onHit:{...o.onHit,silence:0}}:o);
  }
  else{
   const off=fixture(job,false).candidate;
   v.p=off.p;v.st={...off.st};
  }
 }
 if(variant==='radius')v.p=v.p.map(o=>o.guard?{...o,guard:{...o.guard,r:o.guard.r+12}}:o);
 if(label.startsWith('heir'))units[0].st={...units[0].st,hp:Math.round(units[0].st.hp*.55)};
 // A non-reviving cleric keeps the mechanism under test identifiable.
 const controlCleric=fixture(M('oracle','cleric'),true).candidate;
 units=units.map(u=>u.id!==v.id&&u.cls==='cleric'?{...controlCleric,id:u.id,aide:u.aide,leader:u.leader,capKey:u.capKey}:u);
 return {hunter:v.id, spec:{...test.spec,rule:'field',terrain:'plains',limit:90,
  groups:[{...test.g,units},{...e,side:1,kind:'foe',name:'reference',companyId:65536,units:foe}]}};
}
function sim(input,seed,validate){
 const st=Battle.begin({...input.spec,seed});
 const us=st.groups.find(g=>g.side===0).units, foe=st.groups.find(g=>g.side===1).units;
 const actor=us.find(u=>u.id===input.hunter);
 assert(actor);
 const rear=us.filter(u=>u!==actor&&(u.healer||u.skills[0].range>=40));
 const hen=rear.filter(u=>u.healer);
 const theirs=foe.filter(u=>u.healer||u.skills[0].range>=40);
 const cast=Array(foe.length).fill(0);
 let guard=0,atRisk=0,geom=0,taunt=0,tauntTarget=0,tauntEligible=0,huntBack=0,huntHealer=0,huntBoss=0,huntTime=0,wasHeir=false,silTick=0,silCasts=0,revives=0;
 let first=null,silExample=null;
 while(!st.over){
  const left=foe.map(u=>u.skills[1]?.left),silenced=foe.map(u=>u.silenceUntil>st.t+0.05);
  Battle.step(st);
  for(let i=0;i<foe.length;i++) if(foe[i].skills[1]?.left-left[i]>.5){cast[i]++;silCasts+=+silenced[i];if(silenced[i]&&!silExample){
   const u=foe[i];silExample={tick:st.tick,t:+st.t.toFixed(2),target:u.named||u.job,skill:u.skills[1].name,pre:+left[i].toFixed(3),silenceUntil:+u.silenceUntil.toFixed(2),castFx:st.fx.filter(f=>f.kind==='cast'&&f.x===u.x&&f.y===u.y&&f.t===0).length};
  }}
  if(first===null){
   const fallen=foe.filter(u=>!u.alive);
   if(fallen.length)first=fallen.map(u=>[u.id,+u.healer,+theirs.includes(u),+u.captain,+!!u.boss]);
  }
  const meleeFoe=foe.filter(u=>u.alive&&!u.fled&&!u.skills[0].shot&&!u.healer);
  for(const u of meleeFoe)if(actor.alive&&!actor.fled){
   tauntEligible++;if(u.target===actor)tauntTarget++;
   if(u.tauntBy===actor&&u.tauntUntil>st.t)taunt++;
  }
  if(actor.target&&actor.alive&&!actor.fled){huntTime++;huntBack+=+theirs.includes(actor.target);huntHealer+=+actor.target.healer;huntBoss+=+!!(actor.target.captain||actor.target.boss);}
  for(const u of rear)if(u.alive&&!u.fled&&!u.g.routed){
   atRisk++;guard+=+(u.guardBy===actor&&actor.alive&&!actor.fled&&actor.stunUntil<=st.t);
   geom+=+(!!actor.pv?.guard&&actor.alive&&!actor.fled&&pos(u,actor)-18<=actor.pv.guard.r);
  }
  wasHeir ||= !!us[0].g.heir;
  silTick+=foe.filter(u=>u.alive&&u.skills[1]&&u.silenceUntil>st.t).length;
 }
 revives=us.filter(u=>u.revived).length;
 const rec=Battle.record(st);
 if(validate)assert.deepEqual(Battle.run({...input.spec,seed}),rec);
 return {seed,hash:rec.hash,end:rec.end,t:rec.t,win:+(rec.winner===0),rearN:rear.length,rearDown:rear.filter(u=>!u.alive).length,
  healN:hen.length,healDown:hen.filter(u=>!u.alive).length,rearDmg:rear.reduce((n,u)=>n+u.taken,0),guard,geom,atRisk,
  taunt,tauntTarget,tauntEligible,huntBack,huntHealer,huntBoss,huntTime,cast,silTick,silCasts,silExample,first,wasHeir,leaderDown:!us[0].alive,revives};
}
const lo=+(process.argv[2]||1),hi=+(process.argv[3]||96),filter=process.argv[4]||'',onlyScene=process.argv[5]||'';
for(const [name,job] of cases)if(name.includes(filter))
 for(const scene of scenarios.concat(name.startsWith('aim')?['healer-exposed']:[])){
  if(onlyScene&&scene!==onlyScene)continue;
  const variants=['on','off',...(name.startsWith('guard')&&!name.includes('crusader')?['radius']:[])];
  for(const arm of variants){
   const q=inputs(job,name,scene,arm);
   const rows=[];for(let s=lo;s<=hi;s++)rows.push(sim(q,s,s===lo||s===hi));
   console.log(JSON.stringify({name,scene,arm,rows}));
  }
 }
