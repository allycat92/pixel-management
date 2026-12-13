'use strict';
// Two independent D63 rule arms, only in memory. No writes to the checkout.
const fs=require('node:fs'), path=require('node:path');
const LOW=['bard','shadowqueen','arbalest','pilgrim','frostjarl','rootkeeper','titan','veteran','blademaster','censer','fieldmedic','lightbearer','tactician','elfwarden','hexer','inquisitorlord','pirateking','dragonslayer'];
const HP={
 shadowqueen:['allyLowN',2,.5],frostjarl:['selfHp',.75],rootkeeper:['selfHp',.75],
 titan:['selfHp',.8],blademaster:['selfHp',.75],censer:['allyLowN',2,.5],
 elfwarden:['allyLow',.55],inquisitorlord:['allyLow',.4],pirateking:['allyLow',.5]
};
function hook(read,arm){
 if(!['base','timer','hp'].includes(arm))throw Error('arm must be base, timer, hp');
 if(arm==='base')return read;
 return function(f,...args){
  let s=read.call(this,f,...args);
  if(typeof f!=='string'||typeof s!=='string')return s;
  const file=path.basename(f);
  if(file==='classes.js'&&arm==='hp'){
   s+=`\nfor(const [k,hp] of Object.entries(${JSON.stringify(HP)})){
    const a=CAPTAIN_ULT[k]?.trig?.[0];
    if(a?.length!==3||a[0]!=='and'||JSON.stringify(a[2])!==JSON.stringify(hp))throw Error('D63 first conjunction changed: '+k);
    CAPTAIN_ULT[k].trig=[a[1],...CAPTAIN_ULT[k].trig.slice(1)];
   }\n`;
  }
  if(file==='battle.js'&&arm==='timer'){
   const old='    if (u.ultD.fb && ratio(u) <= (u.ultD.fb < 1 ? u.ultD.fb : UT().fbHp)) return { fb: true };\n    return null;';
   if(!s.includes(old)||s.indexOf(old)!==s.lastIndexOf(old))throw Error('D63 timer anchor changed');
   s=s.replace(old,old.replace('    return null;',`    // Only D63 local test. Existing normal/low-health fallback logic precedes the timer.\n    if (st.t + 1e-8 >= 12 && ${JSON.stringify(LOW)}.includes(u.ult?.key)) return { d63Time: true };\n    return null;`));
  }
  return s;
 };
}
if(process.env.D63_GATE_ARM)fs.readFileSync=hook(fs.readFileSync,process.env.D63_GATE_ARM);
module.exports={LOW,HP,hook};
