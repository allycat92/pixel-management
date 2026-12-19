'use strict';
// node tools/sim/corps_balance.js [seeds] [years] [first seed] [--fixed] [--neglect] [--world] [--director=mixed|founder|family|retired|active] [--educate] [--cover] [--early]  // --fixed continues after ten full years
const {Worker,isMainThread,workerData}=require('node:worker_threads');
if(isMainThread){
 const policy=process.argv.find(x=>x.startsWith('--director='))?.split('=')[1];
 const cover=process.argv.includes('--cover');
 if(cover&&policy!=='active')throw Error('--cover requires --director=active');
 const early=process.argv.includes('--early');
 if(early&&(!cover||!process.argv.includes('--educate')))throw Error('--early requires --cover and --educate');
 const options={world:process.argv.includes('--world'),policy,early,cover,educate:process.argv.includes('--educate'),years:+(process.argv[3]||130),neglect:process.argv.includes('--neglect'),fixed:process.argv.includes('--fixed')};
 for(let i=0;i<+(process.argv[2]||4);i++)
  new Worker(__filename,{argv:process.argv.slice(2),workerData:{...options,seed:i+Number(process.argv[4]||1)}});
}else run(workerData);
function run({world,seed,years,fixed,neglect,policy,educate,cover,early}){
 if(policy&&!['mixed','founder','family','retired','active'].includes(policy))throw Error('Unknown director policy');
 const assert=require('node:assert/strict'),{G,s,ctx}=require('./seal_timing.js')(seed,policy?'officer':null);
 assert.equal(s.gold,450);assert.equal(s.accounts.opening,450);
 // No browser persistence or rendering. Game randomness, bills and combat remain live.
 G.save=()=>true;G.emit=()=>{};
 const coach=require('./development.js')(G,ctx,true);
 const probe=world?require('./world_probe')(G,seed,neglect):null;
 let defenses=0,works=0,active=0,streak=0,peak=0,first=0,full=0,best=0,jobs=0;
 function reports(){
  while(s.pendingReports.length){
   const r=s.pendingReports.shift();
   if(r.quest)jobs++;
   if(r.special==='dialog'&&r.choice)G.applyChoice(r.choice.hero,r.choice.ch,0);
   if(r.special==='tbChoice')G.tiebreakReward(r.hero,G.tbBranches(r.hero)[0]);
   if(r.special==='cultOath'&&!s.oath&&!s.over&&G.oathSeals().length){
    s.reportSlot={item:r};try{G.answerOath(null)}finally{s.reportSlot=null}
   }
  }
 }
 const own=()=>G.ownCompanies(),reserve=()=>Math.max(200,G.paydayTotal()*3);
 // Without lessons, remember the same preferred captain but only nominate on transfer day.
 let shortlist;
 const vacancies=new Map();
 const finalMode=process.argv.find(x=>x.startsWith('--final-replay='))?.split('=')[1];
 const capture=process.argv.includes('--final-snap');
 if(finalMode||capture)assert.ok(world&&!neglect&&policy==='mixed'&&educate&&fixed);
 const finale=finalMode?require('./final_probe').replay(G,ctx,seed,finalMode):null;
 for(let year=finale?.year||1;year<=years&&!s.over;year++){
  if(capture&&s.calamity&&s.calamityLog?.at(-1)?.day===year&&require('./final_probe').snapshot(G,ctx,seed,year))return;
  const opening=s.gold;
  finale?.front();probe?.begin(year);
  reports();
  let succession=null,delayed=false;
  const recovered=[];
  if(['family','retired','active'].includes(policy)){
   const d=G.director(),tenure=s.day-d.since;
   const term=early?10:20;
   const ageLimit=early?40:50;
   const preferred=policy==='active'&&!educate?shortlist:d.heir;
   const options=G.directorCandidates().filter(c=>{
    if(policy==='family')return c.id==='family';
    if(policy==='retired')return c.route==='은퇴자';
    // Begin up to ten years before the planned handover.
    if(tenure<term-10||c.route!=='현역 대장'||!c.company||c.age>=ageLimit)return false;
    if(c.id===preferred)return true;
    const expected=c.age+Math.max(term-tenure,6);
    return c.age<=40&&expected>=35&&expected<ageLimit&&!c.away;
   });
   const pick=options.find(c=>c.id===preferred)||options.sort((a,b)=>
     (policy==='active'?Math.abs(a.age-30)-Math.abs(b.age-30):0)||b.level-a.level||b.quests-a.quests)[0];
   if(policy==='active'&&!educate)shortlist=pick?.id;
   if(pick&&(educate||(tenure>=term&&!pick.block&&pick.age>=20))){
    if(d.heir!==pick.id)assert.ok(G.nameDirectorHeir(pick.id));
    const c=G.directorSuccessor(pick.id);
    if(tenure>=term&&!c.block&&c.age>=20&&(!educate||c.trained>=6||(policy==='retired'&&c.age===69))){
     const team=policy==='active'?own().find(t=>G.leader(t)?.id===c.member):null;
     if(policy==='active')assert.ok(team);
     let deputy,source;
     if(cover){
      // A vacant company cannot field its aide to earn the missing promotion runs.
      deputy=G.reserve().find(m=>G.isCaptain(m)&&m.status==='idle');
      if(deputy)source='reserve';
      else{
       deputy=[team,...own().filter(t=>t!==team&&G.leader(t))].map(t=>G.aideOf(t))
        .find(m=>m&&!G.officerBlock(m,true));
       if(deputy)source=deputy.companyId===team.id?'local':'transfer';
      }
      delayed=!deputy;
     }
     if(!delayed){
      succession={age:c.age,trained:c.trained,grade:c.grade,wear:c.wear,team:team?.id,origin:c.origin,source};
      assert.ok(G.handoverDirector(c.id));
      shortlist=undefined;
      if(team){
       assert.ok(!G.captainOf(team));
       vacancies.set(team.id,{year,leader:null,full:null});
       if(cover){
        if(!G.isCaptain(deputy))assert.ok(G.advanceOfficer(deputy.id,true));
        if(deputy.companyId!==team.id)G.assign(deputy.id,team.id);
        assert.equal(G.leader(team),deputy);
       }
      }
     }
    }
   }
  }
  // Wait for a retiree instead of vacating a field command.
  if(policy==='mixed'&&(educate||s.day-G.director().since>=20)){
   const internal=G.director().generation%2===0;
   const options=G.directorCandidates().filter(c=>internal?c.route==='은퇴자':c.id==='family');
   const pick=options.find(c=>c.id===G.director().heir)||options.sort((a,b)=>b.level-a.level||b.quests-a.quests)[0];
   if(pick){
    if(G.director().heir!==pick.id)assert.ok(G.nameDirectorHeir(pick.id));
    const c=G.directorSuccessor(pick.id);
    if(s.day-G.director().since>=20&&(!educate||c.trained>=3||c.age===69))assert.ok(G.handoverDirector(pick.id));
   }
  }
  if(s.ledger.era.crisis)G.relief();
  if(s.ledger.era.petition)G.signCharter('charter');
  if(year>=5&&s.gold>reserve()+1300){const p=G.estateSites()[0];if(p)G.buildEstate(p,'post');}
  const old=s.mercs.find(m=>!G.isCaptain(m)&&G.isOrdinaryUnit(m)&&G.ageOf(m)>=65&&!G.retirementBlock(m));
  if(old&&s.gold>reserve()+800)G.retire(old.id);
  coach.recruit();
  // Prioritize front supply each spring while keeping three payrolls in reserve.
  if(!probe&&!neglect)for(const l of G.supplyLines())if(!l.paid&&s.gold>=s.frontSupply.cost+reserve())G.supplyFront(l.p);
  for(const t of own()){
   if(own().length>=20||own().some(c=>!G.leader(c)||G.members(c).length<4))break;
   const a=G.aideOf(t),more=G.maxCompanies()<=own().length;
   if(!a||G.officerBlock(a,true)||s.gold<reserve()+G.companyCost()+(more?G.facilityCost('barracks'):0)+(own().length<3?180:800))continue;
   if(more)G.upgrade('barracks');
   assert.ok(G.advanceOfficer(a.id,true));
   const c=G.createCompany();assert.ok(c);G.assign(a.id,c.id);assert.equal(G.leader(c),a);
   break;
  }
  if(own().length>=2||s.gold>1800)coach.annual();
  if(own().length>G.guildPosts().length){
   const p=Object.keys(s.provinces).filter(p=>G.canBranch(p)&&!G.isCalamity(G.owner(p)))
    .sort((a,b)=>Number(G.postKind(b)==='coast')-Number(G.postKind(a)==='coast')||G.branchCost(a)-G.branchCost(b))[0];
   if(p&&s.gold>=reserve()+G.branchCost(p)+300)G.buildBranch(p);
  }
  const posts=G.guildPosts();
  for(const [i,t] of own().entries()){
   const p=posts[i];if(!p)continue;
   if(G.stationOf(t)!==p&&!G.stationBlock(t,p))G.stationCompany(t.id,p);
   if(G.stationOf(t)!==p)continue;
   if(s.gold>reserve()+G.postPrice(p,'desk')&&G.postLevel(p,'desk')<3)G.upgradePost(p,'desk');
   const chief=G.leader(t);
   if(chief?.status==='idle'){
    if(G.office(p).id!==chief.id)G.appointPost(p,chief.id,'local');
    if(G.office(p).commander!==chief.id)G.delegatePost(p,chief.id);
    if(s.mercs.length<own().length*5+2&&s.gold>=reserve()+520&&['capital','coast'].includes(G.postKind(p)))G.localOrder(p);
   }
  }
  coach.recruit();if(s.gold>reserve()+1200||year<5)coach.equip(!!finale);
  let order='';
  if(policy&&s.gold>=reserve()+700){
   const p=G.supplyLines().find(l=>l.paid&&s.provinces[l.p].control<=80)?.p;
   const key=p?'reinforce':s.mercs.filter(m=>m.morale<45).length>=3?'award':'train';
   if(G.directorOrder(key,p))order=key;
  }
  for(let season=0;season<4&&!s.over;season++){
   if(own().length>=2||s.gold>1800)coach.season(season);else coach.recruit();
   // Count seasons lost before dispatch, after the ordinary recruitment and promotion pass.
   for(const [id,gap] of vacancies){
    const t=G.company(id),elapsed=4*(year-gap.year)+season;
    if(t&&G.captainOf(t)){
     gap.leader??=elapsed;
     if(G.members(t).length===5){
      recovered.push({...gap,full:elapsed});
      vacancies.delete(id);
     }
    }
   }
   if(!season&&s.levy&&s.gold>reserve()+500)for(const r of s.levy.rows)if(s.gold>reserve()+500)G.persuadeHouse(r.name);
   probe?.seasonal(season);
   finale?.send();
   if(season===0&&s.calamitySeal&&s.calamity)G.postSeal(s.calamitySeal.by);
   for(const t of own()){
    if(t.missionId||s.over)continue;
    const ms=G.availableMembers(t).filter(m=>m.fatigue<80);
    if(!ms.includes(G.leader(t)))continue;
    const max=Math.max(year>3?3:2,Math.ceil(ms.reduce((n,m)=>n+m.level,0)/ms.length*.65));
    if(ms.length>=4&&s.gold>reserve()&&s.calamity){
     const task=s.contracts.find(c=>c.sealTask);
     const line=s.invasion?.lines.find(l=>G.invasionValid(l)&&l.sent<l.slots);
     const card=task||(line&&G.postDefense(line.p));
     if(card&&G.dispatch(card.id,[{companyId:t.id,memberIds:ms.map(m=>m.id)}])===true){
      if(card.sealTask)works++;else defenses++;
      reports();continue;
     }
    }
    if(probe?.act(t,ms,max)){reports();continue;}
    const targets=s.contracts.filter(c=>(probe?.stance!=='peace'||!c.war)&&!c.worldJob&&G.canDeployFrom(t,c)&&!c.operation&&!c.raidSize&&!c.feudId&&!c.ruin&&!c.final&&!c.scourge&&!c.boss&&!c.sealTask&&!c.invasion&&c.size<=ms.length&&c.level<=max&& !G.armySize(c))
      .sort((a,b)=>probe?.stance==='war'&&!!a.war!==!!b.war?Number(!!b.war)-Number(!!a.war):year<10||s.gold<1000?Number(G.instantContract(b))-Number(G.instantContract(a))||a.level-b.level:b.reward-a.reward);
    for(const c of targets)if(G.dispatch(c.id,[{companyId:t.id,memberIds:ms.map(m=>m.id)}])===true){reports();break;}
   }
   probe?.beforeAdvance(season);
   finale?.check();
   G.advanceTurn();finale?.check();reports();
  }
  const a=s.annualReports[0];if(a?.year!==year){assert.ok(s.over);break;}
  assert.equal(a.opening,opening);assert.equal(a.closing,s.gold);assert.equal(a.closing,a.opening+a.reward-a.payroll+a.other);
  probe?.finish(a);
  const n=own().length,manned=own().filter(t=>G.leader(t)&&G.members(t).length===5).length;
  peak=Math.max(peak,manned);
  if(n===20&&!first)first=year;
  if(manned===20&&!full)full=year;
  active=n===20&&!G.backPayTotal()?active+1:0;
  streak=manned===20&&!G.backPayTotal()?streak+1:0;best=Math.max(best,streak);
  const done=!!s.over||year===years||(!fixed&&best>=10);
  const d=G.director();
  const director=d?{policy,early,cover,delayed,succession,recovered,open:[...vacancies.values()],gen:d.generation,grade:d.grade,age:s.day-d.born,wear:d.wear,credit:d.credit,education:d.lessons[d.heir]?.years||0,route:d.route||'창립',skills:d.skills,traits:d.traits,order,orderCost:a.director||0}:{};
  if(!probe&&(fixed||done||year%10===0||year===first||year===full))console.log(JSON.stringify({seed,year,...director,supply:a.supply||0,occupied:s.calamity?G.provincesOf(s.calamity).length:0,n,manned,peak,first,full,active,best,gold:s.gold,arrears:G.backPayTotal(),roster:s.mercs.length,jobs,works,defenses,auto:posts.reduce((n,p)=>n+(G.office(p).autoJobs||0),0),posts:posts.length,ending:s.over,seal:s.calamityLog?.[0]?.day,reward:a.reward,payroll:a.payroll,net:s.gold-opening,admin:a.admin||0,discount:a.discount||0,done}));
  if(done)break;
 }
 if(finale)finale.end();else probe?.end();
}
