'use strict';
// node tools/sim/diplomacy_summary.js runs.jsonl [more.jsonl ...] [--csv]
const fs=require('node:fs'),assert=require('node:assert/strict');
const {mulberry}=require('./bot.js');
const args=process.argv.slice(2);
const pairs=args.filter(p=>p!=='--csv').flatMap(p=>
 fs.readFileSync(p,'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line))
).sort((a,b)=>a.i-b.i);
assert.ok(pairs.length);
assert.equal(new Set(pairs.map(p=>p.budget)).size,1);
assert.equal(new Set(pairs.map(p=>p.i)).size,pairs.length);
for(const {fight,mediate} of pairs){
 assert.deepEqual(fight.first,mediate.first);
 assert.equal(fight.starter,mediate.starter);
 assert.equal(fight.mediations,0);
 assert.equal(mediate.mediations,mediate.eligible);
 for(const row of [fight,mediate]){
  row.direct=row.warGold+row.payout-row.warFees;
  for(const k of ['inflationCost','tradeLoss','restrictedYears','priceTotal','peaceFees','postIncome','peaceGold','peaceJobs'])row[k]??=0;
 }
}
const metrics=['year','net','reward','payroll','spent','jobs','battles','wins','warGold','warFees',
 'payout','direct','inflationCost','tradeLoss','restrictedYears','priceTotal','peaceFees','postIncome','peaceGold','peaceJobs','mediations','brokerPay','deaths','fallen','roster','away'];
if(args.includes('--csv')){
 console.log(['scenario','seed','starter','policy','firstYear',...metrics,'over','arrearsYear','negativeYear','ending'].join(','));
 for(const p of pairs)for(const key of ['fight','mediate']){
  const r=p[key];
  console.log([p.budget,p.i,r.starter,key,r.first?.year,...metrics.map(k=>r[k]),+!!r.over,r.arrears,r.negative,r.over||''].join(','));
 }
 process.exitCode=0;
}else{
 summarize(pairs);
 const eligible=pairs.filter(p=>p.fight.first);
 if(eligible.length && eligible.length!==pairs.length)summarize(eligible);
}
function avg(a){return a.reduce((x,y)=>x+y,0)/a.length;}
function quantile(a,p){
 const sorted=[...a].sort((x,y)=>x-y),i=p*(a.length-1);
 return sorted[Math.floor(i)]+(sorted[Math.ceil(i)]-sorted[Math.floor(i)])*(i%1);
}
function summarize(rows){
 const random=mulberry(1218);
 const diff=rows.map(r=>r.fight.net-r.mediate.net);
 const samples=Array.from({length:10000},()=>avg(diff.map(()=>diff[Math.floor(random()*diff.length)])));
 const completed=rows.filter(r=>!r.fight.over&&!r.mediate.over);
 const result={completed:completed.length,completedMean:completed.length?avg(completed.map(r=>r.fight.net-r.mediate.net)):null,
  pairs:rows.length,fightAhead:diff.filter(v=>v>0).length,ties:diff.filter(v=>v===0).length,
  mean:avg(diff),median:quantile(diff,.5),pairedCI:[quantile(samples,.025),quantile(samples,.975)]};
 for(const key of ['fight','mediate']){
  const a=rows.map(r=>r[key]);
  const means=Object.fromEntries(metrics.map(k=>[k,avg(a.map(r=>r[k]))]));
  result[key]={means,median:quantile(a.map(r=>r.net),.5),battleWinRate:means.wins/means.battles,
   over:a.filter(r=>r.over).length,bankrupt:a.filter(r=>r.over==='bankrupt').length,arrears:a.filter(r=>r.arrears).length,negative:a.filter(r=>r.negative).length};
 }
 console.log(JSON.stringify(result,(_,v)=>typeof v==='number'?+v.toFixed(4):v,2));
}
