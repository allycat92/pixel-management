'use strict';
// Isolate an outbreak from income and combat RNG. The campaign comparison
// assumes successful objectives and leaves diplomacy and NPC armies live.
const assert=require('node:assert/strict'),start=require('./seal_timing');
function finish(G,option){
 const s=G.state,c=G.postWorldJob(option);assert.ok(c);
 s.contracts=s.contracts.filter(x=>x!==c);
 G.worldResult(c,true,s.mercs,[],{notes:[]});
}
function outbreak(G,h){G.breakSeal(G.sealsOf(h)[0],h);return G.state.scourge;}
{
 const {G,s}=start(2),sc=outbreak(G,'north');
 const initial=G.strength(sc.key);
 for(let year=1;year<=8;year++){
   s.day++;G.sealCycleYear();G.sealCycleYear();
   assert.equal(sc.idle,year);
   const t=year<2?0:year<5?1:year<8?2:3;
   assert.equal(G.regionalStage(sc),t);
   if(!t)continue;
   const p=Object.keys(sc.raids).find(p=>sc.raids[p]===s.day);
   assert.ok(G.district(p).refugees>0);
   assert.equal(G.warMarket(p).route,t===1?50:0);
   assert.ok(G.warMarket(p).inflation>=t*5);
   if(t===3)assert.ok(Object.keys(G.worldBook().packs).length);
 }
 assert.ok(G.strength(sc.key)>initial);
 assert.ok(G.save()&&G.load());
 assert.equal(G.state.scourge.idle,8);
 const job=()=>G.sealOffers().find(x=>x.kind==='regional');
 finish(G,job());assert.equal(G.state.scourge.idle,5);
 G.state.day++;G.sealCycleYear();assert.equal(G.state.scourge.idle,5);
 finish(G,job());assert.equal(G.state.scourge.idle,2);
 finish(G,job());assert.equal(G.regionalHosts().length,0);
 for(const p of Object.keys(sc.raids))assert.equal(G.regionalDisruption(p),0);
}
{
 const run=guard=>{
   const {G,s}=start(4),x=G.sealsBook().houses.crown;
   const find=()=>G.sealOffers().find(j=>j.route==='patrol'&&j.key==='crown');
   assert.ok(!find());G.shiftSeal('crown',25,0,25);assert.ok(find());
   if(guard)finish(G,find());
   const log=[];
   for(let i=1;i<=5;i++){
     s.day++;G.warShock(['crown'],4,'loss');G.sealCycleYear();
     log.push([x.value,x.unrest,x.cap]);
     if(guard)assert.equal(!!find(),i===5);
   }
   return log;
 };
 const plain=run(false),guard=run(true);
 for(let i=0;i<3;i++){
   assert.ok(guard[i][0]>plain[i][0]);assert.ok(guard[i][1]<plain[i][1]);
   assert.equal(guard[i][2],plain[i][2]);
 }
}
{
 const {G,s}=start(2),sc=outbreak(G,'north');
 const p=G.regionalZone(sc).find(q=>G.owner(q)==='north');
 const quote=()=>G.makeContract({type:'hunt',issuer:'locals',province:p});
 s.branches[p]=true;
 assert.equal(G.branchExpense(),75);assert.equal(quote().regionalRate,-10);
 const x=G.sealsBook().houses.crown;
 const cap=x.cap;
 for(let i=1;i<=8;i++){
   s.day++;G.sealCycleYear();
   assert.equal(x.cap,cap-(i>=5?1:0)-(i===8?1:0));
 }
 assert.equal(G.branchExpense(),255);assert.equal(quote().regionalRate,-40);
 assert.ok(!G.makeContract({type:'hunt',issuer:'locals',province:p,noDeadline:true}).regionalRate);
 G.breakSeal(G.sealsOf('church')[0],'church');G.invasionYear();
 assert.equal(G.supplyLines().length,6);assert.equal(s.frontSupply.allies[0],sc.key);
 assert.equal(s.frontSupply.cost,5520);
 for(let i=0;i<3;i++)finish(G,G.sealOffers().find(j=>j.kind==='regional'));
 assert.equal(s.frontSupply.cost,5520);
 assert.equal(G.regionalAllies().length,0);assert.equal(x.cap,cap);
 assert.equal(G.sealsBook().houses.church.value,0);
 assert.equal(G.branchExpense(),15);assert.equal(quote().regionalRate,20);
 assert.ok(G.save()&&G.load());assert.equal(G.regionalRate(p),20);
 G.state.day++;G.invasionYear();assert.equal(G.state.frontSupply.cost,4800);
 G.state.day+=13;assert.equal(G.regionalRate(p),20);
 G.state.day++;assert.equal(G.regionalRate(p),0);
}
for(const h of ['north','elves','cities','jarls','khan']){
 const summary=[];
 for(const act of [false,true]){
   let raids=0,closed=0,damage=0,standing=0,peak=0;
   for(let seed=1;seed<=4;seed++){
     const {G,s}=start(seed),sc=outbreak(G,h);
     for(let i=1;i<=12&&!s.over;i++){
       const j=G.sealOffers().find(x=>x.kind==='regional'&&x.key===sc.key);
       if(act&&j&&i<=3)finish(G,j);
       s.day++;G.worldDaily();
       if(s.day%7===1&&!s.over)G.worldWeekly();
       s.pendingReports.length=0;
       peak=Math.max(peak,G.provincesOf(sc.key).length);
       for(const p of Object.keys(sc.raids||{})){
         if(sc.raids[p]===s.day)raids++;
         if(G.regionalDisruption(p)>=2&&G.warMarket(p).route===0)closed++;
       }
     }
     if(G.regionalHosts().some(x=>x.key===sc.key))standing++;
     damage+=100-G.sealsBook().houses.crown.value;
   }
   assert.ok(peak<=6);
   summary.push({act,raids,closed,standing,peak,damage:damage/4});
 }
 console.log(h,JSON.stringify(summary));
 assert.ok(summary[0].raids>summary[1].raids);
 assert.equal(summary[1].standing,0);
}