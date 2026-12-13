'use strict';
// Isolate only the nine ultimate changes with the same current battle engine.
// OLD_ROOT points to the D4 P3 game checkout; inputs are the D4 frozen offers.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const [mode,dir,key,limit='35']=process.argv.slice(2);
const list=['fixer','elfwarden','blademaster','shadowlord','veteran','spellblade','liberator','siegemaster','warlord'];
assert(['before','solo'].includes(mode));
const old=vm.createContext({}),classes=fs.readFileSync(path.join(process.env.OLD_ROOT,'js/classes.js'),'utf8');
// The lexical class/skill tables do not need game state.
vm.runInContext(fs.readFileSync(path.join(process.env.OLD_ROOT,'js/data.js'),'utf8')+'\n'+classes,old);
const ult=JSON.parse(vm.runInContext('JSON.stringify(CAPTAIN_ULT)',old));
const revert=Object.fromEntries(list.filter(k=>mode==='before'||k!==key).map(k=>[k,ult[k]]));
process.env.SIM_ULT_KNOBS=JSON.stringify({ult:revert});
process.argv.splice(2,process.argv.length-2,dir,key,limit);
const src=fs.readFileSync(path.join(__dirname,'d4-swaps.cjs'),'utf8');
const from='  const offSpec=swapped(s,key,false,1,ref)';
assert(src.includes(from));
const mask=JSON.stringify(Object.keys(revert));
module._compile(src.replace(from,`  if (!${mask}.includes(key)&&!s.groups.some((g,i)=>g.units.some((u,j)=>(i!==ref.i||j!==0)&&u.ult&&${mask}.includes(u.ult.key))))continue;
`+from),__filename);
