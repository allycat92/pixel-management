'use strict';
// Run the unchanged collect-calibration strategy/worker/dataset writer, adding observable forecast inputs.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const bot=require('../bot.js');
const c=vm.createContext({});bot.makeScript().runInContext(c);
const skills=vm.runInContext('CLASS_SKILLS',c);
function features(spec,S){
 const K=S.KN;
 const groupTypes=Array(16).fill(0);
 const own=spec.groups.filter(g=>g.kind==='own'||g.kind==='ext');
 const heads=own.flatMap(g=>g.units.filter(u=>!u.recruit).map(u=>u.level||g.level||1));
 const index=K.BM_CAL_OWNLV.findIndex(([l])=>l>=(heads.reduce((x,y)=>x+y,0)/Math.max(1,heads.length)||1));
 own.forEach(g=>{
  const ld=g.kind==='own'&&g.units.find(u=>u.leader&&u.capKey);
  const st=ld&&S.leadStyle(ld.sk),ad=g.kind==='own'&&g.units.find(u=>u.aide===1&&!u.leader),ast=ad&&S.leadStyle(ad.sk);
  const k=st?(st.heal?3:st.ranged?2:1):0;
  groupTypes[k*4+(st?.rally?2:0)+(ast?.rally?1:0)]+=g.units.filter(u=>!u.recruit).length/Math.max(heads.length,1);
 });
 const live=spec.groups.filter(g=>g.side===0), foe=spec.groups.filter(g=>g.side===1);
 function base(u){
  return u.sk||(u.mon?[{tgt:'enemy',dmg:1,cd:1}].concat(u.boss?[{tgt:'enemy',dmg:1.7,cd:7,aoe:24}]:u.bigMon?[{tgt:'enemy',dmg:1.1,cd:9,aoe:20}]:[]):[skills[u.cls||'warrior'].b]);
 }
 function combat(us,foes){
  const hp=foes.reduce((x,u)=>x+u.st.hp,0)||1;
  const def=foes.reduce((x,u)=>x+u.st.def*u.st.hp,0)/hp;
  let dps=0,hps=0;
  for(const u of us){
   let dmg=0,heal=0,pierce=0;
   for(const x of base(u)){
    if(x.tgt==='enemy'){let r=x.dmg*(x.hits||1)*(x.aoe?1.4:1)/x.cd;dmg+=r;pierce+=(K.PIERCE[x.shot]||0)*r;}
    else if(x.tgt==='hurt')heal+=x.heal*(x.aoe?1.8:1)/x.cd;
   }
   const a=u.st.atk; dps+=K.K*a*dmg*1.07*(a/(a+def*(1-(dmg?pierce/dmg:0))));hps+=K.HEAL_K*a*heal;
  }
  return {dps,hps};
 }
 const all=g=>g.flatMap(x=>x.units), l=all(live),f=all(foe),la=combat(l,f),fa=combat(f,l);
 const ranged=own.flatMap(g=>g.units.filter(u=>!u.recruit)).filter(u=>{const q=base(u)[0];return q.tgt!=='hurt'&&(q.range||0)>=K.BM_CAL_LEAD.RANGE_MIN;}).length/Math.max(1,heads.length,K.BM_CAL_ROLE.MIN_N);
 const pow=us=>us.reduce((x,u)=>x+u.st.hp*u.st.atk,0);
 const ally=pow(all(live.filter(g=>g.kind==='support')))/Math.max(1,pow(l));
 const original=K.BM_CAL_PASSIVE;
 const passive=own.map(g=>{
   const n=g.units.filter(u=>!u.recruit).length;
   try {
     K.BM_CAL_PASSIVE={pow:1,prot:0};
     const power=S.passiveCal({...spec,groups:[g,...foe]});
     K.BM_CAL_PASSIVE={pow:0,prot:1};
     return [n,power,S.passiveCal({...spec,groups:[g,...foe]})];
   } finally {K.BM_CAL_PASSIVE=original;}
 });
 return {passive, base:S.forecast({...spec,rule:'hold'}).R,ht:[la.hps/Math.max(1e-6,fa.dps),fa.hps/Math.max(1e-6,la.dps)],
  t:S.killTime(spec.groups)/(spec.limit||K.LIMIT),index,ally,ranged,groupTypes,boss:spec.kind==='boss',
  aides:own.flatMap(g=>g.units.filter(u=>u.aide).map(u=>[u.id??null,u.aide,u.sk?.[0]?.name??null]))};
}
globalThis.__d3Features=features;
const src=fs.readFileSync(path.join(__dirname,'../collect-calibration.js'),'utf8');
const needle='    seed, strategy, source, day, id: contract.id';
if(!src.includes(needle))throw Error('collector interface changed');
const code=src.replace(needle,'    feature: globalThis.__d3Features(spec, Stats),\n'+needle).replace("require('./bot.js')","require('../bot.js')");
module._compile(code,__filename);
