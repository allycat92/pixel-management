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
 return {G,s,B,ctx,party,small,recon,big,assault};
}
// A linked counter requires contact in the center and a responding wing.
{
 const {G,B,party,s}=start(41);
 s.rep=4000;s.gateRank=6;
 assert.ok(G.postMonsterRaid('ancient'));
 const card={...s.contracts[0],enemy:'황금갑충 케프라'};
 const data=G.muster(card,[{...party[0],deployment:'center',directive:'rotate'}]);
 const center=data.groups.find(g=>g.kind==='own');
 const boss=data.groups.find(g=>g.side).units[0];
 assert.equal(boss.raidRoles,2);
 for(const deployment of ['left','right']){
  const wing=JSON.parse(JSON.stringify(center));
  wing.companyId+=data.groups.length;
  wing.deployment=deployment;
  for(const u of wing.units)u.tactics.directive='screen';
  wing.plan={rage:'scatter',frenzy:'screen'};
  data.groups.push(wing);
 }
 function hit(mode){
  const spec=JSON.parse(JSON.stringify(data));
  if(mode.startsWith('storm')){
   const storm=G.muster({...card,enemy:'폭풍조 아르켄'},party);
   const b=spec.groups.find(g=>g.side).units[0]=storm.groups.find(g=>g.side).units[0];
   assert.equal(b.lightningRelay,true);
   if(mode==='stormOld')delete b.lightningRelay;
   b.sk[1].shot=null;
   for(const g of spec.groups)if(g.kind==='own'&&g.deployment!=='center')
    for(const u of g.units)u.tactics.directive='scatter';
  }
  if(mode==='old')spec.groups.find(g=>g.side).units[0].raidRoles=1;
  const st=B.begin({...spec,ground:null}),b=st.raidBoss;
  b.x=235;b.y=125;
  for(const u of st.units){
   u.skills.forEach(k=>k.left=10);
   if(u.side)continue;
   u.hp=u.maxHp=100000;
   u.x=216;u.y=125;
   if(u.g.kind!=='own'){u.stunUntil=5;continue;}
   Object.assign(u.tactics,{chance:100,accept:100});
   if(mode==='far'&&u.g.lane===1)u.x=40;
   if(mode==='one'&&u.g.lane===0)u.stunUntil=5;
   if(mode==='wrong'&&u.g.lane!==1)u.tactics.directive='scatter';
  }
  b.skills[1].left=0;
  B.step(st);
  return st;
 }
 const storm=hit('storm'),oldStorm=hit('stormOld');
 const stunned=st=>st.units.filter(u=>u.g.kind==='own'&&u.stunUntil>st.t).length;
 assert.equal(storm.raidCover,5);
 assert.equal(stunned(storm),0);
 assert.ok(stunned(oldStorm)>0);
 assert.ok(storm.raidBoss.taken>oldStorm.raidBoss.taken);
 const both=hit('both'),one=hit('one');
 assert.equal(both.raidCover,5);
 assert.equal(both.counters,1);
 assert.ok(both.returned>0);
 assert.equal(one.raidCover,4);
 assert.equal(both.fx.filter(f=>f.text==='연계 반격').length,1);
 assert.ok(both.raidBoss.taken>one.raidBoss.taken && one.raidBoss.taken>0);
 for(const mode of ['old','wrong','far']){
  const st=hit(mode);
  assert.ok(!st.raidCover && !st.raidBoss.taken,mode);
 }
}
// Ground spells lock a point across walls. They never track the initial victim.
{
 const {B,ctx}=start(82);
 const spells=vm.runInContext('[MASTER_CLASSES.archmage.b,MEMBER_ACTIVE.archmage,CAPTAIN_CLASSES.archmagus.acts[1]]',ctx);
 for(const sk of spells){
  const unit={cls:'warrior',st:{hp:1000,atk:25,def:10}};
  const spec={seed:73,ground:{version:1,zones:[{kind:'wall',x:154,y:80,w:6,h:90}]},groups:[
   {side:0,name:'caster',units:[{...unit,cls:'mage',sk:[sk]}]},
   {side:1,name:'targets',units:[unit,unit]}
  ]};
  const st=B.begin(spec),[caster,first,other]=st.units;
  for(const u of st.units){u.y=125;u.x=u.side?180:115;u.stunUntil=u.side?10:0;}
  other.x=230;
  caster.skills[0].left=0;
  B.step(st);
  const mark=st.fx.find(f=>f.kind==='fall');
  assert.ok(mark,sk.name);
  assert.equal(st.shots.length,0);
  first.x=250;
  other.x=mark.x;
  other.y=mark.y;
  for(let i=1;i<Math.round(sk.fall/.05);i++)B.step(st);
  assert.equal(other.hp,other.maxHp);
  B.step(st);
  assert.equal(first.hp,first.maxHp);
  assert.ok(other.hp<other.maxHp);
  assert.ok(st.fx.some(f=>f.kind==='boom' && f.x===mark.x && f.y+8===mark.y && f.r===sk.aoe));
  assert.equal(B.run(spec).hash,B.run(JSON.parse(JSON.stringify(spec))).hash);
 }
}
// Deterministic faction officers and their serialized specializations.
{
 const {G,B,party,small}=start(150);
 const names=new Set(), skills=new Set();
 const spec=G.muster(small,party);
 for(const f of ['crown','north','cities','church','elves','clans','jarls','marsh','corsairs','khan','cult_ember','cult_blackoath']){
  const roster=G.generals(f);
  assert.equal(roster.length,8);
  for(const g of roster){
   const pool=roster.filter(x=>x.kind===g.kind);
   const roll=(pool.indexOf(g)+.5)/pool.length;
   const officer=G.champUnit(f,g.kind,18,1,()=>roll,false);
   assert.equal(officer.general,g.id);
   assert.equal(officer.generalTitle,g.title);
   assert.equal(officer.generalKit,g.key);
   assert.equal(officer.named,g.name);
   assert.equal(officer.sk[1].name,g.acts[1].name);
   assert.ok(officer.sk[1].cd>0 && officer.sk[2].cd>0);
   names.add(officer.named);skills.add(officer.sk[1].name);
   spec.groups.find(group=>group.side===1).units[0]=officer;
   const saved=JSON.parse(JSON.stringify(spec));
   const replay=B.begin(saved);
   assert.equal(replay.units.find(u=>u.general===g.id).skills[1].name,g.acts[1].name);
   if(g.index===0 || g.index===7)assert.equal(B.run(spec).hash,B.run(saved).hash);
  }
 }
 assert.equal(names.size,96);
 assert.equal(skills.size,96);
}
const count=(spec,side)=>spec.groups.filter(g=>g.side===side).reduce((n,g)=>n+g.units.length,0);
// The fort rating guides recruitment without scaling the garrison or side missions.
{
 const {G,s,party}=start(51);
 const capitals=['skad','valen','silverwood','royal','blackwater','sanctum','redsand','port','khanate','redsail'];
 for(const p of ['nfort','inquisition','burning','rockfort','verna','frost',...capitals]){
  const capital=capitals.includes(p);
  const cp={id:s.nextId++,attacker:'crown',defender:'north',slots:3,champ:true,lead:true};
  const level=G.campaignLevel(p,cp);
  const recon=G.campaignCard(cp,p,'attack','crown','north',level);
  const base=recon.operation.base;
  const fort=['nfort','inquisition','burning','rockfort'].includes(p);
  assert.equal(recon.level,level-2);
  assert.equal(G.siegeCard(base,'supplies').level,level-1);
  assert.equal(G.campaignCard(cp,p,'defend','north','crown',level).level,level);
  assert.equal(G.fortAssaultRating(base),fort?10:null);
  const rec=G.siegeRecommendation(base);
  if(fort||capital){
   assert.equal(rec.kind,fort?'요새':'수도');
   assert.equal(rec.rating,10);
   assert.equal(rec.slots,3);
   assert.ok(rec.three>=20 && rec.three<=58);
   assert.ok(rec.two===null || (rec.two>=rec.three && rec.two<=58));
   assert.equal(G.siegeRecommendation({...base,campaign:{...base.campaign,side:'defend'}}),null);
   assert.equal(G.siegeRecommendation({...base,campaign:{...base.campaign,slots:1,lead:false}}).slots,1);
  }else assert.equal(rec,null);
  const done=['recon','supplies','reserves'];
  const assault=G.siegeCard(base,'assault',done,done);
  assert.equal(assault.level,fort?10:level);
  assert.equal(base.level,level);
  if(!fort) continue;
  assert.equal(G.warElitePlan(assault).rate,50);
  const previous={...assault,level};
  assert.equal(JSON.stringify(G.muster(assault,party)),JSON.stringify(G.muster(previous,party)));
  if(p==='nfort'){
   s.contracts.unshift(previous);
   assert.ok(G.save() && G.load());
   assert.equal(G.state.contracts.find(c=>c.id===previous.id).level,10);
  }
 }
}
// Faction troops are chosen only among rank-and-file soldiers of the matching class.
{
 const {G,B,party,small,big}=start(214);
 const ctx=vm.createContext({console});script.runInContext(ctx);
 const jobs=vm.runInContext('ELITE_JOBS',ctx);
 for(const f of G.aliveFactions()){
  const {cls,adv,master}=jobs[f];
  const other=f==='north'?'crown':'north';
  for(const [level,count] of [[1,0],[4,2],[6,4],[7,7],[9,10],[10,13]]){
   const card={...small,type:'raid',issuer:other,target:f,level};
   const soldier=()=>({cls,look:{cls},st:{hp:100,atk:10,def:5}});
   const groups=Array.from({length:5},()=>({side:1,kind:'foe',units:Array.from({length:5},soldier)}));
   const fixed=[{engine:'ram'},{named:'npc'},{unique:true},{mon:'npc'},{rank:'leader'},{cls:cls==='mage'?'archer':'mage'}];
   groups.push({side:1,kind:'foe',units:[soldier(),...fixed.map(x=>({...soldier(),...x}))]});
   G.musterWarElites(card,groups,9);
   const elite=groups.flatMap(g=>g.units).filter(u=>u.warElite);
   assert.equal(elite.length,count);
   assert.ok(groups.every(g=>!g.units[0].warElite));
   assert.ok(groups.at(-1).units.every(u=>!u.warElite));
   for(const u of elite){
    assert.equal(u.warElite,f);
    assert.equal(u.job,u.look.master?master:adv);
    assert.equal(u.sk.length,2);
    assert.equal(u.p.length,u.look.master?2:1);
   }
  }
 }
 for(const c of [small,big]){
  const spec=G.muster(c,party);
  assert.equal(JSON.stringify(spec),JSON.stringify(G.muster(c,party)));
  assert.equal(B.run(spec).hash,B.run(JSON.parse(JSON.stringify(spec))).hash);
  for(const side of [0,1]){
   const f=side?c.target:c.issuer;
   const elite=spec.groups.filter(g=>g.side===side).flatMap(g=>g.units).filter(u=>u.warElite);
   assert.ok(elite.length && elite.every(u=>u.warElite===f&&u.cls===jobs[f].cls));
  }
  assert.ok(spec.groups.filter(g=>g.kind==='own').every(g=>g.units.every(u=>!u.warElite)));
 }
 for(const extra of [{war:false},{raidSize:50},{enemy:'npc'},{target:'locals'},{kings:true}]){
  assert.equal(G.warElitePlan({...small,...extra}),null);
 }
}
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
 assert.equal(JSON.stringify(result.debrief),JSON.stringify(report.battle.debrief));
 assert.equal(result.debrief.teams.reduce((sum,g)=>sum+g.total,0),n);
 assert.ok(result.debrief.teams.some(g=>g.taken>0&&g.dealt>0));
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
{
 const {G,B,party,small,assault}=start(12);
 const castle={...small,province:'nfort'};
 const engines=spec=>spec.groups.flatMap(g=>g.units).filter(u=>u.engine);
 assert.equal(engines(G.muster(small,party)).length,0);
 for(const side of [0,1]){
  const card=side?{...castle,type:'warDefense',issuer:'north',target:'crown'}:castle;
  const spec=G.muster(card,party),saved=JSON.stringify(spec);
  const list=engines(spec);
  assert.equal(list.length,2);
  assert.ok(list.every(u=>u.scale===2 && spec.groups.some(g=>g.side===side &&
   g.kind===(side?'foe':'support') && g.units.indexOf(u)>0)));
  const st=B.begin(spec);
  // 정지한 수비대가 고지에 있을 때 양쪽에서 같은 방식으로 포격하고 성벽을 돌파한다.
  const ram=st.units.find(u=>u.engine==='ram');
  const cat=st.units.find(u=>u.engine==='catapult');
  const gate=st.ground.zones.find(z=>z.kind==='gate');
  if(side===0){
   assert.equal(spec.ramEscort,1);
   assert.equal(st.escort.ram,ram);
   assert.ok(st.escort.guards.length>0 && st.escort.guards.length<=2);
   for(const u of st.units.filter(u=>u.escortOffset!=null))
    assert.ok(u.g.kind==='support' && !u.captain && !u.engine && (u.healer||u.cls==='warrior'));
   const legacy=JSON.parse(saved);
   delete legacy.ramEscort;
   assert.ok(!B.begin(legacy).escort);
   const lost=B.begin(spec);
   lost.escort.ram.alive=false;
   B.step(lost);
   assert.ok(!lost.escort);
   const routed=B.begin(spec);
   routed.escort.ram.g.routed=true;
   B.step(routed);
   assert.ok(!routed.escort);
  } else {
   assert.ok(!spec.ramEscort && !st.escort);
  }
  ram.x=gate.x+gate.w/2;ram.y=125;
  for(const u of st.units) if(!u.engine) u.stunUntil=10;
  for(let i=0;i<16;i++) B.step(st);
  assert.ok(st.ground.walls.length);
  assert.ok(!st.advance);
  const shock=e=>e.c==='breach'||e.c==='wallLost';
  assert.equal(st.mor.log.filter(shock).length,0);
  assert.match(G.groundBrief(card),/공격군 \+18, 수비군 −24/);
  // At 1.2 s the reinforced attacking ram has already struck twice.
  for(let i=0;i<8;i++) B.step(st);
  assert.equal(st.ground.walls.length===0,!!ram.assaultRam);
  assert.ok(st.volley?.from===cat);
  assert.ok(st.frontLog.some(e=>e.text.includes('고지 포격')));
  for(let i=0;i<20;i++) B.step(st);
  assert.ok(cat.dealt>0 && st.volley.hit);
  assert.ok(!st.escort);
  assert.ok(!st.ground.zones.some(z=>z.fort||z.kind==='gate'));
  assert.equal(st.ground.walls.length,0);
  const changes=st.mor.log.filter(shock);
  assert.equal(changes.length,2);
  assert.ok(changes.some(e=>e.s===side && e.c==='breach' && e.d>0));
  assert.ok(changes.some(e=>e.s!==side && e.c==='wallLost' && e.d<0));
  const events=st.frontLog.filter(e=>e.text.includes('성벽 돌파'));
  assert.equal(events.length,1);
  assert.ok(changes.every(e=>e.t===events[0].t));
  assert.ok(events[0].text.includes('사기'));
  if(side===0){
   assert.equal(spec.breachAdvance,1);
   assert.ok(events[0].text.includes('돌파구로 진입'));
   assert.equal(st.advance.x,gate.x+gate.w/2);
   const wave=st.units.filter(u=>u.entryY!=null);
   assert.ok(wave.length && wave.every(u=>!u.side && !u.engine && !u.healer &&
    u.entryY>gate.y && u.entryY<gate.y+gate.h));
   assert.equal(new Set(wave.map(u=>u.entryY)).size,3);
   for(let i=0;i<80&&!st.over;i++) B.step(st);
   assert.ok(!st.advance);
   const hold=JSON.parse(saved);
   const own=hold.groups.find(g=>g.kind==='own');
   own.units[0].tactics.directive='protect';
   const guard=B.begin(hold);
   const r=guard.units.find(u=>u.engine==='ram');
   r.x=gate.x+gate.w/2;r.y=125;
   for(const u of guard.units) if(!u.engine) u.stunUntil=10;
   for(let i=0;i<44;i++) B.step(guard);
   assert.ok(guard.advance && guard.units.every(u=>u.g.kind!=='own'||u.entryY==null));
  } else assert.ok(!st.advance && !spec.breachAdvance);
  // 이전 기록의 성벽은 그대로 무너지지만 사기에는 영향을 주지 않는다.
  const old=JSON.parse(saved);
  delete old.ground.breachMorale;
  delete old.breachAdvance;
  const prev=B.begin(old);
  const oldRam=prev.units.find(u=>u.engine==='ram');
  oldRam.x=gate.x+gate.w/2; oldRam.y=125;
  for(const u of prev.units) if(!u.engine) u.stunUntil=10;
  for(let i=0;i<44;i++) B.step(prev);
  assert.equal(prev.ground.walls.length,0);
  assert.ok(!prev.advance);
  assert.equal(prev.mor.log.filter(shock).length,0);
  assert.equal(JSON.stringify(spec),saved);
  assert.equal(B.run(spec).hash,B.run(JSON.parse(saved)).hash);
 }
 const cleared=G.muster({...assault(['engineers']),province:'nfort'},party);
 assert.ok(!cleared.ramEscort && !cleared.ground.breachMorale && !cleared.breachAdvance);
 assert.equal(engines(cleared).length,1);
 assert.equal(engines(cleared)[0].engine,'catapult');
 assert.equal(count(cleared,0),50);
}
for(const size of [30,50]){
 const {G,B,s,party}=start(18+size);
 const slots=size===30?2:3;
 assert.ok(!G.monsterRaidPlan(40));
 const old=G.makeContract({type:'hunt',province:'wheat',issuer:'locals',enemy:'고블린',title:'고블린 토벌'});
 s.contracts.push(old);
 const plan=G.monsterRaidPlan(size);
 assert.ok(G.postMonsterRaid(size));
 assert.ok(!G.postMonsterRaid(size));
 assert.ok(G.save() && G.load());
 const state=G.state, c=state.contracts.find(q=>q.raidSize===size);
 assert.equal(state.contracts.find(q=>q.id===old.id).title,'고블린 소탕');
 assert.equal(G.armySize(old),0);
 assert.equal(c.enemy,plan.enemy);
 assert.equal(G.dispatchSlots(c),slots);
 assert.equal(G.contractDays(c,party),0);
 const spec=G.muster(c,party);
 assert.equal(count(spec,0),size);
 assert.equal(count(spec,1),1);
 assert.ok(!spec.site && !spec.ramEscort && spec.ground.boss);
 const st=B.begin(spec),boss=st.raidBoss;
 assert.ok(boss.boss && boss.side===1 && boss.mon===c.enemy);
 const cd=boss.skills[1].cd;
 boss.hp=boss.maxHp*0.55;
 B.step(st);
 assert.equal(boss.raidPhase,1);
 assert.ok(boss.skills[1].cd<cd);
 boss.hp=boss.maxHp*0.2;
 B.step(st);
 assert.equal(boss.raidPhase,size===50?2:1);
 const day=state.day;
 assert.ok(G.dispatch(c.id,party));
 assert.equal(state.day,day);
 assert.equal(state.missions.length,0);
 assert.ok(!G.postMonsterRaid(size));
 assert.ok(G.save()&&G.load());
 assert.ok(G.monsterRaidPlan(size).done && !G.monsterRaidPlan(80-size).done);
 const result=G.state.pendingReports.find(r=>r.battle).battle;
 const replay=B.run(result.spec);
 assert.equal(replay.hash,result.hash);
 assert.equal(replay.units.length,size+1);
 G.state.day++;
 assert.ok(G.postMonsterRaid(size));
}
for(const key of ['ancient','calamity']){
 const {G,s,party}=start(92);
 s.rep=4000;s.gateRank=6;
 const keys=[30,50,'ancient','calamity'];
 for(const k of keys)assert.ok(G.postMonsterRaid(k));
 assert.ok(G.save()&&G.load());
 const c=G.monsterRaidPlan(key).active;
 assert.equal(c.raidTier,key);
 assert.equal(c.level,key==='ancient'?13:14);
 assert.equal(G.contractDays(c,party),0);
 assert.ok(G.dispatch(c.id,party));
 assert.ok(G.save()&&G.load());
 for(const k of keys)assert.equal(G.monsterRaidPlan(k).done,k===key);
 assert.ok(!G.postMonsterRaid(key));
 G.state.day++;
 assert.ok(G.postMonsterRaid(key));
}
{
 const {G,B,party,s}=start(41);
 s.rep=4000;s.gateRank=6;
 const names=new Set(),seen=new Set();
 for(const key of [30,50,'ancient','calamity']) for(let year=1;year<=(typeof key==='number'?8:4);year++){
  s.day=year;
  const plan=G.monsterRaidPlan(key),size=plan.size;
  const enemy=plan.enemy,pattern=G.raidPatterns[enemy];
  assert.equal(pattern.size,size);
  const advice=G.raidRecommendation(enemy,size);
  assert.equal(advice[0].count,plan.slots);
  assert.equal(G.raidRecommendation(enemy,80-size),null);
  assert.ok(advice.every(({count,level},i)=>count===plan.slots-i && Number.isInteger(level)
   && level>=8 && level<=58 && (!i || level>=advice[i-1].level)),enemy);
  assert.ok(!seen.has(enemy),enemy);
  seen.add(enemy);
  assert.ok(G.postMonsterRaid(key));
  const card=s.contracts.shift();
  assert.equal(card.enemy,enemy);
  assert.equal(card.province,plan.province);
  const spec=G.muster(card,party);
  assert.equal(count(spec,0),size);
  assert.equal(count(spec,1),1);
  assert.ok(pattern.lands.includes(spec.ground.region));
  const state=B.begin({...spec,ground:null}),boss=state.raidBoss;
  const sk=boss.skills[1];
  assert.equal(!!boss.lightningRelay,enemy==='폭풍조 아르켄');
  assert.equal(boss.strainBonus,enemy==='황금갑충 케프라'?0.22:undefined);
  assert.equal(boss.raidRoles,pattern.tier && enemy!=='심연아귀 루멘'?2:1);
  names.add(sk.name);
  if(pattern.tier){
   const phases=G.raidPhases[enemy];
   assert.equal(phases.length,2);
   // Counter rules travel with the replay, including both phase changes.
   for(const skill of [sk,...boss.raidPhases]){
    const rules=['evade','block','siphon','sunder','relief'].filter(k=>skill[k]);
    assert.equal(rules.length,skill.name==='멸광의 불길'?0:1,skill.name);
    if(skill.relief)assert.ok(boss.skills[0].pressure);
    if(skill.block || skill.siphon)assert.ok(skill.snipe);
    if(skill.siphon)assert.ok(skill.drain);
    if(skill.evade)assert.ok(skill.aoe>0);
   }
   const original=JSON.stringify(spec);
   const trial=B.begin({...spec,ground:null}),b=trial.raidBoss;
   const allies=trial.units.filter(u=>!u.side);
   for(const [i,u] of allies.entries()){
    u.x=190+i%5*5; u.y=118+i%7; u.stunUntil=10; u.maxHp*=20; u.hp=u.maxHp;
   }
   b.x=235;b.y=125;b.skills[0].left=10;
   const first=b.skills[1];
   for(const [i,hp] of [0.6,0.25].entries()){
    const prev=b.skills[1],next=phases[i].skill;
    names.add(next.name);
    b.hp=b.maxHp*hp;prev.left=0;
    B.step(trial);
    const active=b.skills[1];
    assert.equal(b.raidPhase,i+1);
    assert.notEqual(active,prev);
    assert.notEqual(active.aim,prev.aim);
    assert.equal(active.name,next.name);
    assert.equal(active.cd,first.cd*0.75**(i+1));
    assert.equal(active.aoe,next.aoe);
    assert.equal(active.range,next.range);
    assert.equal(active.snipe,next.snipe);
    assert.ok(trial.frontLog.some(e=>e.text.includes(next.name)));
    const cast=trial.fx.find(f=>f.kind==='skill'&&f.boss&&f.special&&f.aoe===next.aoe);
    assert.ok(cast,next.name);
    assert.equal(cast.dash,!!next.dash);
    b.hp=b.maxHp;
    B.step(trial);
    assert.equal(b.skills[1],active);
    assert.equal(trial.frontLog.filter(e=>e.text.includes(next.name)).length,1);
    trial.fx.length=0;
   }
   assert.equal(JSON.stringify(spec),original);
   const skip=B.begin(spec);
   skip.raidBoss.hp=skip.raidBoss.maxHp*0.2;
   B.step(skip);
   assert.equal(skip.raidBoss.skills[1].name,phases[1].skill.name);
   assert.equal(skip.raidBoss.skills[1].cd,2.25);
   const old=JSON.parse(original);
   delete old.groups.find(g=>g.side===1).units[0].raidPhases;
   const legacy=B.begin(old);
   legacy.raidBoss.hp=legacy.raidBoss.maxHp*0.2;
   B.step(legacy);
   assert.equal(legacy.raidBoss.skills[1].name,sk.name);
   assert.equal(legacy.raidBoss.skills[1].cd,3);
  }else assert.ok(!boss.raidPhases);
  // Freeze the front, a wounded unit and a distant group for the first cast.
  const allies=state.units.filter(u=>!u.side);
  const xs=sk.dash?[204,180,179,178,177]:sk.hits===3?[220,218,216,174,168]:[220,208,177,173,168];
  for(const [i,u] of allies.entries()){
   u.x=xs[i]??30;u.y=125;u.healer=i===3;u.stunUntil=5;
   if(i===4) u.skills[0].shot='bolt';
   u.maxHp*=10;
   u.hp=u.maxHp*(i===1?0.4:1);
  }
  boss.hp=boss.maxHp*0.8;
  boss.skills[0].left=5;
  sk.left=0;
  B.step(state);
  const cast=state.fx.find(f=>f.kind==='skill'&&f.boss&&f.special);
  assert.ok(cast,enemy);
  const x=cast.targets[0][0];
  if(sk.dash) assert.ok(boss.x<238,enemy);
  if(enemy==='일식룡 모르바'){
   assert.ok(sk.sunder && !boss.skills[0].pressure);
   for(let i=0;i<16 && !allies.some(u=>u.strain);i++) B.step(state);
   assert.ok(allies.some(u=>u.strain===1));
   assert.ok(!allies[3].strain && !allies[4].strain);
   const [shadow,fire]=boss.raidPhases;
   assert.ok(shadow.aim==='rear' && shadow.snipe && shadow.drain>0);
   assert.ok(fire.aim==='cluster' && fire.edge<sk.edge);
  }
  if(enemy==='전갈 거인') assert.equal(x,208);
  if(enemy==='설인') assert.equal(x,168);
  if(enemy==='리치의 망령') assert.equal(x,173);
  if(enemy==='와이번') assert.ok(x<190);
  if(enemy==='숲 트롤') assert.ok(boss.hp>boss.maxHp*0.8);
  if(enemy==='서리 트롤') assert.ok(allies[0].slowUntil>2);
  for(let i=0;i<20;i++) B.step(state);
  if(sk.dot) assert.ok(allies.some(u=>u.dots?.some(d=>d.src===boss)),enemy);
  if(sk.hits===3) assert.equal(cast.targets.length,3);

  assert.equal(B.run(spec).hash,B.run(JSON.parse(JSON.stringify(spec))).hash);
 }
 assert.equal(names.size,40);
 assert.equal(seen.size,Object.keys(G.raidPatterns).length);
 // A grand raid already posted under the shared roster keeps its original enemy.
 assert.ok(G.postMonsterRaid(50));
 s.contracts[0].enemy='와이번';
 assert.equal(G.monsterRaidPlan(50).enemy,'와이번');
 assert.equal(B.begin(G.muster(s.contracts[0],party)).raidBoss.mon,'와이번');
}
{
 const {G,s,B,party,small}=start();
 assert.ok(G.postMonsterRaid(30));
 const card={...s.contracts[0],enemy:'숲 트롤'};
 for(const directive of Object.keys(G.raidOrders)){
  const troops=party.map(u=>({...u,directive}));
  assert.ok(!G.muster(small,troops).groups[0].units[0].tactics.directive);
  const spec=G.muster(card,troops);
  assert.equal(B.run(spec).hash,B.run(JSON.parse(JSON.stringify(spec))).hash);
  for(const chance of [0,100]){
   const st=B.begin({...spec,ground:null}),boss=st.raidBoss;
   const [lead,front,medic,archer]=st.units;
   for(const [j,u] of [lead,front,medic,archer].entries()){
    assert.equal(u.tactics.directive,directive);
    Object.assign(u.tactics,{chance,accept:100});
    u.x=218-j*5;u.y=125;
    u.skills.forEach(k=>k.left=5);
    u.pv=null;
   }
   boss.skills[0].left=5;
   boss.skills[1].left=directive==='screen'?0:0.8;
   if(directive==='rotate') lead.hp=lead.maxHp*0.35;
   B.step(st);
   if(directive==='scatter') assert.equal(!!lead.evasiveUntil,!!chance);
   if(directive==='screen') assert.equal(st.fx.some(e=>e.kind==='guard'),!!chance);
   if(directive==='rotate'){
    assert.equal(!!lead.restUntil,!!chance);
    assert.equal(!!front.relieveUntil,!!chance);
    if(chance){
     for(let i=0;i<8;i++) B.step(st);
     assert.ok(lead.x<front.x && lead.x<218);
    }
   }
  }
 }
 // Compare the same hit on the primary, an adjacent ally and an outer target.
 const spec=G.muster(card,party.map(u=>({...u,directive:'scatter'})));
 const splash=(evading,edge,wing=false,counter=false)=>{
  const st=B.begin({...spec,ground:null}),boss=st.raidBoss;
  if(wing)st.units[0].g.lane=0;
  if(edge==null) delete boss.skills[1].edge;
  else boss.skills[1].edge=edge;
  const targets=st.units.slice(0,4);
  for(const [j,u] of targets.entries()){
   u.x=[222,213,195,191][j]; u.y=125; u.hp=u.maxHp=10000; u.pv=null;
   u.skills.forEach(k=>k.left=5);
   u.tactics.chance=0;
   if(evading) u.evasiveUntil=1;
  }
  if(counter)Object.assign(boss.skills[1],{evade:0.05,stun:1,slow:2});
  boss.skills[1].left=0;
  B.step(st);
  if(counter){
   assert.ok(targets[0].stunUntil>0 && targets[1].stunUntil>0);
   assert.equal(st.fx.filter(f=>f.text==='산개 반격').length,evading?1:0);
   for(const u of targets.slice(2))assert.equal(u.stunUntil>0,!evading);
   assert.equal(boss.taken>0,evading);
  }
  return targets.map(u=>u.taken);
 };
 splash(true,0.65,false,true);
 splash(false,0.65,false,true);
 const hits=splash(false);
 assert.ok(hits.every(d=>d>0));
 assert.deepEqual(splash(true),hits.map((d,j)=>j<2?d:d/2)); // saved legacy skill
 assert.deepEqual(splash(true,1),hits);
 splash(true,0.65).forEach((d,j)=>assert.ok(Math.abs(d-hits[j]*(j<2?1:0.65))<1e-8));
 const wingHits=splash(false,1,true);
 const evaded=splash(true,1,true);
 assert.equal(evaded[0],wingHits[0]);
 assert.ok(evaded[3]<wingHits[3]);
 assert.ok(hits[0]<wingHits[0]);
 // A fresh frontliner takes over before the first defender falls below 40%.
 const rotation=G.muster(card,party.map(u=>({...u,directive:'rotate'})));
 const st=B.begin({...rotation,ground:null}),boss=st.raidBoss;
 const [lead,front]=st.units;
 assert.ok(boss.skills[0].pressure);
 for(const [i,u] of [lead,front].entries()){
  Object.assign(u.tactics,{chance:100,accept:100});
  u.x=221-i*12;u.y=125;
  u.hp=u.maxHp=10000;
  u.skills.forEach(k=>k.left=5);
 }
 boss.skills[0].left=0;boss.skills[1].left=5;
 B.step(st);
 assert.equal(lead.strain,1);
 B.step(st);
 assert.ok(lead.hp>lead.maxHp*0.4 && lead.restUntil>st.t && front.relieveUntil>st.t);
 assert.equal(lead.strain,0);
 assert.ok(lead.partner===front && front.partner===lead);
 assert.ok(boss.regroupUntil>st.t && boss.openUntil>st.t && boss.skills[0].left>1.4 && boss.skills[1].left>6);
 lead.x=boss.x-45;
 B.step(st);
 assert.equal(lead.strain,0);

 // The same wing attack needs an engaged central frontliner for a flank bonus.
 const wingStrike=(held,open)=>{
  const data=G.muster(card,party.map(u=>({...u,deployment:'left',directive:'flank'})));
  const state=B.begin({...data,ground:null}),b=state.raidBoss;
  const a=state.units[0],guard=state.units.find(u=>u.g.kind==='support'&&!u.skills[0].shot&&!u.healer);
  for(const u of state.units){
   u.skills.forEach(k=>k.left=10);
   if(u!==a&&u!==guard&&u!==b)u.stunUntil=5;
  }
  Object.assign(a.tactics,{chance:100,accept:100});
  guard.g.kind='own';guard.g.lane=1;
  guard.x=held?217:110;guard.y=125;
  a.x=231;a.y=125;a.skills[0].left=0;
  if(open)b.exposedUntil=2;
  B.step(state);
  assert.equal(!!state.raidAnchor,held);
  return b.taken;
 };
 const plain=wingStrike(false,false);
 assert.ok(plain>0);
 assert.equal(wingStrike(false,true),plain);
 assert.ok(wingStrike(true,false)>plain);
 assert.ok(wingStrike(true,true)>wingStrike(true,false));
 // A rested fighter can relieve a wounded ally even without a pressure attack.
 const exchange=(deployment,legacy=false,far=false,sunder=false)=>{
  const data=G.muster(card,party.map(u=>({...u,deployment,directive:'rotate'})));
  const enemy=data.groups.find(g=>g.side===1).units[0];
  assert.equal(enemy.raidRoles,1);
  if(legacy)delete enemy.raidRoles;
  const state=B.begin({...data,ground:null}),b=state.raidBoss;
  b.skills[0].pressure=false;
  b.skills.forEach(k=>k.left=5);
  const [a,r]=state.units;
  for(const u of [a,r]){
   Object.assign(u.tactics,{chance:100,accept:100});
   u.x=u===a?222:far?150:211;u.y=125;
   u.skills.forEach(k=>k.left=5);
  }
  a.hp=a.maxHp*0.55;
  if(sunder==='relief'){
   b.skills[0].pressure=true;
   Object.assign(b.skills[1],G.raidPatterns['황금갑충 케프라'].skill);
   a.strain=1;a.strainEnd=3;
   for(const ally of [a,r])ally.dots=[b,r].map(src=>({src,per:0,until:3}));
  }else if(sunder){
   b.skills[1].sunder=G.raidPatterns['일식룡 모르바'].skill.sunder;
   a.strain=1;
   a.strainEnd=3;
  }
  B.step(state);
  return {a,r,b,state};
 };
 const cleansed=exchange('center',false,false,'relief');
 assert.ok(cleansed.b.taken>0);
 for(const ally of [cleansed.a,cleansed.r]){
  assert.equal(ally.dots.length,1);
  assert.equal(ally.dots[0].src,cleansed.r);
 }
 const counter=exchange('center',false,false,true);
 assert.ok(!counter.a.strain && counter.b.taken>0 && counter.b.skills[1].left>5);
 assert.equal(exchange('center',false,true,true).b.taken,0);
 const rotated=exchange('center');
 assert.ok(rotated.a.braceUntil>0 && rotated.r.relieveUntil>0 && rotated.b.exposedUntil>0);
 assert.equal(rotated.b.target,rotated.r);
 for(const {a,b} of [exchange('left'),exchange('center',true),exchange('center',false,true)]){
  assert.ok(!a.restUntil && !b.exposedUntil);
 }
 // A broken middle opens the back line to basic attacks. Skill targeting remains separate.
 const broken=exchange('left');
 const middle=broken.state.fronts[0][1];
 middle.broken=true;
 const archer=broken.state.units[3];
 archer.x=213; archer.y=125;
 broken.b.retarget=0;
 B.step(broken.state);
 assert.ok(broken.b.target.healer || broken.b.target.skills[0].shot);
 // Only a nearby, combat-capable guard can block the extra rear-line hit.
 const exposed=(directive,far,stunned,wing=false,siphon=false)=>{
  const spec=G.muster(card,party.map(u=>({...u,directive})));
  const st=B.begin({...spec,ground:null}),boss=st.raidBoss;
  const [lead,front,medic]=st.units;
  if(wing)lead.g.lane=2;
  for(const [j,u] of [lead,front,medic].entries()){
   u.x=j===2?220:far?140:194-j*4;
   u.y=125; u.hp=u.maxHp=10000; u.pv=null;
   Object.assign(u.tactics,{chance:100,accept:100});
   u.skills.forEach(k=>k.left=5);
   if(stunned && j!==2) u.stunUntil=1;
  }
  if(siphon==='ice'){
   if(!far){ lead.x=177;front.x=176; } // Inside guard reach, outside the ice burst.
   Object.assign(boss.skills[1],G.raidPhases['설야의 파수꾼'][1].skill,{shot:null,left:0});
  }else if(siphon){
   const shadow=G.raidPhases['일식룡 모르바'][0].skill;
   Object.assign(boss.skills[1],shadow,{shot:null,left:0});
   boss.hp=boss.maxHp*0.8;
  }else Object.assign(boss.skills[1],{snipe:true,left:0,aoe:5,aim:'heal'});
  B.step(st);
  if(siphon==='ice')return [boss.taken>0,medic.stunUntil>0];
  if(siphon) return {heal:boss.hp-boss.maxHp*0.8,cd:boss.skills[1].left,blocked:st.fx.some(f=>f.text==='흡혈 차단')};
  return medic.taken;
 };
 assert.deepEqual(exposed('screen',false,false,false,'ice'),[true,false]);
 assert.deepEqual(exposed('screen',true,false,false,'ice'),[false,true]);
 const blocked=exposed('screen',false,false,false,true);
 const drained=exposed('auto',false,false,false,true);
 assert.ok(blocked.blocked && blocked.heal<0);
 assert.ok(!drained.blocked && drained.heal>0);
 assert.ok(Math.abs(blocked.cd-drained.cd-1.5)<1e-8);
 const direct=exposed('auto');
 assert.ok(direct>0 && exposed('screen')<direct*0.35);
 assert.ok(exposed('screen',false,false,true)<exposed('screen'));
 assert.equal(exposed('screen',true),exposed('auto',true));
 assert.equal(exposed('screen',false,true),exposed('auto',false,true));
}
console.log('army_test: raid orders, raid skills, monster raids, siege engines, regional defenses, fronts, reserves, collapse, deployment, saves, campaign operations, return and replay passed');
