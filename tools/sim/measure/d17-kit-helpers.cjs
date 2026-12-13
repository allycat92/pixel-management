'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
const props=require('./d17-sweep.cjs').config,{makeScript}=require('../bot');
const pilots=Object.keys(props.pilot),outliers=Object.keys(props.outliers),all={...props.pilot,...props.outliers};
function make(mode='stock',key){
 assert(['stock','solo','combined','oldpilot'].includes(mode));
 const eligible=k=>all[k]&&(mode==='combined'&&outliers.includes(k)||mode==='solo'&&k===key);
 const ult=Object.fromEntries(Object.keys(all).filter(eligible).filter(k=>all[k].ult).map(k=>[k,all[k].ult]));
 const c=vm.createContext({console});makeScript(['battle.js'],'var ULT_KNOBS='+JSON.stringify({ult})+';').runInContext(c);
 const classes=vm.runInContext('CAPTAIN_CLASSES',c),mergePassives=vm.runInContext('mergePassives',c),passive=vm.runInContext('passiveStats',c);
 let old;
 if(mode==='oldpilot'){
  const base=process.env.D6_D5_ROOT;assert(base,'D6_D5_ROOT missing');
  const read=x=>fs.readFileSync(path.join(base,'js',x+'.js'),'utf8');
  old=vm.createContext({});vm.runInContext(read('data')+'\n'+read('classes'),old);old=vm.runInContext('CAPTAIN_CLASSES',old);
 }
 function merge(a,b,at=[]){
  if(Array.isArray(b)||!b||typeof b!=='object')return b;
  if(at.join(".")==="p.self")a={hp:1,atk:1,def:1,...a};
  assert(a&&typeof a==='object'&&!Array.isArray(a),JSON.stringify([a,b]));
  const x={...a}; for(const [k,v] of Object.entries(b)){const path=[...at,k];assert(Object.hasOwn(x,k)||path.join(".")==="p.self",path.join("."));x[k]=merge(Object.hasOwn(x,k)?x[k]:undefined,v,path);}return x;
 }
 function recolor(u,use,which){
  if(!u?.capKey)return u;
  const k=u.capKey, src=use?old[k]:classes[k], change=which&&all[k];
  assert(src.acts&&src.lead.p);
  // A one-axis ultimate override is already installed in the VM; leave the unit untouched.
  if (change && !change.p && !change.acts) return u;
  if (change?.acts && !change.p) return {...u,sk:u.sk.map((s,i)=>change.acts[i]?merge(s,change.acts[i]):s)};
  const p=[change?.p?merge(src.lead.p,change.p,["p"]):src.lead.p,...(u.p||[]).slice(1)];
  const sk=src.acts.map((s,i)=>change?.acts?.[i]?merge(s,change.acts[i]):s);
  const pre=mergePassives(u.p)?.self??{hp:1,atk:1,def:1};
  const v={...u,sk,p,st:{...u.st,hp:u.st.hp/pre.hp,atk:u.st.atk/pre.atk,def:u.st.def/pre.def}};
  passive(v);return v;
 }
 function normalize(s,targetI=-1){
  const groups=s.groups.map((g,i)=>({...g,units:g.units.map((u,j)=>{
   const k=u.capKey;if(!classes[k])return u;
   if((mode==='combined'&&eligible(k))||(mode==='solo'&&eligible(k)&&i===targetI&&j===0))return recolor(u,false,true);
   if(mode==='oldpilot'&&k===key&&i===targetI&&j===0)return recolor(u,true,false);
   // Freeze all CURRENT pilot kits even when original offers were harvested in P3.
   if(pilots.includes(k))return recolor(u,false,false);
   return u;
  })}));
  return {...s,groups};
 }
 return {...c,classes,normalize,passive,mergePassives};
}
module.exports={make,pilots,outliers,all};
