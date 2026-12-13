'use strict';
// Diagnostic only: with the actual old growth profile applied, isolate the
// two bot-only bed/promotion policies by toggling one local bot predicate.
const fs=require('node:fs'),crypto=require('node:crypto'),Module=require('node:module');
const assert=require('node:assert/strict');
const filename=require.resolve('../bot');
const src=fs.readFileSync(filename,'utf8');
const needle='const paceBot = !!(G.pace && G.pace());';
assert.equal(src.split(needle).length,2);
const patched=new Module(filename,module);
patched.filename=filename;patched.paths=module.paths;
patched._compile(src.replace(needle,'const paceBot = false;'),filename);
const guarded=patched.exports;
const normal=require('../bot');
const old=JSON.parse(fs.readFileSync(require.resolve('../profiles/old_growth.json'),'utf8'));
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const modes=['roll','battle'];
const seeds=process.argv[2]?.split(',').map(Number)||[1,2,3,4,5,6,7,8];
const maxDay=Number(process.argv[3]||365);
for(const resolve of modes){
 const scripts=[
  normal.makeScript(resolve==='battle'?['battle.js']:[]),
  normal.makeScript(resolve==='battle'?['battle.js']:[],'var PACE_KNOBS={on:true};var LEVEL_KNOBS='+JSON.stringify(old)+';'),
  guarded.makeScript(resolve==='battle'?['battle.js']:[],'var PACE_KNOBS={on:true};var LEVEL_KNOBS='+JSON.stringify(old)+';'),
 ];
 for(const seed of seeds){
  const three=[normal,normal,guarded].map((m,i)=>m.run(seed,maxDay,'default',{resolve,script:scripts[i],shadow:false}));
  const hashes=three.map(digest);
  const [p0,pold,fixed]=three;
  console.log(JSON.stringify({mode:resolve,seed,hashes,actualEqual:hashes[0]===hashes[1],isolatedEqual:hashes[0]===hashes[2],
    firstDiffFields:Object.keys(p0).filter(k=>digest(p0[k]??null)!==digest(pold[k]??null)),
    milestones:three.map(x=>({day:x.day,over:x.over,rankAt:x.rankAt,gold:x.gold,broken:x.w2.ending?.key||null}))}));
 }
}
