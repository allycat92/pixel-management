'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('./bot.js'), script=makeScript(['battle.js']);
function start(seed=1){
 const saves=new Map();
 const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),localStorage:{getItem:k=>saves.get(k)||null,setItem:(k,v)=>saves.set(k,v),removeItem:k=>saves.delete(k)}});
 script.runInContext(ctx);
 const G=ctx.Game;
 G.yearTurns=true;G.newGame('battle');G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
 const s=G.state,B=vm.runInContext('Battle',ctx),co=G.ownCompanies()[0];
 const party=[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
 const small=G.makeContract({province:'frost',issuer:'crown',target:'north',type:'siege',level:3});
 return {G,B,ctx,party,small};
}
{
 const {G,B,ctx,party,small}=start();
 const biomes=vm.runInContext('PROVINCES',ctx);
 const sites=new Map(Object.entries(biomes).map(([p,v])=>[v.terrain,p]));
 for(const region of ['forest','plains','desert','holy','mountain','swamp','coast','frost']){
  const province=sites.get(region),layouts=new Set();
  let left=0;
  for(let id=1;id<=128;id++){
   const card={id,province,type:'hunt',issuer:'locals',bseed:id+317};
   const plan=G.groundPlan(card);
   assert.equal(plan.region,region);
   assert.deepEqual(plan,G.groundPlan(card));
   const zones=plan.zones;
   layouts.add(JSON.stringify(zones.map(z=>[z.kind,z.x,z.y,z.w,z.h])));
   const anchor=zones[0];
   if(anchor.x+anchor.w/2<160)left++;
   for(const z of zones){
    assert.ok(z.x>=0&&z.y>=80&&z.x+z.w<=320&&z.y+z.h<=170);
    assert.ok(!zones.some(q=>q!==z&&q.kind===z.kind&&q.x===320-z.w-z.x&&q.y===z.y&&q.w===z.w&&q.h===z.h));
   }
   if(region==='mountain'){
    const walls=zones.filter(z=>z.kind==='wall').sort((a,b)=>a.y-b.y);
    assert.ok(walls[1].y-walls[0].y-walls[0].h>=30);
   }
   if(region==='frost'){
    const [a,b]=zones;
    assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x);
   }
   if(region==='swamp'||region==='coast'){
    const [mud,poison]=zones;
    assert.ok(poison.x>=mud.x&&poison.x+poison.w<=mud.x+mud.w);
   }
  }
  assert.ok(layouts.size>=110,region+' '+layouts.size);
  assert.ok(left>24&&left<104,region+' '+left);
 }
 const spec=G.muster(small,party),old=JSON.parse(JSON.stringify(spec));
 assert.equal(spec.limit,0);
 assert.equal(vm.runInContext('Stats',ctx).timeRisk(spec),false);
 assert.equal(B.begin(JSON.parse(JSON.stringify(spec))).limit,Infinity);
 delete old.hpScale;old.limit=90;
 assert.equal(B.begin(old).limit,90);
 const a=B.begin(old),b=B.begin(spec);
 assert.equal(a.units.length,b.units.length);
 for(let i=0;i<a.units.length;i++){
  assert.equal(spec.hpScale,8.5);
  assert.equal(b.units[i].maxHp,Math.round(a.units[i].maxHp*spec.hpScale));
  assert.equal(b.units[i].atk,a.units[i].atk);
  assert.equal(b.units[i].def,a.units[i].def);
  assert.equal(b.units[i].skills[0].cd,a.units[i].skills[0].cd);
 }
 assert.deepEqual(spec.ground,G.groundPlan(small));
 assert.equal(B.run(spec).hash,B.run(JSON.parse(JSON.stringify(spec))).hash);
}
console.log('field layout: 1024 maps, clearance, frozen health and replay passed');
