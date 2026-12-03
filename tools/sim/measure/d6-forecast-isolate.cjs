'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {make}=require('./d6-kit-helpers.cjs'),{makeScript}=require('../bot');
const [dir]=process.argv.slice(2),knobs=require('./d6-d5-forecast.json'),now=make();
const old=vm.createContext({console});
makeScript(['battle.js'],'var STAT_KNOBS='+JSON.stringify(knobs.stats)+';var ULT_KNOBS='+JSON.stringify(knobs.ULT_KNOBS)+';').runInContext(old);
const tables={},threshold=3;
const src=fs.readdirSync(dir).filter(f=>/^specs-\d+\.jsonl$/.test(f)).sort();
let count=0,changed=0,reco=0,diff=0;
for(const p of src){
 for(const line of fs.readFileSync(path.join(dir,p),'utf8').trim().split('\n')){
  for(const r of JSON.parse(line).pools){
    const s=now.normalize(r.spec),a=old.Stats.forecast(s),b=now.Stats.forecast(s),k=r.kind;
    const g=tables[k]??=Array.from({length:5},()=>Array(5).fill(0));
    g[a.band][b.band]++;
    const x=old.Battle.run(s),y=now.Battle.run(s);
    count++;changed+=+(a.band!==b.band);reco+=+((a.band>=threshold)!==(b.band>=threshold));diff+=+(x.hash!==y.hash);
  }
 }
}
assert(count>0);
console.log(JSON.stringify({count,changed,threshold,recommendationCrossings:reco,battleHashDiff:diff,tables}));
