'use strict';
// node tools/sim/guild_force.js [samples] [workers] [first stage] [last stage] [places|fort|field|engines|capital|prepared|escort|escort-prepared|breach|breach-prepared|advance|advance-prepared|raids|patterns|raid-lines|raid-orders|raid-mix|raid-auto|actives|war-elites|elite-roster|mythic-orders|raid-pace|raid-levels|fort-levels|siege-levels] [expanded|pressure|scan|targets JSON] [seed offset]
const assert=require('node:assert/strict'),vm=require('node:vm');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {makeScript,mulberry}=require('./bot.js');
// raid-pace expanded 0 parts compares phase/parts/noRune and records part progress and boosted hits.
// mythic-orders runs at stage 5. Optional JSON maps selected monster indices to order
// indices from the scan. Auto is always included. Last output column is wins in seed order.
const isOrderTrial=mode=>mode==='raid-orders'||mode==='raid-mix'||mode==='raid-auto';
const plans=['spread','center','reserve','focus'];
const regions=['frostpass','skad','nfort','frost','icethrone'];
// Keep the same campaign generation order as engines, including the four earlier provinces.
// Count distinct melee units crossing the inner wall edge within 4s of a breach.
function trackEntry(B,spec){
 const st=B.begin(spec),wall=st.ground.walls.find(z=>z.fort);
 const inside=wall.x+wall.w,entered=new Set();
 let start,eligible;
 while(!st.over){
  B.step(st);
  if(st.ground.hits!==2)continue;
  if(start==null){
   start=st.t;
   eligible=st.units.filter(u=>!u.side && u.alive && !u.fled && !u.g.routed && !u.g.waiting &&
    !u.healer && !u.engine && !u.summon && !u.skills[0].shot && u.ox<inside);
  }
  if(st.t-start<=4)for(const u of eligible)
   if(u.alive && !u.fled && !u.g.routed && u.x>=inside)entered.add(u);
 }
 return {...B.record(st),entered:entered.size};
}
const pairedMode=mode=>mode?.startsWith('escort') || mode?.startsWith('breach') || mode?.startsWith('advance');
function capitalPair(G,ctx,party,card,mode){
 const paired=pairedMode(mode),shock=mode.startsWith('breach'),advance=mode.startsWith('advance');
 const selected=party.slice(0,3).map((u,j)=>({...u,deployment:['center','left','right'][j]}));
 const muster=()=>G.muster(card,selected);
 const original=G.siegeEngines;
 let plain;
 if(!paired) {
  try {G.siegeEngines=()=>[];plain=muster();} finally {G.siegeEngines=original;}
 }
 const armed=muster();
 if(paired){
  assert.equal(armed.ramEscort,1);
  plain={...armed};
  if(advance){
   assert.equal(armed.breachAdvance,1);
   delete plain.breachAdvance;
  } else if(shock){
   assert.ok(armed.mr && armed.ground.breachMorale);
   plain.ground={...armed.ground};
   delete plain.ground.breachMorale;
  } else delete plain.ramEscort;
 }
 const roster=spec=>spec.groups.flatMap(g=>g.units);
 const slots=roster(armed).flatMap((u,i)=>u.engine?[i]:[]);
 assert.equal(slots.length,2);
 assert.equal(armed.seed,plain.seed);
 assert.equal(JSON.stringify(shock?{...armed.ground,breachMorale:undefined}:armed.ground),JSON.stringify(plain.ground));
 const fixed=spec=>JSON.stringify(roster(spec).filter((_,i)=>!slots.includes(i)));
 assert.equal(fixed(plain),fixed(armed));
 const fight=spec=>advance?trackEntry(ctx.Battle,spec):ctx.Battle.run(spec);
 const a=fight(plain),b=fight(armed);
 const event=label=>b.frontLog.find(e=>e.text.includes(label))?.t;
 const breach=event('성벽 돌파');
 if(shock||advance){
  assert.equal(breach,a.frontLog.find(e=>e.text.includes('성벽 돌파'))?.t);
  if(!breach) assert.equal(a.hash,b.hash);
 }
 const ram=roster(armed).findIndex(u=>u.engine==='ram');
 const cat=roster(armed).findIndex(u=>u.engine==='catapult');
 const dealt=rec=>slots.reduce((s,i)=>s+rec.units[i][3],0);
 return {oldEntry:a.entered,entry:b.entered,oldBreach:a.frontLog.some(e=>e.text.includes('성벽 돌파')),oldContact:a.frontLog.some(e=>e.text.includes('성문 충돌')),
  before:a.winner===0,after:b.winner===0,breach,contact:event('성문 충돌'),
  ramDown:b.units[ram][0]===1,catDamage:b.units[cat][3],normal:dealt(a),engines:dealt(b),
  centralDown:[a,b].map(rec=>rec.units[0][2]/20),
  heal:slots.reduce((s,i)=>s+a.units[i][6],0),duration:b.t};
}
// Exact two-sided paired test. Under no directional effect the discordant
// pairs split evenly. Scale the binomial weights from the centre to avoid overflow.
function pairedStats(gain,loss,n){
 const m=gain+loss,tail=Math.min(gain,loss),mid=Math.floor(m/2);
 let total=0,extreme=0,weight=1;
 for(let k=mid;k>=0;k--){
  const mass=weight*(k===m-k?1:2);
  total+=mass;
  if(k<=tail)extreme+=mass;
  weight*=k/(m-k+1);
 }
 const delta=(gain-loss)/n;
 const error=1.96*Math.sqrt(Math.max(0,m/n-delta*delta)/(n-1));
 return {p:extreme/total,deltaPP:delta*100,
  ci95PP:n>1&&m>=20?[(delta-error)*100,(delta+error)*100]:null};
}
function summarizeCapital(samples){
 const count=fn=>samples.filter(fn).length;
 const mean=(key,set=samples)=>set.length?+(set.reduce((a,r)=>a+r[key],0)/set.length).toFixed(2):null;
 const open=samples.filter(r=>r.breach);
 const gain=count(r=>!r.before&&r.after),loss=count(r=>r.before&&!r.after);
 console.log(JSON.stringify({n:samples.length,before:count(r=>r.before),after:count(r=>r.after),
  oldBreach:count(r=>r.oldBreach),oldContact:count(r=>r.oldContact),gain,loss,...pairedStats(gain,loss,samples.length),open:open.length,previousOpenWins:open.filter(r=>r.before).length,openWins:open.filter(r=>r.after).length,contact:count(r=>r.contact),
  ...(samples[0].entry!=null?{oldEntry:mean('oldEntry',open),entry:mean('entry',open)}:{}),
  noBreachDown:count(r=>!r.breach&&r.ramDown),breachSec:mean('breach',open),
  duration:mean('duration'),catDamage:mean('catDamage'),engines:mean('engines'),normal:mean('normal'),heal:mean('heal')}));
}
function comparePlaces(G,ctx,party,mode) {
 const s=G.state,rows=[],id=s.nextId;
 const sites=['frostpass','manaspring','nfort','frost','valen'];
 // Hold the attacker and objective fixed, even if this front is not open on the starting map.
 G.pickAttacker=()=>'crown';
 G.reachable=()=>sites;
 for(const p of sites){
  assert.equal(G.owner(p),'north');
  s.contracts=[];s.nextId=id;
  G.pressTarget=()=>p;
  G.offerCampaign({a:'crown',b:'north'});
  const recon=s.contracts.find(c=>c.operation?.stage==='recon');
  assert.ok(recon?.operation.base.campaign.champ && (mode==='field'||mode==='engines'||recon.campaign.lead));
  assert.equal(recon.campaign.capital,p==='valen');
  const card=G.siegeCard(recon.operation.base,'assault',['recon'],['recon']);
  if(mode==='capital'||mode==='prepared'||pairedMode(mode)){
   if(p!=='valen')continue;
   if(mode.endsWith('prepared'))card.operation.cleared=card.operation.tried=['recon','supplies','reserves'];
   return [capitalPair(G,ctx,party,card,mode)];
  }
  if(mode==='fort'||mode==='field'||mode==='engines'){
   if(!G.armySite(p).castle)continue;
   const def=s.contracts.find(c=>c.campaign?.side==='defend');
   const assault=(...ops)=>({...card,operation:{...card.operation,cleared:['recon',...ops],tried:['recon',...ops]}});
   const test=(label,c,count,control)=>{
    assert.ok(count<=G.dispatchSlots(c));
    const spec=G.muster(c,party.slice(0,count).map((u,j)=>({...u,deployment:['center','left','right'][j]})));
    assert.ok(spec.ground.zones.some(z=>z.kind==='gate')===!c.operation?.cleared.includes('engineers'));
    function check(tag,battle){
     const rec=ctx.Battle.run(battle);
     const breach=Number(rec.frontLog.some(e=>e.text.includes('성벽 돌파')));
     rows.push({p,count,tag,won:Number(rec.winner===0),breach});
    }
    if(mode==='field' && label==='siege'){
     assert.equal(spec.ramEscort,1);
     assert.equal(spec.breachAdvance,1);
     check('siege-before',{...spec,breachAdvance:0});
     check('siege-unescorted',{...spec,ramEscort:0});
    }
    if(mode==='field'){
     const ground={...spec.ground};
     delete ground.breachMorale;
     check(label+'-steady',{...spec,ground});
    }
    check(label,spec);
    if(control)check(label+'-open',{...spec,ground:{...spec.ground,castle:false,
      zones:spec.ground.zones.filter(z=>!['gate','hill','wall'].includes(z.kind))}});
   };
   function compareEngines(label,c,n){
    const original=G.siegeEngines;
    try {
     for(const list of [[],['catapult'],['ram'],['catapult','ram']]){
      G.siegeEngines=()=>list;
      test(label+'-'+(list.join('+')||'none'),c,n,false);
     }
    } finally {G.siegeEngines=original;}
   }
   if(mode==='engines' && party.length===5){
    compareEngines('assault',card,p==='nfort'?2:3);
    compareEngines('defend',def,1);
    continue;
   }
   if(mode==='fort'){
    const count=p==='nfort'?2:3;
    test('attack',card,count,true);
    test('works',assault('engineers','heights'),count,false);
    test('supply',assault('supplies','reserves'),count,true);
    test('all',assault('engineers','heights','supplies','reserves'),count,false);
    test('defense',def,1,true);
   }
   for(const type of ['siege','warDefense']){
    const [issuer,target]=type==='siege'?['crown','north']:['north','crown'];
    const small=G.makeContract({province:p,issuer,target,type});
    assert.equal(G.armySize(small),30);
    if(mode==='engines') compareEngines(type,small,1);
    else test(type,small,1,true);
   }
   continue;
  }
  assert.ok(G.dispatchSlots(card)>=2);
  let enemy;
  for(let count=1;count<=G.dispatchSlots(card);count++){
   const selected=party.slice(0,count).map((unit,j)=>({...unit,deployment:['center','left','right'][j]}));
   const spec=G.muster(card,selected);
   for(const side of [0,1])assert.equal(spec.groups.filter(g=>g.side===side).flatMap(g=>g.units).length,50);
   const foes=spec.groups.filter(g=>g.side===1);
   const signature=JSON.stringify(foes);
   if(enemy)assert.equal(signature,enemy);
   enemy=signature;
   const core=foes.filter(g=>g.champ).flatMap(g=>g.units).length;
   const hp=foes.flatMap(g=>g.units).reduce((v,u)=>v+u.st.hp,0);
   const won=Number(ctx.Battle.run(spec).winner===0);
   rows.push({p,count,stars:card.level,lv:spec.lv,core,hp,won});
  }
 }
 return rows;
}
// Keep a counter on one wing as ordinary bosses speed up. Mythics change skills.
// node tools/sim/guild_force.js 108 20 5 5 raid-pace other-mythics (or lumen / trio / duo)
function raidOrderMatrix(G,enemy){
 const {lanes,phaseKeys}=require('./raid_strategies.js');
 const {rotate:r,screen:s,scatter:a}=lanes;
 const keys=phaseKeys(G,enemy),[first,rage,final]=keys.map(k=>lanes[k]);
 const all=k=>[k,k,k];
 return {
  auto:[all('auto')],scatter:[all('scatter')],screen:[all('screen')],rotate:[all('rotate')],
  mixRotate:[r],mixScreen:[s],mixScatter:[a],split:[['rotate','scatter','screen']],
  uniform:keys.map(all),phase:[first,rage,final],
  ...(enemy==='심연아귀 루멘'?{switch:[a,r,s],early:[r,s,s]}:
    {holdRage:[first,rage,rage],late:[first,first,rage]})
 };
}

