'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript(['battle.js']);
function start(seed=71) {
  const store = new Map();
  const ctx = vm.createContext({console, Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),
    localStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)||null,removeItem:k=>store.delete(k)}});
  script.runInContext(ctx);
  const G=ctx.Game;
  G.yearTurns=true;
  G.newGame('battle');
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  const s=G.state, co=G.ownCompanies()[0];
  s.gold=10000;
  const units=[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
  const card=()=>G.makeContract({type:'hunt',level:1,province:'wheat',issuer:'locals'});
  return {G,s,co,units,card};
}
{
  const {G,s,units,card}=start();
  const a=s.rivalry.teams[0];
  assert.ok(G.guildPact(0));
  assert.ok(!G.guildPact(0));
  assert.equal(s.gold,9940);
  const c={...card(),boss:'wheat'};
  assert.ok(G.muster(c,units).groups.some(g=>g.rivalGuild===a.name && g.side===0));
  a.bond=-3;
  const war=G.makeContract({type:'raid',target:'north',issuer:'crown',province:'frost',level:2});
  assert.ok(G.muster(war,units).groups.some(g=>g.rivalGuild===a.name && g.side===1));
  G.resolveGuildEncounter({contract:war,spec:G.muster(war,units)},true,{notes:[]});
  assert.equal(a.losses,1);
  a.power=0;
  G.dayRun();
  assert.equal(a.generation,2);
  const refugee=s.ledger.refugees[0];
  assert.ok(refugee);
  const book=s.ledger.books[0], reader=s.mercs.find(m=>G.canStudyBook(m,book));
  assert.ok(G.studyBook(book.key,reader.id));
  assert.equal(G.tacticsOf(reader).style,book.style);
  assert.ok(!G.studyBook(book.key,reader.id));
  s.facilities.dorm=4;
  assert.ok(G.recruitDisbanded(refugee.id));
  assert.ok(!G.recruitDisbanded(refugee.id));
  assert.ok(s.mercs.includes(refugee));
  s.day=6;
  a.power=8;
  G.rivalTurn();
  const o=s.ledger.transfer;
  assert.ok(o);
  const m=s.mercs.find(x=>x.id===o.id), gold=s.gold;
  m.status='quest';
  assert.equal(G.transferMember(m.id,true),false);
  m.status='idle';
  assert.ok(G.transferMember(m.id,true));
  assert.equal(s.gold,gold+o.fee);
  assert.ok(!s.mercs.includes(m));
  assert.ok(!G.transferMember(m.id,true));
  const recipient=s.rivalry.teams[o.team];
  assert.equal(recipient.successor.name,m.name);
  recipient.born=s.day-58;
  G.rivalTurn();
  assert.equal(recipient.chief,m.name);
}
{
  const {G,s,units,card}=start();
  const m=s.mercs[0], c=card(), a=m.journey;
  a.need=3;
  G.finishStories(c,false,[m],[{name:'테오'}],{notes:[]});
  assert.equal(a.grudge.name,'테오');
  for (let i=0;i<4;i++) G.finishStories(c,true,[m],[],{notes:[]});
  assert.equal(a.progress,3);
  assert.equal(a.grudge,undefined);
  const it=s.shop[0], stat=Object.keys(it.bonus)[0], base=it.bonus[stat];
  s.shop.shift();
  m.equip[it.slot]=it;
  s.birthYears[m.id]=s.day-40;
  G.enlist(G.makeUnit('mage'));
  assert.ok(G.retire(m.id));
  assert.equal(it.bonus[stat],base+1);
  assert.ok(s.inventory.includes(it));
  G.equip(s.mercs[0].id,it.id);
  assert.ok(G.heirloomText(it).includes(m.name));
  for(let i=0;i<3;i++) G.dayRun();
  assert.ok(s.alumni[0].after);
  assert.ok(G.save() && G.load());
  assert.equal(G.state.alumni[0].journey.progress,3);
  assert.equal(G.state.mercs[0].equip[it.slot].legacyRank,1);
}
{
  const {G,s,card}=start();
  s.day=60;
  const c=card(),make=G.makeContract.bind(G);
  G.makeContract=opts=>({...make(opts),reward:1600});
  G.regionalResult(c,false,{notes:[]});
  const search=s.contracts.find(x=>x.follow);
  assert.equal(search.reward,1120); // 1600 * 1.25, then 20% above 900
  s.contracts=[];
  G.regionalResult(search,true,{notes:[]});
  assert.equal(s.contracts.find(x=>x.follow).reward,1120);
  s.contracts=[];
  G.updateLand('wheat',5);
  G.dayRun();
  assert.equal(s.contracts.find(x=>x.follow && x.province==='wheat').reward,1040);
}
{
  const {G,s,card,units}=start();
  const c=card(), atk=()=>G.muster(c,units).groups[0].units[0].st.atk;
  const base=atk();
  assert.ok(G.chooseGuildPath('elite'));
  assert.ok(atk()>base);
  assert.ok(!G.chooseGuildPath('academy'));
  s.day=4;
  s.facilities.training=2;
  const train=()=>G.trainXpOf(s.mercs[0],10), xp=train();
  assert.ok(G.chooseGuildPath('academy'));
  assert.ok(train()>xp);
  assert.equal(s.gold,9900);
  assert.ok(!G.chooseGuildPath('illegal'));
}
{
  const {G,s,card,units}=start();
  s.day=6;
  const c=card();
  G.regionalResult(c,false,{notes:[]});
  assert.equal(G.localDanger('wheat'),2);
  const next=s.contracts.find(x=>x.follow);
  assert.ok(next && next.danger===2 && !G.rivalEligible(next));
  assert.ok(G.dispatch(next.id,units));
  const third=s.contracts.find(x=>x.follow);
  if (s.pendingReports.at(-1).battle.winner===0) {
    assert.equal(third.follow.stage,'nest');
    assert.ok(G.dispatch(third.id,units));
  }
  assert.ok(!s.contracts.some(x=>x.follow));
  G.updateLand('wheat',5);
  G.dayRun();
  assert.ok(s.contracts.some(x=>x.follow && x.province==='wheat'));
  assert.ok(s.ledger.entries.some(e=>e.kind==='영지'));
  const count=s.ledger.entries.length;
  assert.ok(G.save() && G.load());
  assert.equal(G.state.ledger.entries.length,count);
  delete G.state.ledger;
  assert.ok(G.save() && G.load());
  assert.ok(G.state.ledger && G.state.mercs.every(m=>m.journey));
}
{
  const {G,s}=start();
  for(let i=0;i<35;i++) {
    s.pendingReports.length=0;
    assert.ok(G.dayRun());
    assert.equal(new Set(s.mercs.map(m=>m.id)).size,s.mercs.length);
    assert.ok(s.ledger.entries.length<=400);
  }
  for(const t of s.rivalry.teams){
    if(t.origin && t.generation===1){
      assert.ok(t.since>1 && t.since<=s.day && s.day-t.born<58);
      assert.ok(s.rivalry.teams.some(parent=>parent.name===t.origin&&parent.split));
    }else{
      assert.ok(t.generation>=2 && t.line.length>0);
      assert.equal(t.line[0].to,t.since);
    }
  }
  assert.ok(G.save() && G.load());
  assert.equal(G.state.day,36);
}
{
  const {G,s,units,card}=start(85);
  const unit=s.mercs[0];
  const stats=()=>G.muster(card(),units).groups[0].units.map(x=>[x.cls,x.st.atk]);
  const a=stats();
  assert.ok(G.chooseGuildPath('arcane'));
  const b=stats();
  assert.ok(a.some(([cls])=>cls==='cleric'));
  a.forEach(([cls,atk],i)=>assert.equal(b[i][1],cls==='cleric'?+(atk*1.1).toFixed(2):atk));
  s.day=4;
  const cap=G.leader(G.ownCompanies()[0]), pay=G.wage(cap);
  assert.ok(G.chooseGuildPath('corps'));
  assert.equal(G.wage(unit),Math.max(1,Math.round(G.baseWage(unit)*0.85/7)));
  assert.equal(G.wage(cap),pay);
  G.updateLand('wheat',3);
  s.day=6;
  G.guildYearEnd(s.ledger.world);
  assert.equal(G.localDanger('wheat'),4);
  assert.ok(s.ledger.entries.some(x=>x.text.includes('황폐화')));
  const item=s.shop[0], key=Object.keys(item.bonus)[0], base=item.bonus[key];
  for(let id=200;id<206;id++) G.markHeirlooms({id,name:'대원'+id,equip:{[item.slot]:item}},'전사');
  assert.equal(item.legacyRank,3);
  assert.equal(item.bonus[key],base+3);
}
console.log('guild_years_test: rivals, transfers, goals, heirlooms, paths, chains, ecology and 35 annual settlements passed');

