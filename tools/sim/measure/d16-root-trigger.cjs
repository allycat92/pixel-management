'use strict';
// Diagnostic only: observe the stock eligibility predicates over a mirrored L20 shell.
const {fixture}=require('./d3-kit.cjs');
const {make}=require('./d16-kit-helpers.cjs');
const c=make('stock'),custom={other:['warrior','archer','cleric','mage'].map((k,i)=>[i,k])};
const own=fixture(['captain','rootkeeper',20],true,custom),ctrl=fixture(['control','baseline',20],true,custom);
const foe={...ctrl.g,side:1,kind:'foe',name:'reference',companyId:65536,units:ctrl.g.units.map(u=>({...u,ult:undefined}))};
const total={runs:0,cast:0,alive3Melee:0,near3:0,lowHp:0,both:0,eligible:0,maxNear:0};
for(let seed=1;seed<=160;seed++){
 const st=c.Battle.begin(c.normalize({...own.spec,rule:'field',terrain:'plains',limit:90,seed,groups:[own.g,foe]},0));
 const u=st.units[0]; const row={alive3Melee:false,near3:false,lowHp:false,both:false,eligible:false};
 while(!st.over){
  if(u.alive&&!u.fled&&!u.g.routed){
   const es=st.units.filter(e=>e.side!==u.side&&e.alive&&!e.fled&&!e.g.routed&&!e.healer&&!e.skills[0].shot);
   const n=es.filter(e=>Math.hypot(e.x-u.x,e.y-u.y)-(e.scale>1?e.scale*4:0)<=40).length;
   const low=u.hp/u.maxHp<=.75;
   total.maxNear=Math.max(total.maxNear,n);
   row.alive3Melee||=es.length>=3;row.near3||=n>=3;row.lowHp||=low;row.both||=n>=3&&low;row.eligible||=n>=3&&low&&!(u.stunUntil>st.t);
  }
  c.Battle.step(st);
 }
 total.runs++;total.cast+=+u.ultUsed;
 for(const k of Object.keys(row))total[k]+=+row[k];
}
console.log(JSON.stringify(total));
