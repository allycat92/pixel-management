'use strict';
// Run from the repository root after collecting final_probe replays.
const fs=require('node:fs'),assert=require('node:assert/strict');
const dir=process.argv.includes('--rescue')?'docs/reviews/refined/front_rescue/':'docs/reviews/refined/front_replay/';
const rows=fs.readdirSync(dir).filter(n=>n.endsWith('.json')).map(n=>JSON.parse(fs.readFileSync(dir+n)));
const sum=a=>a.reduce((s,v)=>s+v,0);
function median(a){
 const b=[...a].sort((x,y)=>x-y);
 return b.length?(b[Math.floor(b.length/2)]+b[Math.floor((b.length-1)/2)])/2:null;
}
const clear=x=>x.end==='salvation'&&!x.empty&&!x.debt;
const turns=x=>4*(x.stop[0]-x.year)+x.stop[1];
const boss=a=>a.slot===4;
const returned=x=>x.attempts.filter(a=>a.return);
const count=(xs,fn)=>xs.filter(fn).length;
function stats(xs){
 const all=xs.flatMap(returned),b=all.filter(boss),k=all.filter(a=>!boss(a));
 const ok=xs.filter(clear);
 return {
   n:xs.length,clear:ok.length,salvation:count(xs,x=>x.end==='salvation'),
   reach:count(xs,x=>x.attempts.some(boss)),firstKill:count(xs,x=>returned(x).some(a=>boss(a)&&a.won)),
   darkness:count(xs,x=>x.end==='darkness'),bankrupt:count(xs,x=>x.end==='bankrupt'),limit:count(xs,x=>x.end==='limit'),
   empty:count(xs,x=>x.empty),debt:count(xs,x=>x.debt),second:count(xs,x=>x.log.length>1),
   kings:[count(k,a=>a.won),k.length],boss:[count(b,a=>a.won),b.length],
   start:median(xs.map(x=>x.start)),spent:median(xs.map(x=>x.spent)),net:median(xs.map(x=>x.start-x.cash)),
   supply:median(xs.map(x=>x.supply)),cash:median(xs.map(x=>x.cash)),turns:median(xs.map(turns)),
   minCashOK:ok.length?Math.min(...ok.map(x=>x.minimum)):null,
   finalDeaths:sum(all.map(a=>a.dead)),finalInjuries:sum(all.map(a=>a.injuries)),
   deaths:sum(xs.map(x=>x.deaths)),injuries:sum(xs.map(x=>x.injuries)),
   medDead:median(xs.map(x=>x.deaths)),medInjured:median(xs.map(x=>x.injuries)),
   blocked:count(xs,x=>x.blocked.some(a=>a[1]==='short')),
   pending:sum(xs.map(x=>x.attempts.length-returned(x).length))
 };
}
for(const mode of ['single','both','first','delayed']){
 const xs=rows.filter(x=>x.mode===mode);
 console.log(mode,JSON.stringify(stats(xs)));
 if(process.argv.includes('--partial'))continue;
 assert.equal(xs.length,mode==='delayed'?8:15);
 for(const x of xs){
   assert.equal(x.companies,20);
   assert.equal(x.start+x.income-x.spent,x.cash);
   if(mode!=='delayed'){
     assert.equal(x.full,20);
     const y=rows.find(r=>r.id===x.id&&r.mode==='first');
     assert.equal(y.start,x.start);
     for(const k of ['members','levels','tiers'])assert.deepEqual(x.attempts.slice(0,4).map(a=>a[k]),y.attempts.slice(0,4).map(a=>a[k]));
   }
   if(mode!=='first')assert.equal(x.log.length,mode==='single'?1:2);
   for(const a of x.attempts){
     assert.equal(a.groups.length,boss(a)?8:4);
     if(boss(a)){
       const wins=returned(x).filter(v=>v.target===a.target&&v.won&&!boss(v));
       assert.equal(new Set(wins.map(v=>v.slot)).size,4);
       assert.equal(new Set(wins.flatMap(v=>v.groups)).size,16);
     }
   }
 }
}
if(!process.argv.includes('--partial')){
 const out=rows.map(x=>{
   const a=returned(x),b=a.filter(boss);
   return {id:x.id,mode:x.mode,year:x.year,full:x.full,hosts:x.log.length,ending:x.end,clear:+clear(x),seasons:turns(x),
     start:x.start,spent:x.spent,income:x.income,supply:x.supply,netCost:x.start-x.cash,minimum:x.minimum,end:x.cash,arrears:+!!x.debt,
     kingWins:count(a,v=>!boss(v)&&v.won),kingRuns:a.length-b.length,bossWins:count(b,v=>v.won),bossRuns:b.length,
     pending:x.attempts.length-a.length,finalDead:sum(a.map(v=>v.dead)),finalInjuries:sum(a.map(v=>v.injuries)),allDead:x.deaths,allInjuries:x.injuries};
 });
 fs.writeFileSync(dir+'results.csv',[Object.keys(out[0]),...out.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n');
}

// Compare the same openings across versions. Group repeats by opponent within each run.
if(process.argv.includes('--rescue')&&!process.argv.includes('--partial')){
 const old=rows.map(x=>JSON.parse(fs.readFileSync('docs/reviews/refined/front_replay/'+x.id+'_'+x.mode+'.json')));
 const report=[];
 for(const [i,x] of rows.entries()){
   const y=old[i];
   assert.equal(x.start,y.start);
   if(x.mode!=='delayed'){
     for(const field of ['members','levels','tiers','groups','power']){
       assert.deepEqual(x.attempts.slice(0,4).map(a=>a[field]),y.attempts.slice(0,4).map(a=>a[field]));
     }
   }
 }
 for(const [version,data] of [['before',old],['after',rows]]){
   for(const mode of ['single','both','first','delayed','all']){
     const sample=data.filter(x=>mode==='all'||mode===x.mode);
     for(const target of ['beasts','demons','all']){
       for(const slot of [0,1,2,3,4,'kings']){
         const byFront=[];
         for(const x of sample){
           const groups=new Map();
           for(const a of returned(x)){
             if(target!=='all'&&a.target!==target)continue;
             if(slot==='kings'?boss(a):a.slot!==slot)continue;
             const key=a.target+a.slot;
             if(!groups.has(key))groups.set(key,[]);
             groups.get(key).push(a);
           }
           byFront.push(...groups.values());
         }
         if(!byFront.length)continue;
         const runs=byFront.flat(),repeatLosses=byFront.flatMap(g=>g.slice(1)).filter(a=>!a.won);
         report.push({version,mode,target,slot,fronts:byFront.length,firstWins:count(byFront,g=>g[0].won),
           wins:count(runs,a=>a.won),battles:runs.length,injuries:sum(runs.map(a=>a.injuries)),
           dead:sum(runs.map(a=>a.dead)),repeatLosses:repeatLosses.length,
           repeatInjuries:sum(repeatLosses.map(a=>a.injuries)),repeatMembers:sum(repeatLosses.map(a=>a.members.length)),
           maxRuns:Math.max(...byFront.map(g=>g.length))});
       }
     }
   }
 }
 fs.writeFileSync(dir+'fronts.csv',[Object.keys(report[0]),...report.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n');
}
