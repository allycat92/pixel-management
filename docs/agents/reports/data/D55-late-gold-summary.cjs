#!/usr/bin/env node
'use strict';
// node D55-late-gold-summary.cjs OUTPUT_DIR  (stdout: JSON)
const fs=require('node:fs'),p=require('node:path'),dir=process.argv[2]||'raw';
const all=fs.readdirSync(dir).filter(x=>/-(stock|sinks|control)\.json$/.test(x)).map(x=>JSON.parse(fs.readFileSync(p.join(dir,x))));
const stocks=all.filter(x=>x.variant==='stock'&&x.version===2);
const bands=[[1,99],[100,199],[200,299],[300,500]];
const quant=(xs,n)=>{const a=xs.slice().sort((a,b)=>a-b),i=(a.length-1)*n,l=Math.floor(i);return a.length?Math.round(a[l]+(a[Math.ceil(i)]-a[l])*(i-l)):null};
const stats=a=>({n:a.length,med:quant(a,.5),p90:quant(a,.9),min:a.length?Math.min(...a):null,max:a.length?Math.max(...a):null});
const isDry=x=>!x.fac&&!x.branch&&!x.refine;
const reserve=x=>x.wage+x.upkeep+x.back+x.staff;
const total=(a,k,v)=>{a[k]=(a[k]||0)+v;return a;};
const incomeOut=x=>x[2]>0?'income':'out';
const group=k=>k.startsWith('reward.')?'reward':k.startsWith('lossPay.')?'lossPay':
 ['wage','externalUpkeep','backPay','staffWage','payShortfallMixed'].includes(k)?'payroll':
 ['hireUnit','hireSpecial','scoutHire','scoutInfo','scoutSend','staffHire','staffInfo'].includes(k)?'recruitScout':
 ['captainTrial','captainHire'].includes(k)?'captain':
 ['externalSign','externalRenew'].includes(k)?'external':
 ['promotion','master'].includes(k)?'promotion':k;
const medBy=(groups,keys)=>Object.fromEntries(keys.map(k=>[k,stats(groups.map(g=>g[k]||0))]));
function at(mode){
 const rr=stocks.filter(r=>r.mode===mode),days=rr.flatMap(r=>r.daily), ends=rr.reduce((a,r)=>total(a,r.end,1),{});
 const band=bands.map(([lo,hi])=>{
  const cur=days.filter(x=>x.day>=lo&&x.day<=hi), samp=cur.filter(d=>d.sponsor!=null);
  const entries=rr.filter(r=>r.daily.some(x=>x.day>=lo&&x.day<=hi)).map(r=>r.tx.filter(x=>x[0]>=lo&&x[0]<=hi));
  const sums=entries.map(x=>x.reduce((a,t)=>total(total(a,incomeOut(t),Math.abs(t[2])),group(t[1]),Math.abs(t[2])),{}));
  for(let i=0;i<sums.length;i++)for(const [,k,v] of entries[i])if(['wage','externalUpkeep','backPay','staffWage','payShortfallMixed'].includes(k))total(sums[i],k,Math.abs(v));
  return {lo,hi,seeds:entries.length,balance:stats(cur.map(d=>d.gold)),afterPay:stats(cur.map(d=>d.gold-reserve(d))),dry:cur.filter(isDry).length,
   balanceUp:rr.reduce((a,r)=>a+r.daily.filter((x,i)=>i>0&&lo<=x.day&&x.day<=hi&&x.gold>r.daily[i-1].gold).length,0),cashOnly:cur.filter(x=>!isDry(x)&&!x.canBuy).length,facNone:cur.filter(d=>!d.fac).length,branchNone:cur.filter(d=>!d.branch).length,refineNone:cur.filter(d=>!d.refine).length,
   shopDays:cur.filter(d=>d.shop>0).length,sponsorSamples:samp.length,sponsorAvail:samp.filter(d=>d.sponsor>0).length,sponsorAffordable:samp.filter(d=>d.sponsorAffordable>0).length,
   tx:medBy(sums,[...new Set(sums.flatMap(Object.keys))])};
 });
 const atDay=[100,200,300,330,365,400,450,500].map(day=>{
  const a=days.filter(x=>x.day===day);
  return {day,balance:stats(a.map(x=>x.gold)),afterPay:stats(a.map(d=>d.gold-reserve(d))),branch:stats(a.map(d=>d.branch)),branchCost:stats(a.map(d=>d.branchCost)),refine:stats(a.map(d=>d.refine)),refineLeft:stats(a.map(d=>d.refineLeft)),shop:stats(a.map(d=>d.shop)),sponsor:stats(a.filter(d=>d.sponsor!=null).map(d=>d.sponsor)),rank:a.reduce((o,d)=>total(o,d.rank,1),{})};
 });
 const dryRuns=rr.map(r=>{
  const i=r.daily.findIndex(isDry);
  const ii=r.daily.findIndex(x=>isDry(x)&&x.rank==='S');
  const tail=i<0?[]:r.daily.slice(i);
  let streak=0,longest=0;for(const x of r.daily){streak=isDry(x)?streak+1:0;longest=Math.max(streak,longest);}
  return {s:r.seed,beg:i<0?null:r.daily[i].day,late:ii<0?null:r.daily[ii].day,
   after:tail.length?tail.length-1:null,dryAfter:tail.slice(1).filter(isDry).length,
   dryUp:tail.filter((x,i)=>i>0&&isDry(x)&&x.gold>tail[i-1].gold).length,lateDryUp:r.daily.filter((x,i)=>i>0&&x.day>=200&&isDry(x)&&x.gold>r.daily[i-1].gold).length,
   longest,persistent:streak,facLast:r.daily.find(d=>!d.fac)?.day??null};
 });
 const tx=rr.flatMap(r=>r.tx).reduce((a,x)=>total(a,x[1],x[2]),{});
 const late=dryRuns.filter(x=>x.late!=null);
 return {n:rr.length,ends,endStats:stats(rr.map(r=>r.day)),endGold:stats(rr.map(r=>r.gold)),band,atDay,tx,shortPay:rr.reduce((n,r)=>n+r.shortPay,0),unknown:rr.flatMap(r=>Object.keys(r.unknown)),dryRuns,lateDryRuns:late.length,lateDryUp:dryRuns.reduce((n,r)=>n+r.lateDryUp,0),maxDry:Math.max(0,...dryRuns.map(r=>r.longest))};
}
const compare=[];
for(const alt of all.filter(x=>x.variant==='sinks'||x.variant==='control')){
 const base=stocks.find(b=>b.mode===alt.mode&&b.seed===alt.seed);if(!base)continue;
 const d=Math.min(base.day,alt.day),bD=base.daily.find(x=>x.day===d),aD=alt.daily.find(x=>x.day===d);
 const sx=k=>-alt.tx.filter(x=>x[0]<=d&&x[1]===k).reduce((n,x)=>n+x[2],0);
 compare.push({mode:alt.mode,seed:alt.seed,type:alt.variant,base:[base.day,base.end,base.gold],alt:[alt.day,alt.end,alt.gold],common:[d,bD?.gold,aD?.gold],d300:[base.daily.find(x=>x.day===300)?.gold,alt.daily.find(x=>x.day===300)?.gold],same:base.stateHash===alt.stateHash,refine:sx('refine'),sponsor:sx('sponsor')});
}
console.log(JSON.stringify({version2:stocks.length,basic:at('basic'),scout:at('scout'),compare},null,2));
