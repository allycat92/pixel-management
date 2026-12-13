'use strict';
// node tools/sim/measure/d4-swaps.cjs <out dir with specs-*.jsonl> list|defaults|all|KEY[,KEY] [max per band/era=40]
// Uses native captain kits but equal pre-passive HP/atk/def in the swapped seat.
// Same offered layout and fight seed on/off; only this captain's ultimate toggles.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('../bot');
const c=vm.createContext({console}); makeScript(['battle.js']).runInContext(c);
const {Stats,Battle}=c, classes=vm.runInContext('CAPTAIN_CLASSES',c), passive=vm.runInContext('passiveStats',c), merge=vm.runInContext('mergePassives',c);
const [dir,arg,limitArg]=process.argv.slice(2),cap=+(limitArg||40);
const order=Object.keys(classes);assert.equal(order.length,33);
if(arg==='list'){console.log(order.join(' '));return;}
if(arg==='defaults'){console.log(JSON.stringify(Object.fromEntries(order.map(k=>[k,classes[k].ult.fire]))));return;}
const keys=arg==='all'?order:arg.split(',');
const rows=fs.readdirSync(dir).filter(n=>/^specs-\d+\.jsonl$/.test(n)).sort()
 .flatMap(n=>fs.readFileSync(path.join(dir,n),'utf8').trim().split('\n').map(JSON.parse));
assert(rows.length);
const pick=[];
for(const row of rows)for(const r of row.pools)if(r.day>=+(process.env.D4_MIN_DAY||1))pick.push(r);
function slot(s){
 let flat=0;for(let i=0;i<s.groups.length;i++){
  const g=s.groups[i];if(g.side===0&&g.kind==='own'&&g.units[0]?.capKey)return {i,flat};
  flat+=g.units.length;
 }return null;
}
function swapped(s,which,on,pow,ref){
 const g=s.groups[ref.i], old=g.units[0], cap=classes[which];
 const base=merge(old.p)?.self??{hp:1,atk:1,def:1};
 const u={...old,cls:cap.style,job:which,capKey:which,sk:cap.acts,p:cap.lead?.p?[cap.lead.p]:[],
  st:{hp:old.st.hp/base.hp,atk:old.st.atk/base.atk,def:old.st.def/base.def},
  ult:on?{key:which,pow}:undefined};
 passive(u);
 return {...s,groups:s.groups.map((x,i)=>i===ref.i?{...x,units:[u,...g.units.slice(1)]}:x)};
}
// Pin selection across every captain, regardless of whether an ultimate is useful.
const pool={};
for(const x of pick){
 const k=x.band+':'+(x.day<=60?'early':'late'),r=pool[k]??={n:0,a:[],rnd:mulberry(9075+23*x.band+(x.day<=60?0:1))};
 r.n++;if(r.a.length<cap)r.a.push(x);else{const i=Math.floor(r.rnd()*r.n);if(i<cap)r.a[i]=x;}
}
for(const key of keys){
 assert(classes[key]?.ult,key);
 const results=[],errors=[];
 for(const x of Object.values(pool).flatMap(y=>y.a)){
  const s=x.spec,ref=slot(s);assert(ref);const target=s.groups[ref.i].units[0];
  const offSpec=swapped(s,key,false,1,ref), pow=process.env.D4_POWER?+process.env.D4_POWER:target.level>=20?1.25:1;
  const onSpec=swapped(s,key,true,pow,ref);
  try{
   const base=Battle.run(offSpec),rec=Battle.run(onSpec);
   const ca=rec.ults.find(u=>u.i===ref.flat&&u.k===key);
   let awake=null,fireAt1=null;
   if(pow===1.25){
    const alt=Battle.run(swapped(s,key,true,1,ref));awake=+(rec.winner===0)-+(alt.winner===0);
    fireAt1=+(alt.ults.some(u=>u.i===ref.flat&&u.k===key));
   }
   results.push({seed:x.seed,id:x.id,day:x.day,band:Stats.forecast(offSpec).band,fixtureBand:x.band,kind:x.kind,
    off:+(base.winner===0),on:+(rec.winner===0),fire:ca?.t??null,awake,fireAt1,pow,hash:rec.hash});
  }catch(e){errors.push({seed:x.seed,id:x.id,day:x.day,battleSeed:s.seed,error:e.message});}
 }
 console.log(JSON.stringify({key,name:classes[key].name,cat:classes[key].ult.cat,results,errors}));
}
