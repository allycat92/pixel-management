'use strict';
// Measurements only. No writes to the game; patch only battle-specific skills/passives in specs.
const assert=require('node:assert/strict');
const vars=require(process.env.D5_KIT_RECIPE==='b'?'./d5-kit-knobs-b.json':'./d5-kit-knobs.json');
function merge(a,b){
 if(Array.isArray(b)||!b||typeof b!=='object')return b;
 assert(a&&typeof a==='object'&&!Array.isArray(a),JSON.stringify([a,b]));
 const x={...a};for(const [k,v] of Object.entries(b)){assert(Object.hasOwn(x,k),k);x[k]=merge(x[k],v);}return x;
}
function patchSpec(s,key,mode,slot=0){
 if(!mode)return s;
 assert(['single','combined'].includes(mode));
 return {...s,groups:s.groups.map((g,i)=>({...g,units:g.units.map((u,j)=>{
  const v=vars[u.capKey]; if(!v||mode==='single'&&(u.capKey!==key||i!==slot||j!==0))return u;
  // These proposals don't touch stat-baked self or the adventure/roll leadership trait.
  assert(u.sk&&u.p?.length&&v.p?.self===undefined);
  const sk=u.sk.map((a,i)=>v.acts[i]?merge(a,v.acts[i]):a);
  const p=u.p.map((a,i)=>i===0?merge(a,v.p):a);
  return {...u,sk,p};
 })}))};
}
module.exports={patchSpec,vars};
