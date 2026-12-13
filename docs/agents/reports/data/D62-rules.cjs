'use strict';
// D62 alternatives, local process only: this module does not edit tracked scripts.
const fs=require('node:fs'), path=require('node:path');
const deep=x=>JSON.parse(JSON.stringify(x));
function alter(before){
 const a=deep(before),c=a[0];
 if(c[0]==='and'&&c.length>=3)a[0]=c.length===3?c[1]:['and',...c.slice(1,-1)];
 else if(c[0]==='outnumbered')a[0]=['d62Out',1.05,1];
 else if(c[0]==='selfHp'||c[0]==='allyLow'||c[0]==='bigLow'||c[0]==='leaderLow')a[0][1]=Math.min(.90,+(c[1]+.15).toFixed(2));
 else if(c[0]==='allyLowN'||c[0]==='foeLow')a[0][1]=Math.max(1,c[1]-1);
 else if(['marked','inRange','monsters','kills','ownSpecialHit','foesNear','cluster'].includes(c[0])&&c[1]>=2)a[0][1]=c[1]-1;
 else a.push(['d62Time',12]);
 return a;
}
function hooks(read, key, observe){
 return function(f,...args) {
  let s=read.call(this,f,...args);
  if(typeof f!=='string'||typeof s!=='string')return s;
  const basename=path.basename(f), add=(orig,target)=>{const i=s.indexOf(orig);if(i<0||s.indexOf(orig,i+orig.length)>=0)throw Error('anchor: '+orig);s=s.replace(orig,target)};
  if(basename==='classes.js'&&key!=='base'&&key!=='all-lab'){
   s+='\n{ const k='+JSON.stringify(key)+'; if(!CAPTAIN_ULT[k])throw Error("unknown option "+k); CAPTAIN_ULT[k].trig=('+alter.toString().replace('deep(before)','JSON.parse(JSON.stringify(before))')+')(CAPTAIN_ULT[k].trig); }\n';
  }
  if(basename==='battle.js'){
   if(key!=='base')add("      case 'selfHp':",`      case 'd62Time': return t>=c[1] ? true : null;
      case 'd62Out': { let a=0,b=0; for(const e of live){if(!e.alive||e.fled||e.summon||e.g.routed)continue;if(e.side===u.side)a++;else b++;}return b>=a*c[1]&&b-a>=c[2]?true:null;}
      case 'selfHp':`);
   if(observe){
    add('  function tryUlt(st, u, live) {',`  function d62Ment(st,u,live) {
      if(u.side===0&&u.g.kind==='own'&&u.capKey&&!u.ultUsed&&trigMet(st,u,live||st.units.filter(a=>a.alive&&!a.fled)))u.d62Met=true;
    }
    function tryUlt(st, u, live) {
      d62Ment(st,u,live);`);
    add('      if (u.ultUsed || !u.alive || u.fled || u.g.routed) continue;\n      live = live || st.units.filter','      if (u.ultUsed || !u.alive || u.fled || u.g.routed) {d62Ment(st,u,live); continue;}\n      live = live || st.units.filter');
   }
  }
  return s;
 };
}
if(process.env.D62_GATE_KEY&&process.env.D62_GATE_KEY!=='base')fs.readFileSync=hooks(fs.readFileSync,process.env.D62_GATE_KEY,false);
module.exports={alter,hooks};
