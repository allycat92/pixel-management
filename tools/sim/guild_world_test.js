'use strict';
const assert=require('node:assert/strict'),start=require('./seal_timing');
const report=()=>({notes:[]});
let formations=0;
function units(G){
 const co=G.ownCompanies()[0];return [{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
}
// Force outcomes only for branch coverage. Build each card and its combat formation first.
function finish(G,j,won=true){
 const s=G.state,c=G.postWorldJob(j);
 assert.ok(c,j?.title);assert.equal(c.worldJob.kind,j.kind);assert.equal(c.title,j.title);
 assert.ok(!G.postWorldJob(j));
 assert.ok(!G.deadTarget(c),c.title);
 assert.ok(G.muster(c,units(G)).groups.some(g=>g.side===1));formations++;
 s.contracts=s.contracts.filter(x=>x!==c);
 G.worldResult(c,won,s.mercs,[],report());
 return c;
}
for(let i=0;i<3;i++){
 const {G,s}=start(31);
 s.day=8;G.worldYear();
 const d=G.worldBook().dynasty,w=d.war;
 for(let n=0;n<3;n++){
   const j=G.throneOffers().find(j=>j.key===String(i));assert.equal(j.step,n);
   finish(G,j);
   if(n===0)assert.equal(G.throneOffers().length,1);
 }
 assert.ok(!d.war);assert.equal(d.line.length,1);
 if(i===2){
   assert.ok(G.houseFree(w.rebel));
   finish(G,G.throneOffers().find(j=>j.kind==='protector'));
   const gold=s.gold;s.day++;G.worldYear();assert.equal(s.gold,gold+35);
   finish(G,G.throneOffers()[0]);assert.ok(!G.houseFree(w.rebel));
 }
}
{
 const {G,s}=start(72),b=G.worldBook();
 assert.equal(G.reputationOffers().length,0);
 for(const type of ['escort','raid','explore'])for(let i=0;i<2;i++)G.worldResult({type},true,s.mercs,[],report());
 assert.equal(G.reputationOffers().length,6);
 for(let i=0;i<6;i++)for(let n=0;n<3;n++){
   Object.assign(b.standing,{honor:35,dread:35,craft:35});
   finish(G,G.reputationOffers().find(x=>x.key===String(i)));
 }
 assert.equal(G.reputationOffers().length,0);
}
for(const route of ['guide','dig']){
 const {G,s}=start(11);s.rep=999999;
 assert.equal(G.trailOffers().length,8);
 for(const k of Object.keys(G.wilderness)){
   for(let n=0;n<3;n++){
     const j=G.trailOffers().find(x=>x.key===k&&(n!==1||x.route===route));
     const c=finish(G,j);assert.ok(G.expeditionCost(c)>0);
     assert.equal(G.yearDuration(c,1),[2,4,route==='guide'?4:6][n]);
   }
   assert.equal(G.worldBook().trails[k].step,3);
 }
 G.outpostYear();assert.equal(G.trailOffers().length,0);
 assert.ok(G.save()&&G.load());assert.equal(Object.keys(G.worldBook().trails).length,8);
}
{
 const {G,s}=start(18),b=G.worldBook();
 G.spawnPack('wheat','들늑대',4);G.spawnPack('wheat','고블린',6);
 assert.equal(b.packs.wheat.count,2);
 finish(G,G.packOffers().find(x=>x.key==='track'));
 finish(G,G.packOffers().find(x=>x.key==='nest'));
 assert.ok(!b.packs.wheat);
 G.spawnPack('wheat','들늑대',10);s.day=3;G.ecologyYear();
 assert.ok(b.packs.wheat.count<10);
 for(let i=0;i<35;i++){s.day++;G.ecologyYear();}
 assert.ok(Object.keys(b.packs).length<=14);
}
for(const f of ['crown','church','north','elves','cities'])for(const route of ['strike','rescue']){
 const {G,s}=start(12);
 G.breakSeal(G.sealsOf(f)[0],f);G.invasionYear();
 const a=G.worldBook().crisis;
 assert.equal(a.key,s.calamity);
 finish(G,G.crisisOffers()[0],false);assert.equal(a.step,0);
 for(let n=0;n<5;n++){
   const j=G.crisisOffers().find(x=>n!==2||x.route===route);
   assert.equal(j.step,n);finish(G,j);
 }
 assert.equal(a.step,5);assert.equal(a.route,route);assert.equal(a.pressure,0);
 assert.equal(G.crisisOffers().length,0);assert.ok(s.calamity);
 const u={st:{atk:100,hp:100}};G.worldUnit(s.mercs[0],u,{target:a.key});
 assert.equal(route==='strike'?u.st.atk:u.st.hp,route==='strike'?105:107);
 G.defeatCalamity();assert.ok(!G.worldBook().crisis);
}
{
 const {G,s}=start(1),j=G.trailOffers()[0],tmp=G.postWorldJob(j);
 assert.ok(G.cancelWorldJob(tmp.id));
 const c=G.postWorldJob(j),gold=s.gold;
 assert.ok(G.dispatch(c.id,units(G)));
 assert.equal(s.gold,gold-G.expeditionCost(c));
 assert.equal(G.turnsLeft(s.missions[0]),2);
 assert.ok(G.save()&&G.load());assert.ok(!G.postWorldJob(j));
 G.advanceTurn();G.advanceTurn();
 assert.equal(G.state.missions.length,0);assert.ok(G.state.pendingReports.length);
}
{
 const {G,s}=start(6),j=G.trailOffers()[0],t=s.rivalry.teams[0];
 t.pact=s.day+1;t.bond=3;t.offices=[j.p];
 s.alumni=[{age:40,day:s.day,name:'Tutor',afterLife:{key:'scholar',done:s.day}}];
 const c=G.postWorldJob(j),u={st:{atk:100,hp:100}};
 G.worldUnit({journey:{endings:[{key:'trail'}]}},u,c);
 assert.equal(u.st.hp,106);assert.equal(u.st.atk,105);
}
console.log('World campaigns passed:',formations,'formations, all paths, real expedition dispatch, save and return');
