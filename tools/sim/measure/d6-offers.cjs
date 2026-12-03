'use strict';
// Match all alternatives against the same harvested D4 offers, party, enemy and seed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {mulberry}=require('../bot');const {make,pilots,outliers}=require('./d6-kit-helpers.cjs');
const [dir,key,limit='35',metadata]=process.argv.slice(2),cap=+limit;
assert([...pilots,...outliers].includes(key)&&cap>0);
const modes=pilots.includes(key)?['stock','solo','oldpilot']:['stock','solo','combined'];
const ctx=Object.fromEntries(modes.map(m=>[m,make(m,key)]));
const pool={};
for(const p of fs.readdirSync(dir).filter(f=>/^specs-\d+\.jsonl$/.test(f)).sort()){
 for(const line of fs.readFileSync(path.join(dir,p),'utf8').trim().split('\n')){
  for(const x of JSON.parse(line).pools){
   const k=x.band+':'+(x.day<=60?'early':'late'), r=pool[k]??={n:0,a:[],rnd:mulberry(9075+23*x.band+(x.day<=60?0:1))};
   r.n++;if(r.a.length<cap)r.a.push(x);else{const i=Math.floor(r.rnd()*r.n);if(i<cap)r.a[i]=x;}
  }
 }
}
const results=[];
const stock=ctx.stock;
for(const x of Object.values(pool).flatMap(y=>y.a)){
 const s=x.spec,i=s.groups.findIndex(g=>g.side===0&&g.kind==='own'&&g.units[0]?.capKey);
 assert(i>=0);
 const old=s.groups[i].units[0],ref=s.groups.slice(0,i).reduce((n,g)=>n+g.units.length,0),cl=stock.classes[key];
 const pre=stock.mergePassives(old.p)?.self??{hp:1,atk:1,def:1};
 const unit={...old,cls:cl.style,job:key,capKey:key,sk:cl.acts,p:[cl.lead.p],
  st:{...old.st,hp:old.st.hp/pre.hp,atk:old.st.atk/pre.atk,def:old.st.def/pre.def},
  ult:{key,pow:old.level>=20?1.25:1}};
 stock.passive(unit);
 const raw={...s,groups:s.groups.map((g,j)=>i===j?{...g,units:[unit,...g.units.slice(1)]}:g)};
 const remove=t=>({...t,groups:t.groups.map((g,j)=>i===j?{...g,units:[{...g.units[0],ult:undefined},...g.units.slice(1)]}:g)});
 const enemy=s.groups.filter(g=>g.side===1).flatMap(g=>g.units);
 const boss=enemy.some(u=>u.boss||u.bigMon||u.rank==='big'||u.rank==='boss');
 const leader=boss||enemy.some(u=>u.leader||u.rank==='leader');
 const cohort=raw.groups[i].units.slice(1).map(u=>u.sk?.[0]?.tgt==='hurt'||u.cls==='cleric'?'heal':(u.sk?.[0]?.range||0)>=40?'ranged':'melee');
 const sameKey=raw.groups.some((g,j)=>g.units.some((u,k)=>(j!==i||k!==0)&&u.ult?.key===key));
 const extraCandidates=raw.groups.flatMap((g,j)=>g.units.filter((u,k)=>(j!==i||k!==0)&&outliers.includes(u.capKey)).map(u=>u.capKey));
 const arms={};
 const band=stock.Stats.forecast(remove(stock.normalize(raw,i))).band;
 for(const m of metadata==='meta'?[]:modes){
  // No other proposed key is present: combined and solo are the same inputs.
  if(m==='combined'&&!extraCandidates.length){arms[m]={...arms.solo};continue;}
  const a=ctx[m],on=a.normalize(raw,i),off=remove(on);
  const bo=a.Battle.run(off),bn=a.Battle.run(on),fire=bn.ults.find(u=>u.i===ref&&u.k===key);
  arms[m]={off:+(bo.winner===0),on:+(bn.winner===0),fire:fire?.t??null,hash:bn.hash};
 }
 results.push({seed:x.seed,id:x.id,day:x.day,band,kind:x.kind,boss,leader,cohort,sameKey,extraCandidates,arms});
}
console.log(JSON.stringify({key,count:results.length,results}));
