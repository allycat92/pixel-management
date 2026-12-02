'use strict';
// node tools/sim/measure/d4-kit.cjs KEY [level] [n=80]
// Uses D3's identical fixed shell and measurements; all enemies have ult off.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {fixture,C}=require('./d3-kit.cjs'),{makeScript}=require('../bot.js');
const [key,l='20',n0='80']=process.argv.slice(2),lv=+l,n=+n0;
const c=vm.createContext({console});makeScript(['battle.js']).runInContext(c);
const B=c.Battle;
const ref=fixture(['control','baseline',lv]),x=key==='control'?ref:fixture(['captain',key,lv]);
const enemy={...ref.g,side:1,kind:'foe',name:'reference',companyId:65536,units:ref.g.units.map(u=>({...u,ult:undefined}))};
const own=on=>({...x.g,units:x.g.units.map((u,i)=>i===0&&!on?{...u,ult:undefined}:u)});
const input={...x.spec,rule:'field',terrain:'plains',limit:90};
const memo={};const outcome={},errors=[];
for(const on of key==='control'?[false]:[true,false]){
 const g=own(on);
 function probe(z,n){
  z=+z.toFixed(3);
  const cache=[+on,z,n].join('/');
  if(cache in memo)return memo[cache];
  const foe={...enemy,units:enemy.units.map(u=>({...u,st:{...u.st,hp:Math.max(1,Math.round(z*u.st.hp))}}))};
  let w=0,valid=0,fired=0;
  for(let seed=1;seed<=n;seed++){
   try{const r=B.run({...input,seed,groups:[g,foe]});w+=+(r.winner===0);valid++;fired+=+r.ults.some(a=>a.i===0&&a.k===key);}
   catch(e){if(errors.length<12)errors.push({seed,z,ult:on,error:e.message});}
  }
  return memo[cache]={z,n,valid,w,fired,rate:valid?w/valid:null};
 }
 let a=.08,b=4;
 for(let i=0;i<6;i++){const z=(a+b)/2,d=probe(z,16);if(d.rate==null)break;if(d.rate>=.5)a=z;else b=z;}
 let l=probe(Math.max(.02,(a+b)/2-.11),n),r=probe(Math.min(6,(a+b)/2+.11),n);
 for(let i=0;i<6&&!(l.rate>=.5&&r.rate!=null&&r.rate<=.5);i++){
  if(l.rate==null||r.rate==null)break;
  if(l.rate<.5){r=l;l=probe(Math.max(.005,l.z-(.16+i*.1)),n);}
  else{l=r;r=probe(Math.min(6,r.z+(.16+i*.1)),n);}
 }
 let value=null;
 if(l.rate>=.5&&r.rate!=null&&r.rate<=.5)value=l.rate===r.rate?(l.z+r.z)/2:l.z+(r.z-l.z)*(l.rate-.5)/(l.rate-r.rate);
 outcome[on?'on':'off']={value:value==null?null:+value.toFixed(3),left:l,right:r};
}
console.log(JSON.stringify({key,lv,n,outcome,memo,errors}));
