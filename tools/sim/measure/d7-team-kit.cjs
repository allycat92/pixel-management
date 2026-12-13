'use strict';
// Role-shell benchmark at a fixed L20: mirrored opponents, paired seeds.
// "Even" is the native forecast of the stock, ultimate-off fixture.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {makeScript}=require('../bot');
const {fixture}=require('./d3-kit.cjs');
const [key,role,level='20',n0='64',sweep]=process.argv.slice(2),lv=+level,n=+n0;
const axis=require('./d7-sweep.cjs').set(key,sweep);
const {make,outliers}=require('./d7-kit-helpers.cjs');
const trial=['warlord','liberator'].includes(key);
const patterns={balanced:['warrior','archer','cleric','mage'],heal:['warrior','archer','cleric','cleric'],
 melee:['warrior','warrior','rogue','cleric'],ranged:['warrior','archer','mage','mage']};
assert(patterns[role]&&[...outliers,'control','warlord','liberator'].includes(key)&&n>=12);
const custom={other:patterns[role].map((c,i)=>[i,c])};
const shell=fixture(['control','baseline',lv],true,custom);
const real=key==='control'?shell:fixture(['captain',key,lv],true,custom);
const own={...real.g,units:real.g.units.map(u=>({...u}))};
const foe={...shell.g,side:1,kind:'foe',name:'reference',companyId:65536,units:shell.g.units.map(u=>({...u,ult:undefined}))};
const foeType=process.env.D7_FOE||null;
if(foeType){
 assert(['boss','deputy','bigMon','captain','ordinary'].includes(foeType));
 const env=vm.createContext({});makeScript().runInContext(env);
 const {Game,Stats}=env;
 const mob=(name,arch,boss)=>{
  const u={mon:name,arch,rank:boss?'boss':'big',scale:boss?3:2,bigMon:true,boss,
    st:Stats.enemy(arch,lv,boss?'boss':'big',1)};
  u.sk=Stats.monsterSkills(u);return u;
 };
 let lead;
 if(foeType==='boss')lead=Game.tbHeroUnit({kind:'leader',name:'고룡 이그니스'},{lv,k:1},true,false);
 if(foeType==='deputy')lead=Game.tbHeroUnit({kind:'lieutenant',cap:'hexer',name:'테스트 규격 부장'},{lv,k:1},true,false);
 if(foeType==='bigMon')lead=mob('숲 트롤','brute',false);
 if(foeType==='ordinary'||foeType==='captain'){
  const rank=foeType==='captain'?'leader':'minion';
  lead={cls:'warrior',rank,look:{cls:'warrior'},st:Stats.generic('warrior',lv,rank,1)};
 }
 foe.units[0]=lead;
}
const modes=axis?['solo']:key==='control'?['stock']:trial?(process.env.D7_TRIAL_ROOT?['stock','prior']:['stock']):['stock','solo'];
const ctx=Object.fromEntries(modes.map(m=>[m,m==='prior'?require('./d7-trial-prior.cjs').prior(key):make(m,key)]));
const base={...real.spec,rule:'field',terrain:'plains',limit:90,...(foeType?{kind:foeType==='boss'?'boss':'normal'}:{}),groups:[own,foe]};
const raw=(f)=>({...base,groups:[own,{...foe,units:foe.units.map(u=>({...u,st:{...u.st,hp:Math.max(1,Math.round(u.st.hp*f))}}))}]});
function sample(mode,z,on,seeds,offset=0){
 const c=ctx[mode];let spec=c.normalize(raw(z),0);
 if(!on){const g=spec.groups[0];spec={...spec,groups:[{...g,units:g.units.map((u,i)=>i===0?{...u,ult:undefined}:u)},spec.groups[1]]};}
 let w=0,fire=0,down=0;
 for(let i=1;i<=seeds;i++){
  const r=c.Battle.run({...spec,seed:i+offset});w+=+(r.winner===0);fire+=+r.ults.some(u=>u.k===key&&u.i===0);
  down+=+(r.winner!==0);
 }
 const est=c.Stats.forecast(spec);return {z,w,n:seeds,fire,R:est.R,band:est.band};
}
function fit(mode,on){
 let a=.08,b=4;
 for(let i=0;i<6;i++){const z=(a+b)/2,r=sample(mode,z,on,12);if(r.w>=6)a=z;else b=z;}
 let l=sample(mode,Math.max(.01,(a+b)/2-.11),on,n),r=sample(mode,Math.min(6,(a+b)/2+.11),on,n);
 for(let i=0;i<7&&!(l.w>=n/2&&r.w<=n/2);i++){
  if(l.w<n/2){r=l;l=sample(mode,Math.max(.005,l.z-.16-i*.10),on,n);}
  else {l=r;r=sample(mode,Math.min(8,r.z+.16+i*.10),on,n);}
 }
 const v=l.w>=n/2&&r.w<=n/2?(r.w===l.w?(l.z+r.z)/2:l.z+(r.z-l.z)*(l.w-n/2)/(l.w-r.w)):null;
 return {v:v==null?null:+v.toFixed(4),left:l,right:r};
}
const out={};
for(const m of modes)out[m]={off:fit(m,false),on:key==='control'?null:fit(m,true)};
let factors=[],matched=[];
if(foeType&&key!=='control'){
 const stock=ctx.stock??make('stock',key),grid=[];
 for(let i=20;i<=600;i++){
  const s=raw(i/100);s.groups[0]={...own,units:own.units.map((u,j)=>j===0?{...u,ult:undefined}:u)};
  const e=stock.Stats.forecast(s);
  if(e.band===2)grid.push([i/100,e.R]);
 }
 for(const target of [.955,1,1.035]){
  const z=grid.filter(x=>!factors.includes(x[0])).sort((a,b)=>Math.abs(a[1]-target)-Math.abs(b[1]-target))[0];
  if(z)factors.push(z[0]);
 }
 for(const m of modes){
  out[m].even=factors.map((z,j)=>({off:sample(m,z,false,48,5000+48*j),on:sample(m,z,true,48,5000+48*j)}));
  const pivot=(out.stock||out[m]).off.v;
  out[m].matched=pivot==null?[]:[.92,1,1.08].map((v,j)=>({off:sample(m,pivot*v,false,48,6000+48*j),on:sample(m,pivot*v,true,48,6000+48*j)}));
 }
}
console.log(JSON.stringify({key,role,lv,n,axis,foeType,factors,out}));
