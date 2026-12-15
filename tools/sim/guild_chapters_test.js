'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {makeScript,mulberry}=require('./bot.js');
const script=makeScript(['battle.js']);
function start(seed=71) {
  const store=new Map();
  const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),
    localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
  script.runInContext(ctx);
  const G=ctx.Game;
  G.yearTurns=true;
  G.newGame('battle');
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  const s=G.state, co=G.ownCompanies()[0];
  s.gold=10000;
  const party=[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
  return {G,s,l:s.ledger,ctx,party};
}
const report=()=>({gold:100,notes:[]});
{
  const {G,s,l}=start();
  const i=s.rivalry.teams.findIndex(t=>!['drill','escort'].includes(t.plan.task));
  const t=s.rivalry.teams[i],base=G.rivalOdds(t);
  assert.ok(G.partnerTrip(i,s.day));
  assert.ok(G.rivalOdds(t)>base);
  assert.ok(!G.partnerTrip(i,s.day));
  assert.ok(G.save() && G.load());
  G.dayRun();
  const next=G.state.rivalry.teams[i];
  assert.equal(next.plan.year,2);
  assert.ok(next.records.length>=2);
  assert.ok(G.state.ledger.entries.some(e=>e.text.includes('신뢰 +1')));
  assert.equal(l.partnerYear,1);
}
for(const cls of ['warrior','rogue','archer','mage','cleric']) for(const route of [2,3]) {
  const {G,s}=start();
  const m=G.makeUnit(cls); G.enlist(m); m.companyId=s.mercs[0].companyId;
  assert.ok(G.chooseTale(m.id,route) && !G.chooseTale(m.id,route));
  const key=G.taleOf(m)[route][2];
  const c={type:key==='scout'?'explore':'hunt',cat:'monster'};
  const people=[m,s.mercs[0]];
  G.chapterHomecoming(c,false,people,[],report());
  assert.equal(m.journey.count,0);
  for(let n=0;n<4;n++) G.chapterHomecoming(c,true,people,[],report());
  assert.equal(G.taleSkill(m),key);
  assert.equal(m.journey.count,3);
  assert.ok(m.journey.companion);
  const target=route===2?m:s.mercs[0];
  assert.ok(G.passTale(m.id,target.id));
  assert.ok(!G.passTale(m.id,m.id));
  assert.ok(m.journey.afterword);
}
for(const path of ['elite','arcane','corps','academy']) for(const i of [0,1]) {
  const {G,s,l}=start();
  assert.ok(G.chooseGuildPath(path));
  assert.ok(!G.studyCourse(path,i));
  G.earnCourse(6);
  assert.ok(G.studyCourse(path,i));
  assert.equal(s.gold,9880);
  assert.ok(!G.studyCourse(path,1-i));
  s.day+=3;
  assert.ok(G.chooseGuildPath(path==='corps'?'academy':'corps'));
  assert.ok(!G.course(path,i));
  s.day+=3;
  assert.ok(G.chooseGuildPath(path));
  assert.ok(G.course(path,i));
  assert.equal(l.courses[path].track,i);
}
{
  const {G,s,ctx,l}=start();
  s.day=6;
  const provinces=vm.runInContext('PROVINCES',ctx);
  const all=Object.keys(G.habitats);
  for(const region of all) {
    const p=Object.keys(provinces).find(k=>provinces[k].terrain===region);
    assert.equal(G.arcText({p})[0],G.habitats[region][0]);
  }
  for(const path of [['pursue','seal'],['rescue','raid'],['pursue','recover'],['rescue','recover']]) {
    const a=G.offerArc('wheat',2,'test');
    for(const key of path) {
      assert.ok(G.startArc(a.id,key));
      assert.ok(!G.startArc(a.id,key));
      const c=s.contracts.find(x=>x.id===a.card);
      assert.ok(G.instantContract(c));
      s.contracts.splice(s.contracts.indexOf(c),1);
      const won=key!=='recover' && !(path[1]==='recover' && key==='pursue');
      G.regionalResult(c,won,report());
      if (key==='rescue' && path[1]==='recover') {
        assert.ok(G.startArc(a.id,'raid'));
        G.regionalResult(s.contracts.shift(),false,report());
      }
    }
    assert.ok(!l.arcs.includes(a));
  }
  assert.ok(l.lands.wheat.safe>=s.day);
  assert.equal(l.cleared,2);
  assert.equal(l.lands.wheat.boon,s.day+4);
  const previous=s.gold;
  G.regionalYield('wheat',{danger:0,boon:s.day});
  assert.equal(s.gold,previous+18);
  G.regionalYield('wheat',{danger:3,boon:s.day});
  assert.equal(s.gold,previous+18);
}
for(const key of ['hunt','trail','shelter']) {
  const {G,s}=start();
  const m=s.mercs[0],it=G.makeItem('ring',5);
  s.inventory.push(it);
  assert.ok(!G.engrave(it.id,key));
  assert.ok(G.refine(it.id));
  const stat=Object.keys(it.bonus)[0],initial=it.base0[stat];
  G.markHeirlooms({name:'선임',id:555,equip:{trinket:it}},'전사');
  assert.equal(it.base0[stat],initial+1);
  assert.ok(G.engrave(it.id,key));
  assert.ok(!G.engrave(it.id,'trail'));
  G.equip(m.id,it.id);
  for(let i=0;i<9;i++) G.recordCrests({cat:'monster',type:'explore'},[m],[]);
  assert.equal(it.crest.rank,3);
  assert.equal(G.crestPower(m,key),3*G.crests[key][3]);
  G.unequip(m.id,it.slot);
  assert.equal(G.crestPower(m,key),0);
}
{
  const {G,s,l}=start();
  s.day=6;
  G.updateLand('wheat',3);
  assert.ok(G.planWorks('wheat','watch'));
  assert.ok(!G.planWorks('wheat','clinic'));
  s.day++; G.landYear();
  assert.equal(G.localDanger('wheat'),2);
  assert.equal(l.lands.wheat.safe,9);
  s.day=10; G.landYear();
  assert.ok(G.planWorks('wheat','clinic'));
  s.day+=2; G.landYear();
  assert.equal(G.localDanger('wheat'),0);
  s.day+=4; G.landYear();
  assert.ok(G.planWorks('wheat','haven'));
  const g=s.gold; s.day+=3; G.landYear();
  assert.equal(s.gold,g+35);
  G.updateLand('wheat',4);
  s.day++; G.landYear();
  assert.equal(s.gold,g+35);
}
{
  const {G,s,l}=start();
  const id=l.entries[0].id;
  assert.ok(G.starEvent(id));
  for(let i=0;i<420;i++) G.rememberGuild('길드','test '+i);
  assert.equal(l.entries.length,400);
  assert.equal(l.starred[0].id,id);
  s.alumni=[{end:'전사',day:1,name:'테오',cls:'warrior',quests:4,job:'전사'}];
  assert.ok(G.honorMember(0) && !G.honorMember(0));
  assert.ok(G.save() && G.load());
  assert.ok(G.starEvent(id));
  assert.equal(G.state.ledger.starred.length,0);
  const old=G.state.ledger;
  for(const k of ['arcs','serial','volumes','courses','roll','starred']) delete old[k];
  for(const t of G.state.rivalry.teams) delete t.roster;
  old.entries.forEach(e=>delete e.id);
  assert.ok(G.save() && G.load());
  assert.ok(G.state.rivalry.teams.every(t=>t.roster.length===3));
  assert.equal(new Set(G.state.ledger.entries.map(e=>e.id)).size,400);
  G.dayRun();
  assert.equal(G.state.ledger.volumes.length,1);
}
console.log('guild_chapters: expeditions, 10 story paths, 8 courses, cases, crests, works, archive and migration passed');