if (process.argv.includes('--long')) {
  let totals={years:0,fights:0,over:0,generations:0,booksAtExpiry:0,chains:0,lands:0,peakhistory:0,maxSize:0,proposals:0};
  for(let seed=1;seed<=12;seed++){
   const {G}=start(seed+74);
   G.chooseGuildPath(['elite','academy','arcane','corps'][seed%4]);
   for(let y=0;y<30;y++){
    const s=G.state;
    if(s.over){totals.over++;break}
    s.pendingReports.length=0;
    const co=G.ownCompanies()[0];
    if(s.ledger.transfer) totals.proposals++;
    if(s.ledger.books.some(b=>b.until===s.day))totals.booksAtExpiry++;
    if(seed%2===0&&G.leader(co)?.status==='idle'){
     const free=G.availableMembers(co);
     const targets=s.contracts.filter(c=>G.instantContract(c)&& !c.operation && c.size<=free.length).sort((a,b)=>Number(!!b.follow)-Number(!!a.follow)||a.level-b.level);
     for(const c of targets.slice(0,2)){
      const u=[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
      if(!G.dispatch(c.id,u))continue;
      totals.fights++;if(c.follow)totals.chains++;
     }
    }
    assert.ok(G.dayRun());totals.years++;
    for(const t of s.rivalry.teams)assert.ok(t.power>=0&&t.power<=10 && t.bond>=-5 && t.bond<=5);
    assert.ok(Object.values(s.ledger.lands).every(x=>x.danger>=0&&x.danger<=5));
    assert.equal(new Set(s.contracts.map(x=>x.id)).size,s.contracts.length);
    assert.ok(!s.ledger.transfer||s.ledger.transfer.year===s.day);
    assert.ok(Number.isFinite(s.gold));
    if(y%5===4){
     const ledger=JSON.stringify(s.ledger);
     assert.ok(G.save()&&G.load());
     assert.equal(ledger,JSON.stringify(G.state.ledger));
    }
   }
   const s=G.state;
   totals.lands+=Object.keys(s.ledger.lands).length;
   totals.generations+=s.rivalry.teams.reduce((a,t)=>a+t.generation-1,0);
   totals.peakhistory=Math.max(totals.peakhistory,s.ledger.entries.length);
   totals.maxSize=Math.max(totals.maxSize,G.exportSaveJson().length);
  }
  assert.equal(totals.years,360);
  console.log(totals);
}
