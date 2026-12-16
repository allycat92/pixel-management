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
 const cp={id:s.nextId++,attacker:'crown',defender:'north',slots:1};
 const recon=G.campaignCard(cp,'frost','attack','crown','north',3);
 const big=G.campaignCard(cp,'frost','defense','north','crown',3);
 const assault=ops=>G.siegeCard(recon.operation.base,'assault',['recon',...ops],['recon',...ops]);
 return {G,s,B,party,small,recon,big,assault};
}
const count=(spec,side)=>spec.groups.filter(g=>g.side===side).reduce((n,g)=>n+g.units.length,0);
for(const key of ['small','big']){
 const game=start(),{G,s,B,party}=game,c=game[key],n=key==='small'?30:50;
 s.contracts.unshift(c);
 assert.equal(G.armySize(c),n);
 party[0].deployment=key==='big'?'reserve':'right';
 assert.ok(G.dispatch(c.id,party));
 const spec=s.missions[0].spec;
 assert.equal(spec.armySize,n);
 assert.equal(spec.groups[0].deployment,party[0].deployment);
 assert.equal(count(spec,0),n);
 assert.equal(count(spec,1),n);
 assert.ok(spec.groups.every(g=>g.units.length>=3&&g.units.length<=5));
 const st=B.begin(spec);
 assert.equal(st.units.length,n*2);
 for(const u of st.units){
  assert.ok(u.x>0&&u.x<320&&u.y>=80&&u.y<=170);
  assert.ok(st.units.every(v=>v===u||Math.hypot(v.x-u.x,v.y-u.y)>4));
 }
 assert.ok(G.save()&&G.load());
 assert.equal(JSON.stringify(G.state.missions[0].spec),JSON.stringify(spec));
 for(let i=0;i<6&&G.state.missions.length;i++)assert.ok(G.dayRun());
 const report=G.state.pendingReports.find(r=>r.battle);
 assert.ok(report?.battle);
 assert.equal(report.members.length,party[0].memberIds.length);
 const result=B.run(JSON.parse(JSON.stringify(report.battle.spec)));
 assert.equal(result.hash,report.battle.hash);
 assert.equal(JSON.stringify(result.frontLog),JSON.stringify(report.battle.frontLog));
 for(const e of result.frontLog) assert.ok(report.notes.includes(e.t+'초 · '+e.text));
 assert.equal(result.units.length,n*2);
 assert.ok(result.units.every(row=>row.every(Number.isFinite)));
 console.log(n,'v',n,result.end,result.t,result.hash);
}
{
 const {G,s,B,party,small,recon,assault}=start(2);
 assert.equal(G.armySize(recon),0);
 assert.equal(G.armySize({...small,type:'warDefense'}),30);
 for(const extra of [{war:false},{type:'envoy'},{boss:true},{kings:true},{final:true},{enemy:'wolf'}])
  assert.equal(G.armySize({...small,...extra}),0);
 const a=G.muster(assault([]),party),b=G.muster(assault(['supplies','reserves']),party);
 assert.equal(count(a,1),50);assert.equal(count(b,0),50);
 assert.ok(count(b,1)<50);
 assert.equal(B.run(b).units.length,count(b,1)+50);
 assert.ok(!G.muster(recon,party).armySize);
}
{
 const {G,B,party,small,big}=start(4);
 for(const card of [small,big]){
  const build=deployment=>G.muster(card,[{...party[0],deployment}]);
  const base=build('center');
  assert.equal(base.frontVersion,1);
  const old={...base};delete old.frontVersion;
  assert.equal(B.begin(old).fronts,undefined);
  const oldHash=B.run(old).hash;
  assert.equal(B.run(JSON.parse(JSON.stringify(old))).hash,oldHash);
  for(const [lane,order] of ['left','center','right'].entries()){
   const spec=build(order);
   const st=B.begin(spec);
   const player=st.groups[0];
   assert.equal(player.lane,lane);
   assert.equal(st.fronts[0][lane].chief,player.captain);
   assert.ok(player.units.every(u=>Math.floor((u.y-80)/30)===lane));
   assert.equal(JSON.stringify(spec.groups.map(g=>g.units)),JSON.stringify(base.groups.map(g=>g.units)));
  }
  const r=build('reserve'), waiting=B.begin(r);
  const reserve=waiting.groups[0];
  assert.ok(reserve.waiting);
  B.step(waiting);
  assert.ok(reserve.units.every(u=>!u.target&&!u.moving&&!u.dealt));
  const threatened=waiting.fronts[0][2];
  threatened.chief.alive=false;
  B.step(waiting);
  assert.equal(reserve.lane,2);
  assert.equal(threatened.chief,reserve.captain);
  assert.equal(reserve.waiting,false);
  assert.equal(threatened.lost,false);
  const sim=B.begin(base),line=sim.fronts[0][1];
  line.chief.alive=false;
  B.step(sim);
  assert.ok(line.lost&&!line.broken);
  for(const g of line.groups) for(const u of g.units.slice(1)) u.alive=false;
  B.step(sim);
  assert.ok(line.broken&&line.groups.every(g=>g.routed));
  assert.ok(sim.fronts[0].some(f=>f!==line&&!f.broken));
  const rr=B.run(r);
  assert.equal(rr.hash,B.run(JSON.parse(JSON.stringify(r))).hash);
  assert.ok(rr.frontLog.some(e=>e.t<=6&&e.text.includes('예비대 투입')));
 }
}
{
 const {G,B,big,party}=start(5);
 party[0].deployment='left';
 for (const deployment of ['right','reserve']) {
  const co=G.createCompany(true);
  const leader=G.makeCaptain('ironwall',2,mulberry(42));
  G.enlist(leader);G.assign(leader.id,co.id);
  const ids=[leader.id];
  for (const cls of ['warrior','archer','mage']){
   const m=G.makeUnit(cls,2,mulberry(37),{gv:60});
   G.enlist(m);G.assign(m.id,co.id);ids.push(m.id);
  }
  party.push({companyId:co.id,memberIds:ids,deployment});
 }
 const spec=G.muster(big,party),st=B.begin(spec);
 assert.equal(count(spec,0),50);
 assert.equal(st.groups[0].lane,0);
 assert.equal(st.groups[1].lane,2);
 assert.ok(st.groups[2].waiting);
 const line=st.fronts[0][0];
 line.chief.alive=false;
 line.chief.g.heir=line.chief.g.units[1];
 B.step(st);
 assert.equal(line.chief,line.groups[0].units[1]);
 assert.ok(!line.lost&&st.groups[2].waiting);
 for(let i=0;i<120&&!st.over;i++) B.step(st);
 assert.ok(!st.groups[2].waiting);
}
{
 const {G,B,small,party,assault}=start(7);
 assert.equal(G.armySite('royal').tier,5);
 assert.equal(G.armySite('wheat').tier,0);
 assert.ok(!G.armySite('frostpass').castle);
 assert.ok(G.armySite('nfort').stars>G.armySite('manaspring').stars);
 const mix=f=>{
  const groups=[];
  G.musterArmies({...small,target:f},groups,50,{lv:16,k:0.83,site:G.armyProfile(small)},52);
  const soldiers=groups.filter(g=>g.side===1).flatMap(g=>g.units);
  return cls=>soldiers.filter(u=>u.cls===cls).length;
 };
 const elves=mix('elves'),north=mix('north');
 assert.ok(elves('archer')>north('archer') && north('cleric')>elves('cleric'));
 const atk={...small,province:'nfort'};
 const def={...atk,type:'warDefense',issuer:'north',target:'crown'};
 for(const [card,n] of [[atk,0],[def,1],[{...def,province:'valen'},2],[{...def,province:'frostpass'},0]]){
  const spec=G.muster(card,party);
  const foes=spec.groups.filter(g=>g.side===1).flatMap(g=>g.units);
  assert.equal(foes.length,30);
  assert.equal(foes.filter(u=>u.unique).length,n);
  assert.equal(G.groundBrief(card).includes('적 공성군'),n>0);
  if(n) assert.equal(foes[0].champ,3);
  if(n===2) assert.ok(foes.some(u=>u.unique && u.named.endsWith(' 용사')));
 }
 assert.equal(G.armyProfile({...assault([]),province:'valen'}).vanguard,0);
 for(const [card,side] of [[atk,1],[def,0]]){
  const spec=G.muster(card,party),ground=spec.ground;
  assert.equal(ground.defender,side);
  assert.match(G.groundBrief(card),/성문/);
  assert.equal(ground.zones.filter(z=>z.fort).length,2);
  const gate=ground.zones.find(z=>z.kind==='gate');
  assert.equal(gate.x+gate.w/2,side?186:134);
  const st=B.begin(spec);
  const pair=[0,1].map(i=>st.units.find(u=>u.side===i));
  for(const u of pair){u.x=gate.x+gate.w/2;u.y=125;}
  B.step(st);
  assert.ok(pair[side].atGate&&!pair[1-side].atGate);
  assert.equal(pair[1-side].groundSpeed,pair[side].groundSpeed*0.55);
  assert.equal(B.run(spec).hash,B.run(JSON.parse(JSON.stringify(spec))).hash);
 }
 const base=assault([]).operation.base;
 assert.ok(!G.siegeWorks({...base,province:'frostpass'}).engineers);
 const fort={...base,province:'nfort'};
 assert.ok(G.siegeWorks(fort).engineers);
 assert.match(G.siegeWorks(G.siegeCard(fort,'recon')).engineers[1],/성벽/);
 const ops=['engineers','heights'];
 const cleared=G.groundPlan(G.siegeCard(fort,'assault',ops,ops));
 assert.ok(!cleared.zones.some(z=>z.kind==='wall'||z.kind==='gate'));
 assert.ok(cleared.zones.find(z=>z.kind==='hill').x<160);
}
console.log('army_test: regional defenses, fronts, reserves, collapse, deployment, saves, campaign operations, return and replay passed');
