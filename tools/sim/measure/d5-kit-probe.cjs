'use strict';
// Reuse the same D4 matched samples/roles; variant changes are not game edits.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [job,...rest]=process.argv.slice(2);
let f,from,to;
if(job==='fixed'){
 f='d4-kit.cjs';
 from='const g=own(on);';
 to="const g=require('./d5-kit-patch.cjs').patchSpec({groups:[own(on)]},key,'single').groups[0];";
}else if(job==='offers'){
 f='d4-swaps.cjs';
 from='return {...s,groups:s.groups.map((x,i)=>i===ref.i?{...x,units:[u,...g.units.slice(1)]}:x)};';
 to="return require('./d5-kit-patch.cjs').patchSpec({...s,groups:s.groups.map((x,i)=>i===ref.i?{...x,units:[u,...g.units.slice(1)]}:x)},which,process.env.D5_KIT_MODE||'single',ref.i);";
}else throw Error('fixed|offers');
process.argv.splice(2,process.argv.length-2,...rest);
const src=fs.readFileSync(path.join(__dirname,f),'utf8');assert(src.includes(from));
module._compile(src.replace(from,to),__filename);