// Controlled combat only. Keep item stats, enemy, terrain and RNG fixed.
// One improved tactical item per direct company. No campaign finances here.
function expandedOrders(G,B,card,party,lv,terrain){
 const p=G.raidPatterns[card.enemy],k=p.blast||p.skill.aim==='cluster'?'scatter':p.pressure?'rotate':'screen';
 const all=x=>[[x,x,x]],mix=['rotate','scatter','screen'];
 const plans={auto:all('auto'),scatter:all('scatter'),screen:all('screen'),rotate:all('rotate'),
   split:[mix],cover:[['rotate','screen','screen']],wide:[['rotate','scatter','scatter']],
   phase:p.tier?raidOrderMatrix(G,card.enemy).phase:
    [mix,['rotate',k,k],['rotate',k,'screen']]};
 const control={},rows=[];
 for(const [label,orders] of Object.entries({...plans,parts:plans.phase,noRune:plans.phase})){
  if(workerData.partAudit&&!['phase','parts','noRune'].includes(label))continue;
  const v=measureRaid(G,B,card,party,lv,terrain,orders,control,label);
  rows.push({label,...v});
 }
 return rows;
}
function expandedSiege(G,B,prepared,rush,party,stage,lv,province){
 const rows=[];
 const modes={auto:[],rush:['rush','rush','rush'],pin:['pin','wing','wing'],escort:['pin','escort','wing'],
   archers:['pin','archers','archers'],advance:['pin','escort','wing'],reform:['pin','escort','wing'],
   gate:['pin','escort','wing'],general:['pin','escort','wing'],unprepared:['pin','escort','wing']};
 for(const [label,roles] of Object.entries(modes)){
  const reacting=['advance','gate','general','unprepared','reform'].includes(label);
  const troops=party.slice(0,3).map((t,i)=>{
   const reserve=i===2&&['gate','general'].includes(label);
   return {...t,deployment:reserve?'reserve':['center','left','right'][i],
    directive:label==='rush'?'rush':'auto',
    plan:{...(roles.length&&label!=='rush'?{duty:roles[i]}:{}),
      ...(reacting?{opening:'rush',decapitate:label==='reform'?'regroup':'pursue'}:{}),
      ...(reserve?{relief:label}:{})}};
  });
  const spec=G.muster(label==='unprepared'?rush:prepared,troops);
  assert.ok(spec.warOrders&&spec.armySize===50);
  const own=spec.groups.filter(g=>g.kind==='own');
  assert.equal(own.length,3);
  for(const g of own){
   const u=g.units.find(x=>x.cls==='warrior')||g.units[0];
   u.runes={guard:1.5};
  }
  const rec=B.run(spec),log=rec.frontLog;
  const {generalDownAt}=rec.debrief;
  const pursuit=rec.debrief.teams.filter(t=>t.afterGeneral==='pursue');
  const applied=pursuit.filter(t=>t.pursuitAimAt!=null);
  assert.ok(applied.every(t=>generalDownAt!=null && t.pursuitAimAt>=generalDownAt));
  const relief=rec.debrief.teams.find(t=>t.kind==='own' && t.lane==='reserve')?.relief;
  if(label==='gate'||label==='general'){
   assert.equal(relief?.mode,label);
   assert.equal(relief.at,log.find(e=>e.text.includes('예비대 투입'))?.t);
  }
  rows.push({stage,province,lv,label,won:+(rec.winner===0),seconds:rec.t,
   generalDownAt,pursuitTeams:pursuit.length,aimTeams:applied.length,
   firstAim:applied.length?Math.min(...applied.map(t=>t.pursuitAimAt)):null,
   ...(relief?{relief,signalAt:label==='gate'?log.find(e=>e.text.includes('성벽 돌파'))?.t:generalDownAt}:{}),
   breach:+log.some(e=>e.text.includes('성벽 돌파')),general:+(generalDownAt!=null),
   reserve:+log.some(e=>e.text.includes('예비대 투입')),rival:+spec.groups.some(g=>g.rivalGuild)});
 }
 return rows;
}
function measureRaid(G,B,card,party,lv,terrain,orders,control,label){
 const {enemy,raidSize:size}=card,pattern=G.raidPatterns[enemy];
 const {phaseKeys,lanes}=require('./raid_strategies.js');
 const counter=pattern.blast||pattern.skill.aim==='cluster'?'scatter':pattern.pressure?'rotate':'screen';
 const flank=counter==='scatter'?'scatter':'screen';
 const cmd=orders || (pattern.tier?phaseKeys(G,enemy).map(k=>lanes[k]):
  size===30?[['focus',flank],['rotate',flank]]:
  [['rotate',flank,'focus'],lanes[counter],['rotate','focus',flank]]);
 const troops=party.slice(0,G.dispatchSlots(card)).map((u,j)=>({...u,
  deployment:['center','left','right'][j],directive:cmd[0][j],
  plan:cmd.length===1?{}:{rage:cmd[1][j],...(size===50?{frenzy:cmd[2][j]}:{})}}));
 if(label==='parts')troops[0].plan.priority='part';
 const spec=G.muster(card,troops);
 if(control){
  const frozen=JSON.stringify(spec,(k,v)=>k==='directive'||k==='plan'?undefined:v);
  control.base??=frozen;
  assert.ok(control.base===frozen,'non-order setup changed');
 }
 assert.equal(spec.ground.region,terrain);
 assert.equal(spec.hpScale,1.65);assert.equal(spec.limit,0);
 assert.equal(spec.groups.filter(g=>!g.side).flatMap(g=>g.units).length,size);
 const own=spec.groups.filter(g=>g.kind==='own');
 assert.equal(own.length,size===30?2:3);
 for(const g of own){
  const t=troops.find(t=>t.companyId===g.companyId);
  assert.equal(g.deployment,t.deployment);assert.equal(g.units.length,5);
  assert.ok(g.units.some(u=>u.aide)&&g.units.some(u=>u.leader));
  for(const u of g.units)assert.equal(u.tactics.directive||'auto',t.directive);
  assert.deepEqual({...g.plan},t.plan);
 }
 if(label&&label!=='noRune')own.forEach((g,i)=>{
  const rune=['rotate','scatter','guard'][i],cls=i===1?'archer':'warrior';
  const u=g.units.find(x=>x.cls===cls);
  assert.ok(u);u.runes={[rune]:1.5};
 });
 const st=B.begin(spec);
 let phase=0,checks=0;
 while(!st.over){
  B.step(st);
  if(st.raidBoss.raidPhase>phase){
   phase=st.raidBoss.raidPhase;
   if(cmd.length>1)for(const g of st.groups.filter(g=>g.kind==='own'&&!g.routed&&!g.waiting)){
    assert.equal(g.phaseDirective,g.plan[phase===1?'rage':'frenzy']);
    checks++;
   }
  }
 }
 const rec=B.record(st);
 assert.notEqual(rec.end,'time');
 return {enemy,tier:pattern.tier||String(size),lv,terrain,cmd:cmd.map(v=>v.join('/')).join('>'),
  phase,checks,...(workerData.partAudit?{progress:rec.debrief.partPct||0,boosts:rec.debrief.teams.reduce((n,t)=>n+(t.runeBoosts||0),0)}:{}),broken:+rec.debrief.broken,end:rec.end,won:+(rec.winner===0),seconds:rec.t,hp:Math.max(0,Math.round(st.raidBoss.hp/st.raidBoss.maxHp*100))};
}
function run(seed,stage,script,places=false,siteKey=null){
 const survey=places==='siege-levels';
 if(survey && !siteKey){
  const list=stage===4?['nfort','inquisition','burning','rockfort']:['skad','valen','silverwood','royal','blackwater','sanctum','redsand','port','khanate','redsail'];
  if(workerData.timing)return run(seed,stage,script,places,list[(seed-1)%list.length]);
  return list.filter(k=>!workerData.targets||workerData.targets[k]).flatMap(k=>run(seed,stage,script,places,k));
 }
 const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),
  localStorage:{getItem(){return null},setItem(){},removeItem(){}}});
 script.runInContext(ctx);
 const G=ctx.Game,rng=mulberry(33441+seed);
 G.yearTurns=true;G.newGame('battle');
 const s=G.state,caps=ctx.STARTER_CAPTAINS;
 G.chooseStarter(caps[(seed-1)%caps.length]);
 const rank=stage+1;
 const {rep,name}=vm.runInContext('RANKS',ctx)[rank];
 s.rep=rep;s.gateRank=rank;
 s.facilities.barracks=stage-1;
 s.facilities.dorm=Math.min(rank,ctx.FACILITIES.dorm.max);
 assert.equal(G.maxCompanies(),stage);
 assert.equal(G.parLevel(),[6,8,11,20,36][stage-1]);
 const pace=places==='raid-pace',mythic=pace||places==='mythic-orders';
 const level=(mythic||places==='raid-levels')?{3:8,4:12,5:28}[stage]:survey && stage===5 ? 28 : G.parLevel();
 const [issuer,target]=seed%2?['crown','north']:['north','crown'];
 const province=regions[stage-1],stars=[5,6,7,8,10][stage-1],war=G.campaignLevel(province);
 const small=G.makeContract({province,issuer,target,type:'siege',level:stars});
 const cp={id:s.nextId++,attacker:target,defender:issuer,slots:war>=7?3:2};
 const defense=G.campaignCard(cp,province,'defense',issuer,target,war);
 const recon=G.campaignCard({...cp,id:s.nextId++,attacker:issuer,defender:target},province,'attack',issuer,target,war);
 const assault=G.siegeCard(recon.operation.base,'assault',['recon'],['recon']);
 const heroes=Object.keys(s.heroAt).filter(k=>s.heroAt[k]<=rank).sort((a,b)=>s.heroAt[a]-s.heroAt[b]);
 const weapon=vm.runInContext('CLASS_WEAPON',ctx);
 function train(m,goal,i){
   while(m.level<goal){
    if(G.atCap(m)){
     if(m.hero){
      assert.ok(s.heroes[m.hero].ch<G.heroStoryLength(m));
      s.heroes[m.hero].ch++;continue;
     }
     const opts=m.adv?ctx.MASTERS[m.adv]:ctx.PROMOTIONS[m.cls];
     const key=opts[(seed+i)%opts.length].key;
     if(m.adv)G.applyMaster(m,key);else G.applyPromotion(m,key);
    }
    assert.ok(!G.atCap(m));G.levelUp(m,true,rng);
   }
   assert.equal(m.level,goal);
 }
 const party=[],tier=G.shopMaxTier()-1;
 for(let i=0;i<stage;i++){
  const co=i?G.createCompany(true):G.ownCompanies()[0];
  function add(m,slot){G.enlist(m);G.assign(m.id,co.id,slot);assert.equal(m.companyId,co.id);}
  if(i){
   add(G.makeCaptain(caps[(seed-1+i*2)%caps.length],1,rng));
   for(const cls of ['warrior','cleric','archer'])add(G.makeUnit(cls,1,rng,{gv:60}),'member');
  }
  const hero=heroes[i];
  const aide=hero?G.makeHero(hero,rng):G.makeUnit('mage',1,rng,{gv:60});
  add(aide,'aide');
  if(hero)s.heroes[hero].hired=true;
  else {aide.quests=5;assert.ok(G.advanceOfficer(aide.id));}
  assert.ok(G.isAide(aide,co)&&G.hasAideKit(aide));
  const list=G.availableMembers(co);
  assert.equal(list.length,5);
  for(const m of list){
   const goal=Math.max(m.level,level+(G.isCaptain(m)?2:m===aide?1:0));
   train(m,goal,i);
   for(const base of [weapon[m.cls],['mage','cleric'].includes(m.cls)?'robe':'leather']){
    const item=G.makeItem(base,tier,rng);m.equip[item.slot]=item;
   }
  }
  co.cohesion=30+stage*10;
  party.push({companyId:co.id,memberIds:list.map(m=>m.id)});
 }
 assert.ok(G.bedsUsed()<=G.capacity());
 if(workerData.expansion&&places==='field'){
  const rows=[];
  const loc=['frostpass','manaspring','nfort','frost','valen'][(seed-1)%5];
  const target=G.owner(loc);
  for(const type of ['siege','warDefense']){
   const c=G.makeContract({province:loc,issuer:'crown',target,type,level:G.armySite(loc).stars});
   assert.equal(G.dispatchSlots(c),1);
   const modes={auto:{},rush:{directive:'rush'},flank:{directive:'flank'},pin:{plan:{duty:'pin'}},
    archers:{plan:{duty:'archers',decapitate:'pursue'}},react:{plan:{duty:type==='siege'?'escort':'pin',opening:'rush',decapitate:'pursue'}}};
   for(const [label,o] of Object.entries(modes)){
    const enemy=s.rivalry.teams[0];
    if(seed%2){enemy.patron=target;enemy.term=s.day+4;}
    const spec=G.muster(c,[{...party[0],...o}]);
    assert.equal(spec.armySize,30);
    const g=spec.groups.find(g=>g.kind==='own');
    g.units.find(u=>u.cls==='warrior').runes={flank:1.5};
    const rec=ctx.Battle.run(spec);
    rows.push({type,province:loc,label,level,rival:+spec.groups.some(g=>g.rivalGuild),
     won:+(rec.winner===0),seconds:rec.t});
   }
  }
  return rows;
 }
 if(mythic||places==='raid-levels'){
  const rows=[],cards={},lands=vm.runInContext('PROVINCES',ctx);
  for(const size of stage===5?[30,50,'ancient','calamity']:[stage===3?30:50]){
   assert.ok(G.postMonsterRaid(size));
   cards[size]=s.contracts[0];
  }
  const targets=workerData.targets;
  const recommended=new Map();
  if(mythic)for(const [enemy,r] of Object.entries(G.raidPatterns)){
   if(workerData.expansion){
    if(stage===5?r.tier:!r.tier&&r.size===(stage===3?30:50))recommended.set(enemy,G.raidRecommendation(enemy,r.size)[0].level);
   }else if(r.tier)recommended.set(enemy,G.raidRecommendation(enemy,r.size)[0].level);
   else if(pace)recommended.set(enemy,G.parLevel());
  }
  const levels=mythic?[...new Set(recommended.values())]:targets?[...new Set(Object.values(targets).flatMap(v=>Object.values(v).flat()))].sort((a,b)=>a-b)
   :stage===5?[44,52]:stage===3?[8,12,16,20,24,28]:[12,16,20,24,28,32,36,40];
  assert.ok(levels.every(lv=>Number.isInteger(lv)&&lv>0&&lv<=58));
  for(let lv=level;lv<=Math.max(...levels);lv++){
   for(const [i,t] of party.slice(0,stage===3?2:3).entries()){
    const co=G.company(t.companyId);
    for(const m of G.availableMembers(co)){
     const goal=Math.max(m.level,lv+(G.isCaptain(m)?2:G.isAide(m,co)?1:0));
     train(m,goal,i);
    }
   }
   if(!levels.includes(lv))continue;
   for(const [id,[enemy,r]] of Object.entries(G.raidPatterns).entries()){
    const size=r.size,card=cards[r.tier||size];
    if(r.tier&&!targets&&!mythic)continue;
    if(!card)continue;
    const terrain=r.lands[(seed-1)%r.lands.length];
    const province=Object.keys(lands).find(p=>lands[p].terrain===terrain);
    if(mythic){
     if(lv!==recommended.get(enemy))continue;
     if(pace){
      if(workerData.expansion){
       rows.push(...expandedOrders(G,ctx.Battle,{...card,enemy,province},party,lv,terrain));
      }else if(workerData.matrix){
       if(!r.tier || (enemy==='심연아귀 루멘')!==(workerData.matrix==='lumen'))continue;
       if(workerData.matrix==='duo' && !['황금갑충 케프라','폭풍조 아르켄'].includes(enemy))continue;
       if(workerData.matrix==='trio' && !['녹각왕 에르딘','황금갑충 케프라','폭풍조 아르켄'].includes(enemy))continue;
       const control={};
       for(const [label,orders] of Object.entries(raidOrderMatrix(G,enemy)))
        rows.push({label,...measureRaid(G,ctx.Battle,{...card,enemy,province},party,lv,terrain,orders,control)});
      }else rows.push(measureRaid(G,ctx.Battle,{...card,enemy,province},party,lv,terrain));
      continue;
     }
     const orders=Object.keys(G.raidOrders),plans=Object.keys(G.fieldOrders).map(k=>[k,k,k]);
     for(const a of orders)for(const b of orders)for(const c of orders)plans.push([a,b,c]);
     if(workerData.phases){
      assert.equal(G.raidRecommendation(enemy,r.size)[0].count,3);
      const {phaseKeys,lanes}=require('./raid_strategies.js');
      const keys=phaseKeys(G,enemy);
      const strategies=[
       ['auto',keys.map(()=>['auto','auto','auto'])],
       ['fixed',keys.map(()=>lanes[keys[0]])],
       ['phase',keys.map(k=>lanes[k])],
       ['uniform',keys.map(k=>[k,k,k])]
      ];
      let base;
      for(const [index,[label,cmd]] of strategies.entries()){
       const troops=party.slice(0,3).map((u,j)=>({...u,deployment:['center','left','right'][j],directive:cmd[0][j],
         ...(index>=2?{plan:{rage:cmd[1][j],frenzy:cmd[2][j]}}:{})}));
       const spec=G.muster({...card,enemy,province},troops);
       assert.equal(spec.ground.region,terrain);
       assert.equal(spec.groups.filter(g=>!g.side).flatMap(g=>g.units).length,50);
       const own=spec.groups.filter(g=>g.kind==='own');
       assert.equal(own.length,3);
       for(const g of own){
        const t=troops.find(t=>t.companyId===g.companyId);
        assert.equal(g.deployment,t.deployment);
        assert.equal(g.units.length,5);
        assert(g.units.some(u=>u.aide)&&g.units.some(u=>u.leader));
        assert.equal(g.units[0].tactics.directive||'auto',t.directive);
        if(t.plan)assert.deepEqual({...g.plan},t.plan);
       }
       const frozen=JSON.stringify(spec,(k,v)=>k==='directive'||k==='plan'?undefined:v);
       base??=frozen;assert(frozen===base,'setup changed');
       const st=ctx.Battle.begin(spec);
       let phase=0;
       while(!st.over){
        ctx.Battle.step(st);
        if(st.raidBoss.raidPhase>phase){
         phase=st.raidBoss.raidPhase;
         if(index>=2)for(const g of st.groups.filter(g=>g.kind==='own'&&!g.routed&&!g.waiting))
          assert.equal(g.phaseDirective,g.plan[phase===1?'rage':'frenzy']);
        }
       }
       rows.push({id,lv,index,enemy,keys:keys.join('/'),label,phase,won:Number(st.winner===0),tier:r.tier});
      }
      continue;
     }
     const selected=workerData.selection?.[id];
     if(workerData.selection && !Object.hasOwn(workerData.selection,id))continue;
     if(workerData.selection)assert.ok(Array.isArray(selected)&&selected.every(i=>Number.isInteger(i)&&plans[i]));
     let base,seed0;
     for(const [index,commands] of plans.entries()){
      if(index && selected && !selected.includes(index))continue;
      const troops=party.slice(0,3).map((u,j)=>({...u,deployment:['center','left','right'][j],directive:commands[j]}));
      const spec=G.muster({...card,enemy,province},troops);
      seed0??=spec.seed;
      assert.equal(spec.seed,seed0);
      assert.equal(spec.ground.region,terrain);
      for(const t of troops){
       const g=spec.groups.find(g=>g.companyId===t.companyId);
       assert.equal(g.deployment,t.deployment);
       assert.equal(g.units.length,5);
       for(const u of g.units)assert.equal(u.tactics.directive,t.directive==='auto'?undefined:t.directive);
      }
      const won=Number(ctx.Battle.run(spec).winner===0);
      base??=won;
      rows.push({id,lv,index,order:commands.join('+'),won,gain:+(won>base),loss:+(won<base)});
     }
     continue;
    }
    for(let count=stage===5?G.dispatchSlots(card):1;count<=G.dispatchSlots(card);count++){
     if(targets&&!targets[id]?.[count]?.includes(lv))continue;
     const troops=party.slice(0,count).map((u,j)=>({...u,deployment:['center','left','right'][j]}));
     const spec=G.muster({...card,enemy,province},troops);
     assert.equal(spec.ground.region,terrain);
     assert.equal(spec.groups.filter(g=>!g.side).flatMap(g=>g.units).length,size);
     rows.push({id,enemy,count,lv,won:Number(ctx.Battle.run(spec).winner===0)});
    }
   }
  }
  return rows;
 }
 if(survey||places==='war-elites'||places==='elite-roster'||places==='fort-levels'){
  const factions=G.aliveFactions(), index=(seed-1)%factions.length;
  const lands=vm.runInContext('PROVINCES',ctx);
  const target=survey && stage===5 ? lands[siteKey].owner : factions[index];
  const issuer=factions[(factions.indexOf(target)+1+(survey && stage===5 ? seed-1 : Math.floor((seed-1)/factions.length))%(factions.length-1))%factions.length];
  const province=siteKey||['frostpass','manaspring','verna','nfort',Object.keys(lands).find(p=>lands[p].capital && lands[p].owner===target)][stage-1];
  const site=G.armySite(province), stars=site.stars;
  // Fix the front, but use live campaign generation and rank-dependent deployment rules.
  const war={a:issuer,b:target};
  s.wars=[war]; s.contracts=[];
  G.pickAttacker=()=>issuer;
  G.reachable=()=>[province];
  G.pressTarget=()=>province;
  G.offerCampaign(war);
  const recon=s.contracts.find(c=>c.operation?.stage==='recon');
  assert.ok(recon?.operation.base.campaign.champ);
  const rows=[];
  if(survey||places==='fort-levels'){
   // Preserve the contract order, equipment and seeds of the stage 4 war-elites comparison.
   G.makeContract({province,issuer,target,type:'siege',level:stars});
   const operation=cleared=>G.siegeCard(recon.operation.base,'assault',cleared,cleared);
   const rush=operation(['recon']), prepared=operation(['recon','supplies','reserves']);
   function trial(card,n){
    const troops=party.slice(0,n).map((u,i)=>({...u,deployment:['center','left','right'][i]}));
    assert.ok(n<=G.dispatchSlots(card));
    const spec=G.muster(card,troops);
    assert.equal(spec.site.tier,stage);
    assert.equal(spec.ground.region,lands[province].terrain);
    return Number(ctx.Battle.run(spec).winner===0);
   }
   const levels=stage===4?[20,24,28,32,36]:[28,32,36,40,44,48,52,56,58];
   for(const lv of levels){
    for(const t of party.slice(0,3))for(const m of G.availableMembers(G.company(t.companyId))){
     const goal=lv+(G.isCaptain(m)?2:G.isAide(m,G.company(t.companyId))?1:0);
     while(m.level<goal){
      if(G.atCap(m)){
       if(m.hero){
        assert.ok(s.heroes[m.hero].ch<G.heroStoryLength(m));
        s.heroes[m.hero].ch++;continue;
       }
       const opts=ctx.MASTERS[m.adv];
       G.applyMaster(m,opts[seed%opts.length].key);
      }
      G.levelUp(m,true,rng);
     }
     assert.equal(m.level,goal);
    }
    if(workerData.timing){
     if(lv!==G.siegeRecommendation(recon.operation.base).three)continue;
     if(workerData.expansion){
      rows.push(...expandedSiege(G,ctx.Battle,prepared,rush,party,stage,lv,province));
      continue;
     }
     const troops=party.slice(0,3).map((u,i)=>({...u,deployment:['center','left','right'][i]}));
     for(const [approach,card] of Object.entries({rush,prepared})){
      const spec=G.muster(card,troops);
      assert.equal(spec.site.tier,stage);
      for(const variant of ['before','live','unescorted','reserve']){
       if(approach==='rush'&&variant!=='live')continue;
       const input=JSON.parse(JSON.stringify(spec));
       if(variant==='before'){
        const current=G.setBattleHealth;
        try{
         G.setBattleHealth=s=>{s.hpScale=2.1;};
         Object.assign(input,G.muster(card,troops));
        }finally{G.setBattleHealth=current;}
       }
       if(variant==='unescorted')delete input.ramEscort;
       if(variant==='reserve')input.groups.filter(g=>g.kind==='own')[2].deployment='reserve';
       const rec=ctx.Battle.run(input);
       const event=key=>rec.frontLog.find(e=>e.text.includes(key))?.t||0;
       rows.push({province,stage,lv,approach,variant,t:rec.t,won:+!rec.winner,end:rec.end,breach:event('성벽 돌파'),reserve:event('예비대 투입')});
      }
     }
     continue;
    }
    for(const n of [2,3]){
     if(survey && workerData.targets && !workerData.targets[province][n]?.includes(lv))continue;
     rows.push({province,lv,n,rush:survey&&!workerData.targets?0:trial(rush,n),prepared:trial(prepared,n)});
    }
   }
   return rows;
  }
  if(places==='elite-roster'){
   // Same capital assault, then replace two warriors. Further factions stay in reserve.
   const troops=party.slice(0,3).map((u,i)=>({...u,deployment:['center','left','right'][i]}));
   G.makeContract({province,issuer,target,type:'siege',level:stars});
   G.siegeCard(recon.operation.base,'assault',['recon'],['recon']);
   const ops=['recon','supplies','reserves'];
   const card=G.siegeCard(recon.operation.base,'assault',ops,ops);
   const initial=G.muster(card,troops);
   const fixed=b=>JSON.stringify(b.groups.filter(g=>g.kind!=='own'));
   const before=Number(ctx.Battle.run(initial).winner===0);
   const factions=['crown','north','clans','jarls'];
   function field(tag){
    const spec=G.muster(card,troops);
    assert.equal(initial.seed,spec.seed);
    assert.equal(fixed(spec),fixed(initial));
    const after=Number(ctx.Battle.run(spec).winner===0);
    rows.push({stage,tag,target,issuer,before,after,ally:0,enemy:0,gain:+(after>before),loss:+(after<before)});
   }
   const key=factions[seed%4];
   for(const i of [1,2]){
    const ordinary=G.availableMembers(G.company(party[i].companyId)).find(m=>G.isOrdinaryUnit(m)&&m.cls==='warrior');
    s.factions[key].standing=90;
    const m=G.makeElite(key);
    while(m.level<ordinary.level)G.levelUp(m,true,rng);
    Object.assign(ordinary,{...m,id:ordinary.id,companyId:ordinary.companyId,equip:ordinary.equip,rel:ordinary.rel});
   }
   field('single');
   for(const i of [1,2]){
    const f=factions[(seed+i)%4];
    s.factions[f].standing=90;
    const reserve=G.makeElite(f);
    G.enlist(reserve);
    assert.ok(G.bedsUsed()<=G.capacity());
    assert.equal(G.eliteFriction().power,5*i);
    field('reserve'+i);
   }
   return rows;
  }
  function pair(tag,card,n){
   const troops=party.slice(0,Math.min(n,G.dispatchSlots(card))).map((u,i)=>({...u,deployment:['center','left','right'][i]}));
   const base=Object.create(G);
   base.warElitePlan=()=>null;
   const old=base.muster(card,troops), spec=G.muster(card,troops);
   assert.equal(spec.armySize,tag==='siege'?30:50);
   assert.ok(G.warElitePlan(card));
   assert.equal(old.seed,spec.seed);
   const units=(b,side)=>b.groups.filter(g=>g.side===side).flatMap(g=>g.units);
   const counts=[0,1].map(side=>{
    const plain=units(old,side),now=units(spec,side);
    assert.equal(plain.length,now.length);
    now.forEach((u,i)=>assert.equal(u.cls,plain[i].cls));
    return now.filter(u=>u.warElite).length;
   });
   const before=Number(ctx.Battle.run(old).winner===0), after=Number(ctx.Battle.run(spec).winner===0);
   rows.push({stage,tag,target,issuer,before,after,ally:counts[0],enemy:counts[1],gain:+(after>before),loss:+(after<before)});
  }
  pair('siege',G.makeContract({province,issuer,target,type:'siege',level:stars}),stage>=4?2:1);
  pair('defense',s.contracts.find(c=>c.campaign?.side==='defend'),1);
  if(stage>=4)pair('rush',G.siegeCard(recon.operation.base,'assault',['recon'],['recon']),stage===5?3:2);
  const ops=['recon','supplies','reserves'];
  pair('assault',G.siegeCard(recon.operation.base,'assault',ops,ops),stage===5?3:2);
  return rows;
 }
 if(places==='actives'){
  const rows=[], extras=vm.runInContext('new Set([MEMBER_ACTIVE,CAPTAIN_ACTIVE,HERO_ACTIVE].flatMap(m=>Object.values(m).map(a=>a.name)))',ctx);
  function compare(name,c){
   const troops=party.slice(0,G.dispatchSlots(c)).map((u,i)=>({...u,deployment:['center','left','right'][i]}));
   const spec=G.muster(c,troops);
   let raw=spec;
   if(c.raidSize){
    const legacy=Object.create(G);
    legacy.raidHpScale=size=>size===50?27:16;
    raw=legacy.muster(c,troops);
    assert.equal(raw.seed,spec.seed);
   }
   const base=structuredClone(raw);
   let count=0;
   for(const u of base.groups.flatMap(g=>g.units)){
    if(!extras.has(u.sk?.at(-1)?.name))continue;
    u.sk=u.sk.slice(0,-1);
    count++;
   }
   assert.ok(count>=5);
   const pre=Number(ctx.Battle.run(base).winner===0),win=Number(ctx.Battle.run(spec).winner===0);
   const untuned=raw===spec?win:Number(ctx.Battle.run(raw).winner===0);
   rows.push({stage,name,pre,untuned,win,gain:win>pre?1:0,loss:win<pre?1:0});
  }
  if(stage>=3){
   const size=stage===3?30:50;
   assert.ok(G.postMonsterRaid(size));
   const card=s.contracts[0],lands=vm.runInContext('PROVINCES',ctx);
   for(const [enemy,r] of Object.entries(G.raidPatterns))if(!r.tier&&r.size===size){
    const province=Object.keys(lands).find(p=>lands[p].terrain===r.lands[0]);
    compare(enemy,{...card,enemy,province});
   }
  }
  compare('siege',small);
  compare('defense',defense);
  compare('assault',assault);
  compare('hunt',G.makeContract({type:'hunt',province,issuer:'locals',enemy:'고블린',level:stars}));
  return rows;
 }
 if(places==='patterns'||places==='raid-lines'||isOrderTrial(places)){
  const size=stage===3?30:50,rows=[];
  assert.ok(G.postMonsterRaid(size));
  const card=s.contracts[0],lands=vm.runInContext('PROVINCES',ctx);
  // Keep the contract, roster, reinforcement rolls and battle seed fixed across comparisons.
  if(places==='raid-lines'||isOrderTrial(places)){
   const native=Object.entries(G.raidPatterns).filter(([,r])=>!r.tier&&r.size===size && (!workerData.pressure || r.pressure)).map(([enemy,r])=>[enemy,r.lands[0]]);
   const orders=isOrderTrial(places);
   const lines=orders?Object.fromEntries((places==='raid-auto'?['auto']:['auto',...Object.keys(G.raidOrders)]).map(k=>[k,['center','left','right']])):{spread:['center','left','right'],center:['center','center','center'],reserve:['center','reserve','right']};
   if(places==='raid-mix'){
    // All ordered pairs (30) and all permutations of three different orders (50).
    const keys=Object.keys(G.raidOrders);
    for(const a of keys) for(const b of keys) if(a!==b){
     const choices=size===30?[a,b]:[a,b,keys.find(k=>k!==a && k!==b)];
     lines[choices.join('+')]=lines.auto;
    }
   }
   for(const [enemy,terrain] of native){
    const province=Object.keys(lands).find(p=>lands[p].terrain===terrain);
    let seed0,baseline;
    for(const [directive,line] of Object.entries(lines)){
     const commands=directive.split('+');
     const troops=party.slice(0,G.dispatchSlots(card)).map((u,j)=>({...u,deployment:line[j],directive:orders?commands[j%commands.length]:undefined}));
     const spec=G.muster({...card,enemy,province},troops);
     seed0??=spec.seed;
     assert.equal(spec.seed,seed0);
     assert.equal(spec.ground.region,terrain);
     assert.equal(spec.groups.filter(g=>g.deployment==='reserve').length,Number(directive==='reserve'));
     const won=Number(ctx.Battle.run(spec).winner===0);
     if(orders){
      for(const t of troops){
       const group=spec.groups.find(g=>g.companyId===t.companyId);
       assert.equal(group.deployment,t.deployment);
       assert.equal(group.units.length,5);
       for(const u of group.units) assert.equal(u.tactics.directive,t.directive==='auto'?undefined:t.directive);
      }
     }
     baseline??=won;
     rows.push({size,enemy,directive,terrain,won,gain:Number(won>baseline),loss:Number(won<baseline)});
    }
   }
   return rows;
  }
  for(const enemy of Object.keys(G.raidPatterns)){
   if(G.raidPatterns[enemy].tier||G.raidPatterns[enemy].size!==size) continue;
   let seed0;
   for(const directive of ['rush','guard','terrain']){
    const troops=party.slice(0,G.dispatchSlots(card)).map((u,j)=>({...u,directive,deployment:['center','left','right'][j]}));
    const spec=G.muster({...card,enemy},troops);
    seed0??=spec.seed;
    assert.equal(spec.seed,seed0);
    assert.equal(spec.groups.flatMap(g=>g.units).filter(u=>u.tactics?.directive===directive).length,troops.length*5);
    for(const terrain of ['plains','swamp','frost','mountain']){
     const province=Object.keys(lands).find(p=>lands[p].terrain===terrain);
     const ground=G.groundPlan({...card,province,enemy});
     assert.equal(ground.region,terrain);
     const won=Number(ctx.Battle.run({...spec,terrain,ground}).winner===0);
     rows.push({size,enemy,directive,terrain,won});
    }
   }
  }
  return rows;
 }
 if(places==='raids'){
  const rows=[];
  for(const size of [30,50]){
   assert.ok(G.postMonsterRaid(size));
   const card=s.contracts[0];
   for(let count=1;count<=Math.min(stage,G.dispatchSlots(card));count++){
    const spec=G.muster(card,party.slice(0,count).map((u,j)=>({...u,deployment:['center','left','right'][j]})));
    assert.equal(spec.groups.filter(g=>!g.side).flatMap(g=>g.units).length,size);
    const foes=spec.groups.filter(g=>g.side).flatMap(g=>g.units);
    assert.equal(foes.length,1);
    assert.ok(foes[0].boss);
    const rec=ctx.Battle.run(spec);
    rows.push({p:name,tag:size,count,won:Number(rec.winner===0),time:rec.t,hp:rec.units.at(-1)[1]});
   }
  }
  return rows;
 }
 if(places)return comparePlaces(G,ctx,party,places);
 const original=G.muster,needle='const OWN_MAX = c.kings ? KINGS_SLOTS : MAX_GROUPS;';
 assert.ok(original.toString().includes(needle));
 const muster=vm.runInContext('({'+original.toString().replace(needle,'const OWN_MAX = 5;')+'}).muster',ctx);
 const result=[];
 for(const [type,card] of Object.entries({small,defense,assault})){
  let enemy;
  for(let count=1;count<=stage;count++){
   const selected=party.slice(0,count),spec=muster.call(G,card,selected);
   if(count<=3)assert.equal(JSON.stringify(spec),JSON.stringify(original.call(G,card,selected)));
   const size=type==='small'?30:50;
   assert.equal(spec.armySize,size);
   const own=spec.groups.filter(g=>g.kind==='own');
   assert.equal(own.length,count);
   for(const g of own){
    assert.equal(g.units.length,5);
    assert.equal(g.units.filter(u=>u.leader).length,1);
    assert.equal(g.units.filter(u=>u.aide===1).length,1);
    assert.equal(g.units.filter(u=>!u.leader&&!u.aide).length,3);
   }
   for(const side of [0,1])assert.equal(spec.groups.filter(g=>g.side===side).flatMap(g=>g.units).length,size);
   const signature=JSON.stringify([spec.seed,spec.ground,spec.groups.filter(g=>g.side===1)]);
   if(enemy)assert.equal(signature,enemy);
   enemy=signature;
   const wins=[];
   for(const plan of plans){
    if(plan==='center'&&count===1){wins.push(wins[0]);continue;}
    const copy=JSON.parse(JSON.stringify(spec));
    copy.groups.filter(g=>g.kind==='own').forEach((g,j)=>{
     g.deployment=plan==='center'?'center':plan==='reserve'&&j===count-1?'reserve':['center','left','right','left','right'][j];
     if(plan==='focus')for(const u of g.units)u.tactics.directive='focus';
    });
    wins.push(Number(ctx.Battle.run(copy).winner===0));
   }
   result.push({name,type,count,lv:spec.lv,wins});
  }
 }
 return result;
}

