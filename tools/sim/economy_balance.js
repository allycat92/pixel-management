'use strict';
// node tools/sim/economy_balance.js all 27 [years] [--raw|--csv]
// node tools/sim/economy_balance.js compare 18 100 12 mixedReady --expansion
// --audit keeps the former management policy on the current rules.
// One pair per seed. Track the same 60-year and 100-year runs with/without a second post.
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const modes=['idle','post','light','active','late','mixed','quick','twice','seasonal','expand'];
const focus=['siegeReady','vaultReady','raidReady','mixedReady'];
const endgame=['war','vault','raid','combined',...focus];
const vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('./bot.js'), script=makeScript(['battle.js']);
// Both policies pursue the same front jobs. Only the decision to broker peace differs.
function diplomacyTrial(G,s,policy){
 const risky=['risk','solo','uphill'].includes(workerData.budget);
 const totals={inflationCost:0,tradeLoss:0,restrictedYears:0,priceTotal:0,peaceFees:0,postIncome:0,peaceGold:0,peaceJobs:0,eligible:0,mediations:0,settlements:0,payout:0,brokerPay:0,battles:0,wins:0,warGold:0,warFees:0,deaths:0};
 const close=G.closeFront,dispatch=G.dispatch;
 let first=null;
 G.closeFront=function(w){
  const before=s.gold,open=w.front&&!w.front.closed;
  const result=close.call(this,w);
  if(open){
   totals.settlements++;
   totals.payout+=s.gold-before;
  }
  return result;
 };
 G.dispatch=function(id,units){
  const n=s.missions.length,result=dispatch.call(this,id,units);
  if(s.missions.length>n){
   const m=s.missions.at(-1);
   totals.inflationCost+=(m.expedition||0)-G.baseExpeditionCost(m.contract);
   if(m.contract.frontId)totals.warFees+=m.expedition||0;
  }
  return result;
 };
 const income=G.peaceIncome;
 G.peaceIncome=function(p){
  const gold=income.call(this,p);
  totals.postIncome+=gold;
  return gold;
 };
 const trade=G.postTrade,buy=G.buy,craft=G.commissionItem;
 G.postTrade=function(p,base){
  const gold=trade.call(this,p,base);
  totals.tradeLoss+=base-gold;
  return gold;
 };
 G.buy=function(id){
  const item=s.shop.find(it=>it.id===id),before=s.gold;
  const base=item&&G.baseShopPrice(item);
  const result=buy.call(this,id);
  if(s.gold<before)totals.inflationCost+=before-s.gold-base;
  return result;
 };
 G.commissionItem=function(key){
  const before=s.gold,result=craft.call(this,key);
  if(result)totals.inflationCost+=before-s.gold-2000;
  return result;
 };
 const seen=new Set();
 return {
  season(season){
   if(!season){
    const market=G.warMarket();
    totals.priceTotal+=market.inflation;
    if(market.route<100)totals.restrictedYears++;
   }
   for(const w of [...s.wars]){
    if(!G.regularFront(w)||G.truceReason(w))continue;
    first??={year:s.day,season,gold:s.gold,front:w.front.id,score:w.score,jobs:totals.battles};
    seen.add(w.front.id);totals.eligible=seen.size;
    if(policy==='mediate'){
     const before=s.gold,fee=G.mediationTerms(w).fee;
     totals.peaceFees+=fee;
     assert.ok(G.brokerTruce(w.front.id));
     totals.mediations++;totals.brokerPay+=s.gold-before-fee;
    }
   }
   if(season || s.day<8 || s.gold<Math.max(1000,3*G.paydayTotal()))return;
   const choices=[];
   for(const w of s.wars.filter(w=>G.regularFront(w))){
    for(const f of [w.a,w.b]){
     const o=G.frontOrder(w,f);
     if(!o)continue;
     const x=w.front,other=x[o.target].merit;
     if(other>x[f].merit)continue;
     choices.push({id:x.id,f,priority:G.frontMerit(o,x[f])+Math.min(3,x[f].merit)});
    }
   }
   const best=choices.sort((a,b)=>b.priority-a.priority)[0];
   if(best)G.postFront(best.id,best.f);
  },
  report(r){
   if(r.quest.peaceOrder){totals.peaceJobs++;totals.peaceGold+=r.gold;}
   if(!r.quest.frontId)return;
   totals.battles++;totals.warGold+=r.gold;
   if(['great','success'].includes(r.outcome))totals.wins++;
   totals.deaths+=r.members.filter(m=>m.dead).length;
  },
  difficult(c){
   return risky && c.war && G.regularFront(G.war(c.issuer,c.target));
  },
  priority(c){
   if(c.peaceOrder)return 3;
   return c.order?2:c.war&&G.regularFront(G.war(c.issuer,c.target))?1:0;
  },
  result(){return {...totals,first,away:s.missions.length,fallen:s.stats.fallen};}
 };
}
function play(seed,mode,years,budget='base',diplomacy){
 const audit=workerData?.audit, fights=[],expandedRules=workerData?.expansion;
 const metrics={labGold:0,campusGold:0,smith:0,temper:0,local:0,spent:0,taken:0,broken:0,runeFights:0,enemyBands:0,claims:0,localYears:{}};
 const advances=[];
 const expenses={support:0,repair:0,exile:0,takeover:0},counts={...expenses};
 const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),localStorage:{getItem(){return null},setItem(){},removeItem(){}}});
 script.runInContext(ctx);
 const G=ctx.Game;
 G.yearTurns=true; G.newGame('battle');
 const idx=(seed-1)%ctx.STARTER_CAPTAINS.length;
 G.chooseStarter(ctx.STARTER_CAPTAINS[idx]);
 const s=G.state;
 const safe=budget==='sustainable';
 const coach=(safe||budget==='develop')?require('./development.js')(G,ctx,safe):null;
 const checkpoints=[];
 assert.equal(s.gold,450);
 assert.equal(s.accounts.opening,450);
 const trial=diplomacy?diplomacyTrial(G,s,diplomacy):null;
 assert.equal(s.day,1);assert.equal(G.seasonIndex(),0);
 const ready=focus.includes(mode),policy=ready?endgame[focus.indexOf(mode)]:mode;
 const high=endgame.includes(mode), events=[];
 let training=0,craft=0,promotion=0,expedition=0;
 const managed=!['idle','light'].includes(mode),frequent=high||['quick','seasonal','expand'].includes(mode);
 const any=high||['twice','seasonal','expand'].includes(mode);
 let long=0,jobs=0,hires=0,retired=0,low=0,spent=0,arrears=0,negative=0,expanded=0,secondJobs=0;
 let immediateGold=0,termGold=0,termWins=0,termReturns=0,fees=0;
 let payroll=0,reward=0,turns=0,readyYears=0;
 let localHires=0,localHireGold=0;
 const snapshots=[];
 // Preserve historical comparisons with --legacy-manager. No change to player dispatch.
 const adaptive=expandedRules && !workerData.legacyManager && !workerData.retry;
 const failedSeals=new Set();
 function reports(){
  while(s.pendingReports.length){
   const r=s.pendingReports.shift();
   if(r.quest){
    const c=r.quest;
    if(adaptive && c.scourge && !['great','success'].includes(r.outcome)){
     for(const g of r.battle?.spec.groups||[])if(g.kind==='own')failedSeals.add(c.scourge+'/'+g.companyId);
    }
    trial?.report(r);
    if(audit&&r.battle){
     const b=r.battle,sp=b.spec;
     if(c.sealBounty && !['great','success'].includes(r.outcome))assert.equal(r.gold,0,'failed seal bounty');
     if(b.debrief?.broken)metrics.broken++;
     if(sp.groups.some(g=>g.rivalGuild&&g.side))metrics.enemyBands++;
     if(sp.groups.some(g=>g.units.some(u=>u.runes)))metrics.runeFights++;
     const kind=c.raidSize?(c.raidTier||String(c.raidSize)):c.ruin?'ruin':
      c.operation?.stage==='assault'?'assault'+G.armySite(c.province).tier:
      sp.armySize?'army'+sp.armySize:c.operation?c.operation.stage:
      c.cat==='conflict'?'war':c.scourge?'scourge':c.boss?'regionalBoss':c.cat==='monster'?(c.level>=5?'elite':'small'):c.cat;
     fights.push([s.day,kind,c.type,b.t,Number(b.winner===0),b.end,b.frontLog?.find(e=>e.text.includes('성벽 돌파'))?.t||0,r.gold,
      {instant:G.instantContract(c),reward:c.reward,title:c.title,level:c.level,outcome:r.outcome,
       company:c.scourge?sp.groups.find(g=>g.kind==='own')?.companyId:undefined,source:c.follow?.source||c.scourge||c.boss||c.raidTier||(c.guildBoard?'board':c.pioneer?'pioneer':null)}]);
    }
    if(high && (c.operation||c.ruin||c.raidSize)){
     const kind=c.ruin?'vault'+c.ruin.step:c.raidSize?String(c.raidTier||c.raidSize):c.operation.stage+G.armySite(c.province).tier;
     events.push({year:s.day,kind,site:c.province,win:['great','success'].includes(r.outcome),gold:r.gold,fee:r.expedition||0,balance:s.gold});
    }
    if(G.instantContract(r.quest))immediateGold+=r.gold;
    else {
     termGold+=r.gold;termReturns++;
     if(['great','success'].includes(r.outcome))termWins++;
    }
   }
   if(r.special==='dialog'&&r.choice)G.applyChoice(r.choice.hero,r.choice.ch,0);
   if(r.special==='tbChoice')G.tiebreakReward(r.hero,G.tbBranches(r.hero)[0]);
   if(r.special==='cultOath'&&!s.oath&&!s.over&&G.oathSeals().length){
    s.reportSlot={item:r};
    try{G.answerOath(null)}finally{s.reportSlot=null}
   }
  }
 }
 function finances(year){
  assert.ok(Number.isFinite(s.gold));
  if(!negative&&s.gold<0)negative=year;
  if(!arrears&&G.backPayTotal()>0)arrears=year;
  if(!low&&(s.gold<G.paydayTotal()||G.backPayTotal()))low=year;
 }
 for(let year=1;year<=years&&!s.over;year++){
  failedSeals.clear();
  reports();
  const scale=workerData?.scale;
  const canLead=t=>G.aideOf(t)&&!G.officerBlock(G.aideOf(t),true)?1:0;
  const co=scale?G.ownCompanies().filter(t=>!t.missionId&&G.leader(t))
   .sort((a,b)=>canLead(b)-canLead(a)||G.members(b).length-G.members(a).length)[0]:G.ownCompanies()[0];
  const opening=s.gold;
  let worked=false;
  if(managed){
   const stock=s.gold;
   const applicant=G.scoutState().list.slice().sort((a,b)=>G.prospectAsk(a)-G.prospectAsk(b))[0];
   if((mode==='post' || year>=5)&&(!safe||s.gold>=1300+3*G.paydayTotal())){
    const p=G.estateSites()[0];
    if(s.gold>= (year===1?160:240)+2*G.paydayTotal()) G.buildEstate(p,'post');
   }
   if(s.ledger.era.crisis) G.relief();
   if(s.ledger.era.petition) G.signCharter('charter');
   const old=s.mercs.find(m=>G.isOrdinaryUnit(m)&&G.ageOf(m)>=(ready?65:50)&&!G.retirementBlock(m));
   if(old && s.gold>150 && applicant && G.prospectAsk(applicant)<s.gold-50)
    retired+=+G.retire(old.id);
   if((mode==='expand' && !expanded || high && G.ownCompanies().length<(scale?20:3) && (!expanded || year>=20) && (!scale || G.ownCompanies().every(t=>G.leader(t)&&G.members(t).length>=4))) && co && !co.missionId){
    // Promote an eligible aide, then pay for the office and company normally.
    const officer=G.members(co).find(m=>!G.officerBlock(m,false));
    if(officer)G.advanceOfficer(officer.id);
    const aide=G.aideOf(co);
    const cost=G.companyCost()+(G.maxCompanies()<=G.ownCompanies().length?G.facilityCost('barracks'):0);
    if(aide && !G.officerBlock(aide,true) && s.gold>=cost+Math.max(150,3*G.paydayTotal())+(scale&&G.ownCompanies().length>=3?2000:0)){
     if(G.maxCompanies()<=G.ownCompanies().length)G.upgrade('barracks');
     if(G.maxCompanies()>G.ownCompanies().length && G.advanceOfficer(aide.id,true)){
      const next=G.createCompany(false);
      assert.ok(next);G.assign(aide.id,next.id);assert.equal(G.leader(next),aide);
      expanded=year;
     }
    }
   }
   if(coach){
    coach.annual();
    coach.recruit();
    coach.equip();
   }else{
    const dest=G.ownCompanies().filter(c=>!c.missionId&&G.members(c).length<5)
      .sort((a,b)=>G.members(a).length-G.members(b).length)[0];
    if(dest&&s.mercs.length<5*G.ownCompanies().length){
     const kin=s.ledger.era.families.find(h=>!h.joined&&s.day-h.born>=18);
     const r=applicant;
     const size=s.mercs.length;
     if(kin && s.gold>=60+G.paydayTotal()) G.recruitKin(kin.id);
     else if(r && s.gold>=G.prospectAsk(r)+G.paydayTotal()) G.scoutHire(r.key);
     if(s.mercs.length>size){hires++;G.assign(s.mercs.at(-1).id,dest.id);}
    }
    if(mode!=='post'){
     const reserve=Math.max(150,3*G.paydayTotal());
     const fac=['training','forge','dorm','board'].sort((a,b)=>s.facilities[a]-s.facilities[b])[0];
     if(s.gold>=reserve+G.facilityCost(fac)) G.upgrade(fac);
     for(const item of s.shop.slice().sort((a,b)=>b.tier-a.tier)){
      const m=s.mercs.find(m=>m.status==='idle' && (m.equip[item.slot]?.tier??-1)<item.tier);
      if(m && s.gold>=reserve+G.shopPrice(item)){
       G.buy(item.id); G.equip(m.id,item.id); break;
      }
     }
    }
    if(high){
     const reserve=Math.max(600,G.paydayTotal()*3);
     for(const m of s.mercs.filter(m=>m.status==='idle')){
      const before=s.gold;
      if(G.canPromote(m)&&s.gold>=reserve+G.promoteCost(1))G.promote(m.id,ctx.PROMOTIONS[m.cls][0].key);
      if(G.canMaster(m)&&s.gold>=reserve+G.promoteCost(2))G.promoteMaster(m.id,ctx.MASTERS[m.adv][0].key);
      promotion+=before-s.gold;
     }
     if(s.gold>=reserve+1100&&G.runCourse())training+=400;
     const target=s.mercs.find(m=>m.status==='idle'&&(m.equip.armor?.tier||0)<5);
     if(target&&s.gold>=reserve+3000&&s.facilities.forge>=5){
      const cost=G.commissionPrice();
      const item=G.commissionItem('plate');
      assert.ok(item);craft+=cost;G.equip(target.id,item.id);
     }
    }
   }
   if(budget!=='base'){
    const reserve=(budget==='reserve'||budget==='field'||coach)?Math.max(600,G.paydayTotal()*3):0;
    function pay(key,price,action){
     const before=s.gold;
     if(before<reserve+price || !action())return;
     assert.equal(before-s.gold,price);
     expenses[key]+=price;counts[key]++;
    }
    const h=s.ledger.chronicle;
    for(const x of [...h.exiles])pay('exile',320,()=>G.enlistExile(x.id));
    for(const x of [...h.mergers])pay('takeover',x.price,()=>G.buyBand(x.id));
    for(const p of G.guildPosts().sort((a,b)=>G.district(b).damage-G.district(a).damage)){
     const offer=G.localCase(p);
     if(offer)pay('support',offer.cost,()=>G.settleCase(p,'fund',offer));
     pay('repair',180,()=>G.investDistrict(p));
    }
    for(const m of s.mercs.filter(m=>m.formerGuild&&!m.companyId&&m.status==='idle')){
     const t=G.ownCompanies().find(t=>!t.missionId&&G.members(t).length<5);
     if(t)G.assign(m.id,t.id);
    }
   }
   if(audit==='branches' && G.ownCompanies().length>=2){
    const reserve=Math.max(1000,3*G.paydayTotal());
    if(G.guildPosts().length===1){
     const kind=['mountain','coast','forest','frontier'][(seed-1)%4];
     const loc=expandedRules?Object.keys(s.provinces).filter(p=>G.canBranch(p)&&G.postKind(p)===kind).sort((a,b)=>G.branchCost(a)-G.branchCost(b))[0] || (year>35?'wheat':null):'wheat';
     if(loc&&G.canBranch(loc)&&s.gold>=reserve+G.branchCost(loc))G.buildBranch(loc);
    }
    const p=G.guildPosts()[1],team=G.ownCompanies()[1];
    if(p){
     if(!G.stationBlock(team,p))G.stationCompany(team.id,p);
     if(s.gold>=reserve+G.postPrice(p,'drill'))G.upgradePost(p,'drill');
    }
   }
   if(expandedRules){
    const cash=s.gold,keep=Math.max(1200,3*G.paydayTotal());
    for(const p of G.guildPosts()){
     const crew=G.officeTeam(p).filter(m=>m.status==='idle');
     if(!crew.length)continue;
     if(!crew.some(m=>m.id===G.office(p).id))G.appointPost(p,crew[0].id,'local');
     const headcount=s.mercs.length,beforeOrder=s.gold;
     if(s.gold>=keep+520&&(G.postKind(p)==='mountain'||headcount<16)&&G.localOrder(p)){
      metrics.local++;
      if(s.mercs.length>headcount){
       localHires+=s.mercs.length-headcount;
       localHireGold+=beforeOrder-s.gold;
      }
     }
    }
    const w=G.spoils();
    for(const enemy of Object.keys(w.parts)){
     const k=G.partDesign(enemy),slot={rotate:'armor',guard:'trinket',scatter:'weapon',flank:'weapon'}[k];
     if(!w.parts[enemy]||s.gold<keep+240)continue;
     const crew=s.mercs.filter(m=>m.companyId&&m.status==='idle');
     const equipped=crew.find(m=>m.equip[slot]?.sourceBeast===enemy&&!m.equip[slot].tempered);
     if(equipped&&w.plans.includes(k)&&s.gold>=keep+360){
      const id=equipped.equip[slot].id;
      G.unequip(equipped.id,slot);
      if(G.smith(enemy,id))metrics.temper++;
      G.equip(equipped.id,id);
      continue;
     }
     const m=crew.find(m=>!m.equip[slot]?.rune&&({rotate:['warrior'],guard:['warrior','rogue'],flank:['rogue'],scatter:['archer']})[k].includes(m.cls));
     if(m&&G.smith(enemy)){metrics.smith++;G.equip(m.id,s.inventory.at(-1).id);}
    }
    metrics.spent+=cash-s.gold;
    if(workerData.invest){
     // One discretionary project per year, retaining a cash and payroll reserve.
     const reserve=Math.max(3000,4*G.paydayTotal());
     for(const p of [null,...G.guildPosts()].sort((a,b)=>G.investment(a).level-G.investment(b).level)){
      const q=G.investment(p);
      if(!q||q.why||s.gold<reserve+q.cost)continue;
      const before=s.gold;
      assert.ok(G.investLongTerm(p,q.level));
      assert.equal(before-s.gold,q.cost);
      metrics[p===null?'labGold':'campusGold']+=q.cost;
      break;
     }
    }
   }
   spent+=stock-s.gold;
  }
  finances(year);
  for(let season=0;season<4&&!s.over;season++){
   assert.equal(G.seasonIndex(),season);assert.equal(s.day,year);
   if(coach){
    const before=s.gold;
    coach.season(season);
    spent+=before-s.gold;
   }
   trial?.season(season);
   const longJob=mode==='mixed' && year%3===0;
   const go=frequent||(!['idle','post'].includes(mode)&&!(mode==='late'&&year<=6)&&
    (season===0||season===2&&mode!=='light'&&!longJob));
   let deployed=[];
   if(high && year>=(ready?28:12)&&(!safe||s.gold>=Math.max(1000,3*G.paydayTotal()))){
    const teams=G.ownCompanies().filter(t=>!t.missionId && G.leader(t)?.status==='idle')
      .map(t=>({t,ms:G.availableMembers(t).filter(m=>m.fatigue<80)}))
      .filter(u=>u.ms.length>=4&&u.ms.includes(G.leader(u.t)))
      .sort((a,b)=>b.ms.reduce((v,m)=>v+m.level,0)-a.ms.reduce((v,m)=>v+m.level,0));
    const priority=x=>['supplies','assault','recon'].indexOf(x.operation.stage);
    let c=(policy==='war'||policy==='combined')&&s.contracts.filter(x=>x.operation&&priority(x)>=0&&
      G.armySite(x.province).castle && G.armySite(x.province).tier>=4 &&
      G.siegeActive(x)).sort((a,b)=>priority(a)-priority(b))[0];
    if(!c && teams.length && (!ready || season===0 && year%2===0 && s.gold>800 && teams[0].ms.length===5) && (policy==='vault'||policy==='combined')){
     G.postRuin(G.ruinPlan().step===2?'seal':'advance');
     c=s.contracts.find(x=>x.ruin?.chain);
    }
    if(!c && teams.length>=2 && (policy==='raid'||policy==='combined') && season===0 && year>=20 && (!ready||year%2===1&&s.gold>800)){
     const key=year<(ready?40:30)?50:[50,'ancient','calamity'][year%3];
     if(G.postMonsterRaid(key))c=s.contracts.find(x=>(x.raidTier||x.raidSize)===key);
    }
    if(c&&teams.length&&s.gold>=G.expeditionCost(c)){
     const selected=teams.slice(0,G.dispatchSlots(c));
     const group=selected.map(({t,ms})=>({companyId:t.id,memberIds:ms.map(m=>m.id)}));
     let detail;
     if((budget==='field'||coach) && c.raidTier){
      const {lanes,phaseKeys}=require('./raid_strategies.js');
      const cmd=phaseKeys(G,c.enemy).map(k=>lanes[k]);
      group.forEach((o,j)=>Object.assign(o,{deployment:['center','left','right'][j],directive:cmd[0][j],
       plan:{rage:cmd[1][j],frenzy:cmd[2][j]}}));
      const members=selected.flatMap(u=>u.ms);
      detail={enemy:c.enemy,level:members.reduce((n,m)=>n+m.level,0)/members.length,
       target:G.raidRecommendation(c.enemy,50)[0].level,heads:members.length,year,tier:c.raidTier,gear:members.reduce((n,m)=>n+(m.equip.weapon?.tier||0)+(m.equip.armor?.tier||0),0)/(2*members.length),aides:selected.filter(u=>u.ms.some(m=>G.isAide(m,u.t)&&G.hasAideKit(m))).length};
     }
     if(expandedRules&&c.raidSize)group.forEach((o,j)=>{
      o.deployment=['center','left','right'][j];o.directive??=j?'screen':'rotate';
      if(!j)o.plan={...o.plan,priority:'part'};
     });
     if(expandedRules&&G.armySize(c)&&!c.raidSize)group.forEach((o,j)=>{
      o.deployment=['center','left','right'][j];o.plan={duty:['pin','escort','wing'][j],opening:'rush',decapitate:'pursue'};
     });
     if(G.dispatch(c.id,group)===true){
      if(detail)advances.push(detail);
      expedition+=G.expeditionCost(c);deployed=selected.map(u=>u.t);jobs++;worked=true;
      if(!G.instantContract(c))long++;
      reports();
     }
    }
   }
   if(go)for(const team of G.ownCompanies()){
    if(deployed.includes(team)||team.missionId||G.leader(team)?.status!=='idle'||s.over)continue;
    const ms=G.availableMembers(team).filter(m=>m.fatigue<80);
    if(!ms.includes(G.leader(team)))continue;
    const mean=ms.reduce((v,m)=>v+m.level,0)/ms.length;
    // Allow three stars only after completing a full year without a job.
    const idle=(adaptive || workerData?.retry) && year>1 && snapshots.at(-1)?.jobs===(snapshots.at(-2)?.jobs??0);
    const maxLevel=safe?Math.max(idle?3:2,Math.ceil(mean*.65)):Math.max(2,Math.ceil(mean)+1);
    const targets=s.contracts.filter(c=>!failedSeals.has(c.scourge+'/'+team.id)&&!c.operation&&!c.ruin&&!c.raidSize&&!c.boss&&!c.final&&
      (trial?.difficult(c)||c.size<=ms.length&&c.level<=maxLevel)&&(any||!!G.instantContract(c)!==longJob))
      .sort((a,b)=>safe&&(year<12||s.gold<1000||ms.length<4)?
       Number(G.instantContract(b))-Number(G.instantContract(a))||a.level-b.level||b.reward-a.reward:
       coach&&year>=6?
        (b.reward+20*b.level+40*Number(G.instantContract(b)))-(a.reward+20*a.level+40*Number(G.instantContract(a))):
        ready&&year>=10&&a.level<=5&&b.level<=5?b.reward-a.reward:a.level-b.level||b.reward-a.reward);
    if(trial && year>=8 && ms.length>=4 && s.gold>=Math.max(1000,3*G.paydayTotal()))
     targets.sort((a,b)=>trial.priority(b)-trial.priority(a)||(trial.difficult(a)&&trial.difficult(b)?b.level-a.level:0));
    for(const c of targets){
     const instant=G.instantContract(c);
     const risky=trial?.difficult(c);
     const party=risky?[G.leader(team),...ms.filter(m=>m!==G.leader(team)).slice(0,workerData.budget==='solo'?0:1)]:ms;
     const units=[{companyId:team.id,memberIds:party.map(m=>m.id)}];
     if(expandedRules&&G.armySize(c))units[0].plan={duty:'pin',opening:'rush',decapitate:'pursue'};
     // Only use the pre-deployment forecast available to players, never the result.
     if(risky && workerData.budget==='uphill' && G.forecast(G.muster(c,units)).band>2)continue;
     if(G.dispatch(c.id,units)){
      jobs++;worked=true;if(!instant)long++;if(team!==G.ownCompanies()[0])secondJobs++;
      reports();break;
     }
    }
   }
   finances(year);
   if(s.over)break;
   G.nextDay();turns++;
   if(season===1&&s.ledger.contest?.year===year){
    if(s.ledger.contest.enemy)metrics.claims++;
    if(s.ledger.contest.taken)metrics.taken++;
   }
   if(season===3&&expandedRules)for(const p of G.guildPosts())if(s.ledger.offices?.[p]?.year===s.day){
    const k=G.postKind(p);metrics.localYears[k]=(metrics.localYears[k]||0)+1;
   }
   assert.equal(s.day,year+Number(season===3));
   assert.equal(G.seasonIndex(),(season+1)%4);
   if(season===3){
    const a=s.annualReports[0];
    assert.equal(a.year,year);assert.equal(a.opening,opening);assert.equal(a.closing,s.gold);
    assert.equal(a.closing,a.opening+a.reward-a.payroll+a.other);
    reward+=a.reward;payroll+=a.payroll;fees+=a.rent||0;
   }
   finances(year);reports();
  }
  if(turns===4*year)assert.equal(reward,immediateGold+termGold);
  if(worked)readyYears++;
  if(workerData?.compare && year%10===0){
   const ms=s.mercs.filter(m=>m.companyId);
   checkpoints.push({year,level:ms.reduce((v,m)=>v+m.level,0)/(ms.length||1),heads:ms.length,training:s.facilities.training,staff:!!G.staffCurrent('trainer'),gold:s.gold});
  }
  // Cumulative manager purchases, excluding free arrivals and the starting roster.
  const costs=coach?.stats.fees||{};
  const scoutHires=coach?.stats.recruitLog.length??hires;
  snapshots.push({...(audit?{scoutHires,localHires,hireGold:(costs.recruits||0)+localHireGold,
   scoutGold:costs.scout||0,courseGold:costs.course||0,promotionGold:costs.promotion||0,
   gearGold:(costs.shop||0)+(costs.craft||0),gold:s.gold,posts:G.guildPosts().length,companies:G.ownCompanies().length,fallen:s.stats.fallen,leaders:G.ownCompanies().map(t=>G.leader(t)?.id||0)}:{}),year,firstSeal:s.calamityLog?.[0]?.day||null,net:s.gold-G.backPayTotal(),jobs,long,hires:scoutHires+localHires,retired,spent,low,arrears,negative,
   over:s.over||null,payroll,fees,reward,immediateGold,termGold,termWins,termReturns,expanded,secondJobs,turns,readyYears,roster:s.mercs.length});
 }
 return {mode,seed,fights,metrics:{...metrics,projects:expenses,officeYears:Object.values(metrics.localYears).reduce((a,b)=>a+b,0),
  generations:s.rivalry.teams.reduce((n,t)=>n+t.generation-1,0),titles:Object.values(s.ledger.people||{}).filter(a=>a.titles.length).length},trial:trial?.result(),...(workerData?.compare?{budget,expenses,counts,advances,checkpoints,development:coach?.stats}:{}),...(high?{events,training,craft,promotion,expedition,rank:G.rankIndex()}:{}),starter:ctx.STARTER_CAPTAINS[idx],snapshots};
}
function quantile(a,p){
 if(!a.length)return null;
 const i=(a.length-1)*p,j=Math.floor(i);
 return +(a[j]+(i-j)*(a[Math.ceil(i)]-a[j])).toFixed(1);
}
function summarize(mode,samples,y){
 const rows=samples.map(a=>a.snapshots[y-1]||a.snapshots.at(-1)),alive=rows.filter(a=>!a.over);
 const count=k=>rows.filter(a=>a[k]).length;
 const stat=(k,p=0.5)=>quantile(alive.map(a=>a[k]).sort((x,z)=>x-z),p);
 const encounters={};
 for(const sample of samples)for(const e of sample.events||[]){
   if(e.year>y)continue;
   const tally=encounters[e.kind]??={attempts:0,wins:0};
   tally.attempts++;tally.wins+=Number(e.win);
 }
 return {mode,y,...(samples[0].events?{encounters}:{}),n:rows.length,alive:alive.length,bankrupt:rows.filter(a=>a.over==='bankrupt').length,
  low:count('low'),negative:count('negative'),arrears:count('arrears'),expanded:count('expanded'),
  p10:stat('net',0.1),p90:stat('net',0.9),...Object.fromEntries(
  ['net','jobs','long','reward','immediateGold','termGold','termWins','termReturns','payroll','fees','spent','hires','retired','secondJobs','readyYears','roster'].map(k=>[k,stat(k)]))};
}
function csvRows({mode,seed,starter,snapshots}){
 return snapshots.map(r=>[mode,seed,starter,...Object.values(r)].join(','));
}
if(!isMainThread && workerData.compare){
 const {i,mode,years,budget}=workerData;
 if(workerData.audit){
  const {starter,fights,snapshots,events,checkpoints,advances,metrics}=play(i,mode,years,budget);
  parentPort.postMessage({i,policy:workerData.audit,starter,fights,snapshots,events,checkpoints,advances,metrics});
 }else if(['diplomacy','risk','solo','uphill'].includes(budget)){
  const pair=['fight','mediate'].map(policy=>{
   const {starter,snapshots,trial}=play(i,mode,years,'sustainable',policy);
   return {starter,...snapshots.at(-1),...trial};
  });
  assert.deepEqual(pair[0].first,pair[1].first);
  if(!pair[0].first)assert.deepEqual(pair[0],pair[1]);
  parentPort.postMessage({i,budget,fight:pair[0],mediate:pair[1]});
 }else{
  const {events,snapshots,expenses,counts,advances,checkpoints,development}=play(i,mode,years,budget);
  parentPort.postMessage({i,mode,budget,expenses,counts,advances,checkpoints,development,events,last:snapshots.at(-1)});
 }
}else if(isMainThread && process.argv[2]==='compare'){
 // --risk and --solo relax regular war selection and dispatch two members or just the captain.
 // compare 72 60 12 mixedReady --diplomacy pairs continued fighting with immediate mediation.
 // compare 36 60 16 mixedReady --training [--offset=36] runs paired AI trials.
 // --develop compares the initial aggressive policy against the same baseline.
 // --sustainable runs the policy that saves for expansion by itself.
 const n=+process.argv[3],years=+process.argv[4],workers=+process.argv[5];
 assert([n,years,workers].every(v=>Number.isSafeInteger(v)&&v>0)&&workers<=24);
 const offset=Number(process.argv.find(arg=>arg.startsWith('--offset='))?.slice(9)??0);
 assert(Number.isSafeInteger(offset)&&offset>=0);
 const configs={'--invest':['home','branches'],'--retry':['home','branches'],'--expansion':['home','branches'],'--audit':['home','branches'],'--uphill':['uphill'],'--solo':['solo'],'--risk':['risk'],'--diplomacy':['diplomacy'],'--training':['field','sustainable'],'--sustainable':['sustainable'],'--develop':['field','develop'],'--field':['field']};
 const legacyManager=process.argv.includes('--legacy-manager');
 const flags=process.argv.slice(7).filter(arg=>!arg.startsWith('--offset=') && arg!=='--legacy-manager'&&arg!=='--scale');
 assert(flags.length<=1&&flags.every(f=>Object.hasOwn(configs,f)));
 const budgets=configs[flags[0]]||['base','reserve','all'];
 const queue=[];
 for(let i=offset+1;i<=n+offset;i++)for(const mode of process.argv[6].split(',')){
  assert(focus.includes(mode));
  for(const budget of budgets)queue.push({compare:true,i,mode,years,scale:process.argv.includes('--scale'),legacyManager,...(['--audit','--expansion','--retry','--invest'].includes(flags[0])?{invest:flags[0]==='--invest',retry:flags[0]==='--retry',expansion:flags[0]!=='--audit',audit:budget,budget:'sustainable'}:{budget})});
 }
 function next(){
  if(!queue.length)return;
  new Worker(__filename,{workerData:queue.shift()}).once('message',row=>{console.log(JSON.stringify(row));next()});
 }
 for(let i=0;i<workers;i++)next();
}else if(!isMainThread){
 const {mode,n,years}=workerData;
 parentPort.postMessage(Array.from({length:n},(_,i)=>play(i+1,mode,years)));
}else{
 const requested=process.argv[2]||'all',n=Number(process.argv[3]||27),years=Number(process.argv[4]||40);
 assert.ok(Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(years)&&years>0);
 assert.ok(requested==='all'||requested==='high'||requested==='ready'||endgame.includes(requested)||modes.includes(requested));
 const selected=requested==='all'?modes:requested==='high'?endgame.slice(0,4):requested==='ready'?focus:[requested];
 const csv=new Map();
 for(const mode of selected){
  const worker=new Worker(__filename,{workerData:{mode,n,years}});
  worker.once('message',samples=>{
   if(process.argv.includes('--csv')){
    csv.set(mode,samples);
    if(csv.size===selected.length){
     console.log(['mode','seed','starter',...Object.keys(samples[0].snapshots[0])].join(','));
     for(const key of selected)for(const row of csv.get(key))console.log(csvRows(row).join('\n'));
    }
   }else if(process.argv.includes('--raw'))console.log(JSON.stringify(samples));
   else for(const y of new Set([5,10,20,30,40,50,years].filter(x=>x<=years)))
    console.log(JSON.stringify(summarize(mode,samples,y)));
  });
 }
}
