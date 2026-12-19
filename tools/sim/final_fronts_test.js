'use strict';
const assert=require('node:assert/strict');
const {fixture,orders}=require('./final_fronts');
for(const faction of ['church','crown']){
 const {G,s,party}=fixture(faction);
 const cal=s.calamity, list=()=>s.contracts.filter(c=>c.final);
 const pick=i=>list().find(c=>c.endgame.slot===i);
 const send=(slot,from)=>{
   const c=pick(slot);
   assert.equal(G.dispatch(c.id,orders(G,c,party.slice(from),true)),true);
   const m=s.missions.at(-1);
   assert(!G.specBroken(m));
   assert.equal(m.spec.groups.filter(g=>!g.side).flatMap(g=>g.units).length,c.raidSize);
   assert.equal(m.spec.groups.find(g=>g.side).units[0].raidPhases.length,slot===4?2:1);
   return m;
 };
 // Force routing outcomes only. final_fronts.js measures the untouched specs.
 function settle(fail){
   for(const m of s.missions){
     m.returnDay=s.day;m.returnSeason=G.seasonIndex();
     const lose=m.contract.endgame.slot===fail;
     for(const g of m.spec.groups)for(const u of g.units){
       if(g.side===1){u.st.hp=lose?1e8:1;u.st.atk=lose?1e6:1;}
     }
   }
   G.resolveReturns();
 }
 assert.equal(list().length,4);
 G.checkFinalBattle();assert.equal(list().length,4);
 assert(list().every(c=>G.frontRescue(c)===0));
 const before=JSON.stringify(s.raidYear);
 assert.notEqual(G.dispatch(pick(0).id,party.slice(0,3)),true);
 assert.notEqual(G.dispatch(pick(0).id,Array(4).fill(party[0])),true);
 for(let i=0;i<4;i++)send(i,4*i);
 assert.equal(JSON.stringify(s.raidYear),before);
 G.checkFinalBattle();assert.equal(list().length,0);
 const copy=JSON.parse(JSON.stringify(s));
 Object.assign(s,copy);G.migrateSave();
 assert.equal(s.missions.length,4);assert.equal(list().length,0);
 settle(3);
 assert.equal(s.calamity,cal);assert.equal(list().length,1);
 assert(pick(3));assert.equal(G.kingsOpen(cal).join(','),'3');
 assert(!G.canDeployFrom(G.company(party[0].companyId),pick(3)));
 assert.equal(G.frontRescue(pick(3)),.18);
 Object.assign(s,JSON.parse(JSON.stringify(s)));G.migrateSave();
 assert.equal(G.frontRescue(pick(3)),.18);
 assert.equal(G.frontRescue({endgame:{slot:3,losses:2}}),.36);
 assert.equal(G.frontRescue({endgame:{slot:3,losses:50}}),.36);
 assert.equal(G.frontRescue({endgame:{slot:4,losses:50}}),0);
 assert.equal(G.frontRescue({}),0);
 // Isolate the retry from random casualties on the failed front.
 const fresh=fixture(faction);
 for(const u of party.slice(12)){
   const t=G.company(u.companyId);
   Object.assign(t,fresh.G.company(t.id));
   s.mercs=s.mercs.filter(m=>!u.memberIds.includes(m.id));
   s.mercs.push(...fresh.s.mercs.filter(m=>u.memberIds.includes(m.id)));
 }
 send(3,12);settle();
 assert.equal(list().length,1);assert(pick(4));
 assert(G.canDeployFrom(G.company(party[0].companyId),pick(4)));
 const p=G.finalPattern(pick(4));
 assert.equal(G.frontRescue(pick(4)),0);
 function checkBoss(pattern){
   const threat=pattern.held*.025+pattern.joined*.12;
   assert.equal(pattern.hp,(cal==='beasts'?6.6:5.45)*(1+threat));
   assert.equal(pattern.power,(cal==='beasts'?3.95:3.85)*(1+threat*.5));
 }
 checkBoss(p);
 G.breakSeal(G.sealsOf('north')[0],'north');
 s.scourge.idle=5;
 const q=G.finalPattern(pick(4));checkBoss(q);assert.equal(q.joined,1);assert(q.power>p.power);
 G.setOwner(G.provincesOf('cities')[0],cal);
 assert(G.finalPattern(pick(4)).hp>q.hp);
 G.breakSeal(G.sealsOf(faction==='church'?'crown':'church')[0],faction==='church'?'crown':'church');
 const next=s.secondHost.key;
 send(4,0);settle();
 assert.equal(s.calamity,next);assert.equal(list().length,4);assert(list().every(c=>c.target===next));
 console.log(cal,'passed');
}

// Same defeat and same personal injury rolls. Only the previous losses vary.
function lossReport(slot,losses){
 const {G,s,party}=fixture('crown');
 if(slot===4){
   s.kingsDown={[s.calamity]:[0,1,2,3]};
   G.checkFinalBattle();
 }
 const c=s.contracts.find(x=>x.endgame?.slot===slot);
 c.endgame.losses=losses;
 assert.equal(G.dispatch(c.id,orders(G,c,party,true)),true);
 const m=s.missions[0];
 m.returnDay=s.day;m.returnSeason=G.seasonIndex();
 const foe=m.spec.groups.find(g=>g.side).units[0];
 foe.st.hp=1e7;foe.st.atk=5000;
 G.resolveReturns();
 const r=s.pendingReports.find(r=>r.quest?.id===c.id);
 assert.equal(r.outcome,'fail');
 return Array.from(r.members,v=>[v.id,v.dead,v.injury||0]);
}
const first=lossReport(0,0),second=lossReport(0,1),third=lossReport(0,2);
assert(first.some((m,i)=>m[2]>second[i][2]));
first.forEach(([id,dead,duration],i)=>{
 assert.equal(third[i][0],id);
 assert.equal(third[i][1],dead);
 assert(duration>=second[i][2] && second[i][2]>=third[i][2]);
});
assert.deepEqual(lossReport(4,0),lossReport(4,2));
console.log('Repeated defeat and unchanged boss injuries passed');
