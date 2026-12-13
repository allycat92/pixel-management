'use strict';
// Recover unmodified D62 native-replay ordinals and per-captain rows without resimulating identical js/ and tools/sim/.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [src,out]=process.argv.slice(2);if(!src||!out)throw Error('D62-OFFICIAL DIRECTORY OUTPUT');
fs.mkdirSync(out,{recursive:true});
for(const f of fs.readdirSync(src).filter(s=>s.endsWith('.json'))){
 const a=JSON.parse(fs.readFileSync(path.join(src,f))),groups=new Map();assert.ok(a.controls===3&&!a.missing);
 for(const x of a.rows){
  const k=x.stageSeed+':'+x.stage;
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push(x);
 }
 const stages=a.hashes.map(([hash,seed,stage])=>{
  const k=seed+':'+stage, b=groups.get(k)||[];groups.delete(k);
  const t=b[0];
  assert.ok(b.every(x=>x.quest===t.quest&&x.day===t.day&&x.star===t.star&&x.w===t.w&&x.battleT===t.battleT));
  return {hash,stage,seed,caps:b.map(r=>r.key),casts:b.filter(r=>r.cast).map(r=>[r.key,+r.castT.toFixed(2)]).sort((a,b)=>a[1]-b[1]),
    ...(t?{day:t.day,quest:t.quest,star:t.star,t:+t.battleT.toFixed(2),win:t.w,end:t.end}:{})};
 });
 assert.ok(!groups.size);
 fs.writeFileSync(path.join(out,'base-'+f),JSON.stringify({mode:a.mode,arm:'base',seed:a.seed,day:a.day,terminal:a.terminal,missing:0,stages}));
}
