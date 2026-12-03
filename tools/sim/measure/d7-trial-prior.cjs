'use strict';
// Reverse only one baked D6 trial in the current engine; keep same D7 forecast band.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript}=require('../bot'),{make}=require('./d7-kit-helpers.cjs');
function prior(key){
 assert(['warlord','liberator'].includes(key));
 const p=process.env.D7_TRIAL_ROOT;assert(p,'D7_TRIAL_ROOT must be the pre-trial D6 checkout');
 const old=vm.createContext({});vm.runInContext(['data','classes'].map(x=>fs.readFileSync(path.join(p,'js',x+'.js'),'utf8')).join('\n'),old);
 const cap=vm.runInContext('CAPTAIN_CLASSES',old)[key];
 assert(cap?.lead?.p&&cap.ult);
 const c=vm.createContext({console});makeScript(['battle.js'],'var ULT_KNOBS='+JSON.stringify({ult:{[key]:cap.ult}})+';').runInContext(c);
 const current=make('stock',key);
 function normalize(spec,i){
  const g=spec.groups[i],u=g.units[0];
  assert(u.capKey===key);
  const pre=current.mergePassives(u.p)?.self??{hp:1,atk:1,def:1};
  const v={...u,sk:cap.acts,p:[cap.lead.p,...(u.p||[]).slice(1)],st:{...u.st,hp:u.st.hp/pre.hp,atk:u.st.atk/pre.atk,def:u.st.def/pre.def}};
  current.passive(v);
  return {...spec,groups:spec.groups.map((x,j)=>i===j?{...x,units:[v,...x.units.slice(1)]}:x)};
 }
 return {...c,normalize};
}
module.exports={prior};
