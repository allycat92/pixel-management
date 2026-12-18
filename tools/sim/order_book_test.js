'use strict';
// Run the actual order board handlers against an isolated save and a minimal element tree.
const vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('./bot.js');
const saves=new Map();
const el=(tag,attrs,...children)=>({tag,...attrs,dataset:{},children:children.flat()});
const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(41)}),
  localStorage:{getItem:k=>saves.get(k)||null,setItem:(k,v)=>saves.set(k,v),removeItem:k=>saves.delete(k)},
  UI:{h:{el},toast(){}}});
makeScript(['battle.js','ui-chapters.js']).runInContext(ctx);
const G=ctx.Game,B=ctx.Battle,board=vm.runInContext('GuildChapters.orderBoard',ctx);
G.yearTurns=true;G.newGame('battle');G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
G.state.rep=4000;G.state.gateRank=6;
assert.ok(G.postMonsterRaid('ancient'));
const id=G.ownCompanies()[0].id,slot={value:2};
const maps={deployments:new Map(),directives:new Map(),plans:new Map()};
let buttons;
function refresh(){
  const c=G.state.contracts.find(c=>c.raidSize===50);
  const tree=board(c,[G.company(id)],maps,refresh,slot);
  buttons=tree.children[0].children.filter(x=>x.tag==='button');
}
const plan={priority:'part',rage:'scatter',frenzy:'screen'};
maps.deployments.set(id,'left');maps.directives.set(id,'rotate');maps.plans.set(id,plan);
refresh();buttons[0].onclick();
for(const m of Object.values(maps))m.clear();
assert.ok(G.load());refresh();buttons[1].onclick();
assert.equal(maps.deployments.get(id),'left');
assert.equal(maps.directives.get(id),'rotate');
assert.deepEqual({...maps.plans.get(id)},plan);
const co=G.company(id),c=G.state.contracts.find(x=>x.raidSize===50);
const restore=vm.runInContext('GuildChapters.lastFormation',ctx);
const valid={companyId:id,memberIds:Array.from(G.availableMembers(co),m=>m.id),directive:'rotate',deployment:'left',plan};
const mixed=[null,{companyId:id,memberIds:{}},valid,valid];
const copy=JSON.stringify(mixed);
assert.deepEqual(JSON.parse(JSON.stringify(restore(mixed,c))),[valid]);
assert.equal(JSON.stringify(mixed),copy);
assert.equal(restore({},c).length,0);
assert.equal(restore([{companyId:id}],c).length,0);
const [fallback]=restore([{...valid,directive:'retired',deployment:'obsolete'}],c);
assert.equal(fallback.deployment,undefined);
assert.equal(fallback.directive,undefined);
const spec=G.muster(c,[{companyId:id,memberIds:G.availableMembers(co).map(m=>m.id),
  deployment:maps.deployments.get(id),directive:maps.directives.get(id),plan:maps.plans.get(id)}]);
assert.equal(spec.balance,4);
const battle=B.run(spec);
assert.ok(Number.isFinite(battle.hash));
assert.equal(B.run(JSON.parse(JSON.stringify(spec))).hash,battle.hash);
// A partially damaged page must not block the rest of the book.
assert.equal(G.state.orderBooks[50][0],null);
const pages=G.state.orderBooks[50];
pages[0]=[null,{id,directive:'obsolete',lane:'invalid'}];
pages[1]={};
slot.value=0;refresh();buttons[1].onclick();
assert.equal(maps.directives.get(id),'auto');
assert.equal(maps.deployments.get(id),'center');
assert.deepEqual({...maps.plans.get(id)},{});
slot.value=1;refresh();assert.ok(buttons[1].disabled);
buttons[0].onclick();
assert.ok(G.load());
refresh();assert.ok(!buttons[1].disabled);
slot.value=2;refresh();buttons[1].onclick();
assert.deepEqual({...maps.plans.get(id)},plan);
// Check a real dispatch after the pending report has become a saved report slot.
assert.ok(G.dispatch(c.id,[valid]));
const r=G.state.pendingReports.find(x=>x.battle?.spec?.raidSize || x.quest?.id===c.id);
assert.ok(r?.battle);
G.state.pendingReports=G.state.pendingReports.filter(x=>x!==r);
G.state.reportSlot={stage:'report',item:r};
assert.ok(G.save()&&G.load());
const stored=G.state.reportSlot.item.battle;
const replay=B.run(stored.spec);
assert.equal(replay.hash,stored.hash);
assert.deepEqual(JSON.parse(JSON.stringify(replay.debrief)),JSON.parse(JSON.stringify(stored.debrief)));
const group=stored.spec.groups.find(g=>g.kind==='own');
assert.equal(G.raidOrderText(group,50),'경계 교대 → 격노 산개 → 폭주 후열 보호 · 부위 집중');
assert.equal(G.raidOrderText(group,30),'경계 교대 → 격노 산개 · 부위 집중');
assert.equal(G.raidOrderText({...group,plan:{rage:'scatter'}},50),'경계 교대 → 격노 산개 → 폭주 교대');
assert.equal(G.raidOrderText(null,50),'');
console.log('order book: saved dispatch, replay, tactics and partial page recovery passed');