if(!isMainThread){
 const script=makeScript(['battle.js']);
 const {first,step,n,min,max}=workerData;
 for(let i=first;i<=n;i+=step){
  const rows=[];
  for(let j=min;j<=max;j++)rows.push(...run(i+workerData.offset,j,script,workerData.places));
  parentPort.postMessage({i,rows});
 }
}else{
 const [n=54,workers=4,min=1,max=5]=process.argv.slice(2).map(Number);
 assert.ok([n,workers,min,max].every(v=>Number.isInteger(v)&&v>0));
 assert.ok(min<=max&&max<=5&&workers<=24);
 const places=process.argv[6],pressure=process.argv[7]==='pressure';
 if(pressure)assert.equal(places,'raid-mix');
 assert.ok(!places||['places','fort','field','engines','capital','prepared','escort','escort-prepared','breach','breach-prepared','advance','advance-prepared','raids','patterns','raid-lines','raid-orders','raid-mix','raid-auto','actives','war-elites','elite-roster','mythic-orders','raid-pace','raid-levels','fort-levels','siege-levels'].includes(places));
 const expansion=process.argv[7]==='expanded';
 if(expansion)assert.ok(['field','raid-pace','siege-levels'].includes(places));
 if(places==='raid-pace'&&expansion)assert.ok(min>=3);
 else if(places==='raid-levels')assert.ok((min>=3&&max<=4)||(min===5&&max===5));
 else if(places==='patterns'||places==='raid-lines'||isOrderTrial(places))assert.ok(min>=3&&max<=4);
 else if(places==='siege-levels')assert.ok(min>=4&&max<=5);
 else if(places==='fort-levels')assert.ok(min===4&&max===4);
 else if(places && places!=='raids' && places!=='actives' && places!=='war-elites')assert.ok(min===max && (min===5 || (places==='field'&&min>=3) || (places==='engines'&&min===4)));
 const targets=['raid-levels','siege-levels'].includes(places) && process.argv[7] && !(process.argv[7]==='scan'||places==='siege-levels'&&(process.argv[7]==='timing'||expansion))?JSON.parse(process.argv[7]):null;
 const phases=places==='mythic-orders'&&process.argv[7]==='phases';
 const selection=!phases&&places==='mythic-orders'&&process.argv[7]&&process.argv[7]!=='scan'?JSON.parse(process.argv[7]):null;
 const offset=['siege-levels','raid-levels','mythic-orders'].includes(places)?Number(process.argv[8]||0):0;
 assert.ok(Number.isSafeInteger(offset)&&offset>=0);
 const samples=[];
 for(let first=1;first<=Math.min(workers,n);first++){
  const w=new Worker(__filename,{workerData:{partAudit:process.argv[9]==='parts',first,step:workers,n,min,max,places,pressure,targets,offset,selection,phases,expansion,timing:places==='siege-levels'&&(process.argv[7]==='timing'||expansion),matrix:['lumen','other-mythics','trio','duo'].includes(process.argv[7])?process.argv[7]:null}});
  w.on('exit',code=>assert.equal(code,0));
  w.on('message',sample=>{
   if(expansion||phases||places==='raid-pace'||(places==='siege-levels'&&(process.argv[7]==='timing'||expansion))){console.log(JSON.stringify(sample));return;}
   samples.push(sample);
   if(samples.length%(places==='raid-mix'?18:n>100?108:9)===0)console.error('completed',samples.length);
   if(samples.length!==n)return;
   assert.equal(new Set(samples.map(s=>s.i)).size,n);
   if(places==='mythic-orders'){
    samples.sort((a,b)=>a.i-b.i);
    const key=rows=>rows.map(r=>[r.id,r.lv,r.order].join(':')).join(',');
    const expected=key(sample.rows);
    assert.ok(expected && samples.every(s=>key(s.rows)===expected));
   }
   if(places==='capital'||places==='prepared'||pairedMode(places)){
    const pairs=samples.sort((a,b)=>a.i-b.i).map(s=>s.rows[0]);
    for(const [i,row] of pairs.slice(0,54).entries())if(row.before!==row.after)
     console.log({seed:i+1,after:row.after,centralDown:row.centralDown,breach:row.breach});
    if(n>54){summarizeCapital(pairs.slice(0,54));summarizeCapital(pairs.slice(54));}
    return summarizeCapital(pairs);
   }
   if(places==='war-elites'||places==='elite-roster'){
    const groups=new Map();
    for(const r of samples.flatMap(s=>s.rows)){
     for(const f of ['all',r.target]){
      const key=[r.stage,r.tag,f].join(',');
      const totals=groups.get(key)||[0,0,0,0,0,0,0];
      [1,r.before,r.after,r.gain,r.loss,r.ally,r.enemy].forEach((v,i)=>totals[i]+=v);
      groups.set(key,totals);
     }
    }
    for(const [key,totals] of [...groups].sort()) console.log([key,...totals].join(','));
    return;
   }
   if(targets){
    const expected=Object.values(targets).flatMap(groups=>Object.values(groups)).flat().length;
    assert.ok(expected>0 && samples.every(s=>s.rows.length===expected),'Unknown battlefield, party count or level');
   }
   for(const [k,row] of sample.rows.entries()){
    if(places){
     const sum=key=>samples.reduce((a,s)=>a+s.rows[k][key],0);
     if(places==='siege-levels'){
      console.log([row.province,row.lv,row.n,targets?sum('rush'):'-',sum('prepared')].join(','));
      continue;
     }
     if(places==='mythic-orders'){
      const wins=samples.map(s=>s.rows[k].won).join('');
      console.log([row.id,row.lv,row.index,row.order,sum('won'),sum('gain'),sum('loss'),wins].join(','));
      continue;
     }
     if(places==='raid-levels'){
      console.log([row.id,row.enemy,row.count,row.lv,sum('won')].join(','));
      continue;
     }
     if(places==='fort-levels'){
      console.log([row.lv,row.n,sum('rush'),sum('prepared')].join(','));
      continue;
     }
     if(places==='actives'){
      console.log([row.stage,row.name,sum('pre'),sum('untuned'),sum('win'),sum('gain'),sum('loss')].join(','));
      continue;
     }
     if(places==='patterns'||places==='raid-lines'||isOrderTrial(places)){
      console.log([row.size,row.enemy,row.directive,row.terrain,sum('won'),...(isOrderTrial(places)?[sum('gain'),sum('loss')]:[])].join(','));
      continue;
     }
     if(places==='raids'){
      console.log([row.p,row.tag,row.count,sum('won'),(sum('time')/n).toFixed(1),Math.round(sum('hp')/n)].join(','));
      continue;
     }
     if(places==='engines'||places==='field'){console.log([row.p,row.tag,row.count,sum('won'),sum('breach')].join(','));continue;}
     if(places!=='places'){console.log([row.p,row.tag,row.count,sum('won')].join(','));continue;}
     console.log([row.p,row.count,row.stars,row.lv,sum('core')/n,Math.round(sum('hp')/n),sum('won')].join(','));
     continue;
    }
    const {name,type,count,lv}=row;
    const all=samples.map(s=>s.rows[k].wins);
    const wins=plans.map((_,j)=>all.reduce((a,r)=>a+r[j],0));
    const flips=all.filter(r=>r.includes(0)&&r.includes(1)).length;
    const gain=count===1?0:samples.filter(s=>s.rows[k].wins[0]>s.rows[k-1].wins[0]).length;
    const loss=count===1?0:samples.filter(s=>s.rows[k].wins[0]<s.rows[k-1].wins[0]).length;
    console.log([name,type,count,lv,...wins,flips,gain,loss].join(','));
   }
  });
 }
}
