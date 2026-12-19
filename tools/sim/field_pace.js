'use strict';
// Headless simulation seconds. Browser playback speed never enters this comparison.
const vm=require('node:vm'), assert=require('node:assert/strict');
const {makeScript,mulberry}=require('./bot.js'), script=makeScript(['battle.js']);
const samples=Number(process.argv[2]||18);
const trained=process.argv.includes('--trained'),paired=process.argv.includes('--paired');
assert.ok(Number.isInteger(samples)&&samples>0);
const out={};
for(let seed=1;seed<=samples;seed++){
 const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),
  localStorage:{getItem(){return null},setItem(){},removeItem(){}}});
 script.runInContext(ctx);
 const G=ctx.Game,B=vm.runInContext('Battle',ctx);
 G.yearTurns=true;G.newGame('battle');G.chooseStarter(ctx.STARTER_CAPTAINS[(seed-1)%ctx.STARTER_CAPTAINS.length]);
 const s=G.state,co=G.ownCompanies()[0],party=[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
 const cp={id:s.nextId++,attacker:'crown',defender:'north',slots:1};
 const jobs={
  hunt:G.makeContract({type:'hunt',province:'wheat',issuer:'locals',level:1}),
  raid:G.makeContract({type:'raid',province:'frost',issuer:'crown',target:'north',level:2}),
  siege:G.makeContract({type:'siege',province:'frost',issuer:'crown',target:'north',level:3}),
  defense:G.campaignCard(cp,'frost','defense','north','crown',3)
 };
 for(const n of [30,50]){
  assert.ok(G.postMonsterRaid(n));
  jobs['monster'+n]=s.contracts.find(c=>c.raidSize===n);
 }
 if(trained){
  // Controlled formation fixture. Two or three companies with a captain, aide and three members.
  const rng=mulberry(33441+seed),caps=ctx.STARTER_CAPTAINS;
  const weapons=vm.runInContext('CLASS_WEAPON',ctx);
  s.facilities.barracks=2;s.facilities.dorm=4;
  party.length=0;
  for(let i=0;i<3;i++){
   const team=i?G.createCompany(true):co;
   function add(m,slot){G.enlist(m);G.assign(m.id,team.id,slot);assert.equal(m.companyId,team.id);}
   if(i){
    add(G.makeCaptain(caps[(seed-1+i*2)%caps.length],1,rng));
    for(const cls of ['warrior','cleric','archer'])add(G.makeUnit(cls,1,rng,{gv:60}),'member');
   }
   const hero=Object.keys(s.heroAt)[i];
   const aide=G.makeHero(hero,rng);
   add(aide,'aide');s.heroes[hero].hired=true;
   assert.ok(G.isAide(aide,team));
   const members=G.availableMembers(team);
   assert.equal(members.length,5);
   for(const m of members){
    while(m.level<10&&!G.atCap(m))G.levelUp(m,true,rng);
    for(const base of [weapons[m.cls],['mage','cleric'].includes(m.cls)?'robe':'leather']){
     const gear=G.makeItem(base,2,rng);m.equip[gear.slot]=gear;
    }
   }
   party.push({companyId:team.id,memberIds:members.map(m=>m.id)});
  }
  delete jobs.hunt;delete jobs.raid;
 }
 for(const [job,c] of Object.entries(jobs)){
  const spec=G.muster(c,party.slice(0,G.dispatchSlots(c)));
  for(const control of paired?[true,false]:[false]){
   const input=JSON.parse(JSON.stringify(spec));
   if(control)delete input.hpScale;
   const st=B.begin(input);
   let first=0,casts=0;
   while(!st.over){
    B.step(st);
    if(!first&&st.units.some(u=>!u.alive))first=st.t;
    for(const u of st.units)for(const sk of u.skills){
     if(sk.lastLeft!=null && sk.left>sk.lastLeft)casts++;
     sk.lastLeft=sk.left;
    }
   }
   const rec=B.record(st);
   if(seed===1)assert.equal(B.run(input).hash,rec.hash);
   const k=job+(control?' baseHP':'');
   (out[k]??=[]).push([rec.t,first||rec.t,casts,+!rec.winner,+(rec.end==='time')]);
  }
 }
}
console.log('job N seconds firstDownOrEnd cooldownResets wins timeouts');
for(const [k,rows] of Object.entries(out)){
 const mean=i=>+(rows.reduce((s,r)=>s+r[i],0)/rows.length).toFixed(2);
 console.log(k,rows.length,mean(0),mean(1),mean(2),rows.filter(r=>r[3]).length,rows.filter(r=>r[4]).length);
}
