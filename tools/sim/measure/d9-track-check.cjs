'use strict';
const assert=require('node:assert/strict'),cp=require('node:child_process'),path=require('node:path');
const {run}=require('../bot');
const file=path.join(__dirname,'d9-captrack.cjs');
for(let seed=9001;seed<=9004;seed++){
 const plain=run(seed,365,'default',{resolve:'battle',shadow:false});
 const read=arm=>JSON.parse(cp.execFileSync(process.execPath,[file,arm,seed,seed],{encoding:'utf8',maxBuffer:4_000_000})).r;
 const tracker=read('A0'),identity=read('identity');
 assert.equal(JSON.stringify(tracker),JSON.stringify(plain),'A0 tracking changed '+seed);
 assert.equal(JSON.stringify(identity),JSON.stringify(tracker),'identity changed '+seed);
 console.log(JSON.stringify({seed,plainVsTracker:'byte-identical',identityVsTracker:'byte-identical',ending:plain.over,day:plain.day}));
}
