'use strict';
// Management policy for economy_balance. Only public game actions spend gold or change the roster.
module.exports=function development(G,globalData,safe){
 const s=G.state,stats={fees:{},recruitLog:[],veterans:[],trainerYears:0,tutorYears:0,classes:0,students:0,gear:0};
 const keep=()=>{
  if(!safe)return Math.max(180,2*G.paydayTotal());
  const due=G.paydayTotal();
  const fund=G.ownCompanies().length<3 ? G.companyCost()+
   (G.maxCompanies()<=G.ownCompanies().length?G.facilityCost('barracks'):0) : 0;
  return Math.max(350,3*due)+fund;
 };
 function spend(k,action){
  const gold=s.gold;
  action();
  if(s.gold<gold)stats.fees[k]=(stats.fees[k]||0)+gold-s.gold;
 }
 const active=()=>s.mercs.filter(m=>m.companyId&&m.status==='idle');
 function annual(){
  if(!s.ledger.path)G.chooseGuildPath('academy');
  if(s.gold>=keep()+120)spend('academy',()=>G.studyCourse('academy',1));
  for(const [key,n] of [['training',4],['tavern',3],['board',2],['training',5],['dorm',3],['tavern',5],['forge',5],['board',5],['dorm',5]]){
   if(s.facilities[key]>=n)continue;
   if(s.gold>=keep()+G.facilityCost(key))spend(key,()=>G.upgrade(key));
   break;
  }
  const p=G.guildPosts()[0];
  if(s.facilities.training>=4&&s.gold>=keep()+400+G.postPrice(p,'drill'))
   spend('drill',()=>G.upgradePost(p,'drill'));
  if(s.facilities.training && (G.staffCurrent('trainer')?.g??-1)<2){
   const c=G.staffCards().filter(c=>c.role==='trainer'&&G.staffCardUp(c)).sort((a,b)=>G.staffBand(b).hi-G.staffBand(a).hi)[0];
   if(c){
    if(!c.known&&G.staffCurrent('trainer')&&s.gold>=keep()+G.staffInspectCost(c))spend('inspect',()=>G.staffInspect(c.key));
    if(G.staffBand(c).lo>(G.staffCurrent('trainer')?.g??-1)&&s.gold>=keep()+G.staffAsk(c))
     spend('trainer',()=>G.scoutHireStaff(c.key));
   }
  }
  if(G.staffCurrent('trainer'))stats.trainerYears++;
  if(G.retiredTutors().length)stats.tutorYears++;
  const want=G.ownCompanies().length*5+2;
  if((s.mercs.length<want||!G.staffCurrent('trainer'))&&(!safe||s.day>=6&&s.day%2===0)&&!G.scoutSendBlock('home')&&s.gold>=keep()+G.scoutSendCost('home'))
   spend('scout',()=>G.scoutSend('home'));
 }
 function roster(){
  for(const t of G.ownCompanies().filter(t=>!t.missionId)){
   if(!G.captainOf(t)){
    const captain=G.reserve().find(m=>G.isCaptain(m)&&m.status==='idle');
    if(captain)G.assign(captain.id,t.id);
    else{
     const aide=G.aideOf(t);
     if(aide&&!G.officerBlock(aide,true))G.advanceOfficer(aide.id,true);
    }
   }
   const officer=G.members(t).filter(m=>!G.officerBlock(m,false)).sort((a,b)=>b.level-a.level)[0];
   if(officer)G.advanceOfficer(officer.id);
   while(G.members(t).length<5){
    const list=G.members(t);
    const role=m=>m.cls==='cleric'&&!list.some(x=>x.cls==='cleric')?6:m.cls==='warrior'&&!list.some(x=>x.cls==='warrior')?3:0;
    const spare=G.reserve().filter(m=>m.status==='idle'&&!G.isCaptain(m)&&!G.slotProblem(m,t))
     .sort((a,b)=>b.level+role(b)-a.level-role(a))[0];
    if(!spare)break;
    G.assign(spare.id,t.id);
    if(spare.companyId!==t.id)break;
   }
  }
 }
 function recruit(){
  roster();
  for(let i=0;i<3&&G.bedsUsed()<G.capacity();i++){
   const gap=G.ownCompanies().some(t=>G.members(t).length<5);
   if(!gap&&G.reserve().length>=2)break;
   const score=p=>p.level*4+G.prospectBand(p).lo+(p.cls==='cleric'?2:0)-G.prospectAsk(p)/150;
   const p=G.scoutState().list.filter(p=>(gap||p.src==='send')&&s.gold>=G.prospectAsk(p)+(gap?G.paydayTotal()*(safe?2:1):keep()+450))
    .sort((a,b)=>score(b)-score(a))[0];
   if(!p)break;
   const count=s.mercs.length;
   spend('recruits',()=>G.scoutHire(p.key));
   if(count===s.mercs.length)break;
   const hire=s.mercs.at(-1);
   const target=Math.max(0,...G.retiredTutors().map(t=>t.level||0));
   stats.recruitLog.push({id:hire.id,year:s.day,source:p.src,level:p.level,target,tuition:G.apprenticeBonus(hire,'training')});
   if(p.src==='send')stats.veterans.push(p.level);
   roster();
  }
 }
 function equip(stockOnly=false){
  const members=active().sort((a,b)=>b.level-a.level);
  const value=(m,it)=>{
   if(!it)return 0;
   const b=it.bonus,main=({mage:'int',cleric:'int',rogue:'dex',archer:'dex'})[m.cls]||'str';
   return (b[main]||0)+(b.hp||0)/4+it.tier*.6;
  };
  const gain=(m,it)=>value(m,it)-value(m,m.equip[it.slot]);
  for(const m of members)for(const slot of ['weapon','armor','trinket']){
   const it=s.inventory.filter(x=>x.slot===slot&&gain(m,x)>0).sort((a,b)=>value(m,b)-value(m,a))[0];
   if(it){G.equip(m.id,it.id);stats.gear++;}
  }
  if(stockOnly)return;
  const floor=keep()+(s.facilities.training>=4?400:100);
  for(let i=0;i<2;i++){
   const best=s.shop.filter(it=>s.gold>=floor+G.shopPrice(it)).flatMap(it=>members.map(m=>({it,m,g:gain(m,it)})))
    .filter(x=>x.g>=1).sort((a,b)=>b.g-a.g)[0];
   if(!best)break;
   spend('shop',()=>G.buy(best.it.id));G.equip(best.m.id,best.it.id);
  }
  if(s.facilities.forge>=5&&s.gold>=floor+2600){
   const m=members.find(m=>(m.equip.weapon?.tier??0)<4);
   if(m)spend('craft',()=>{
    const it=G.commissionItem(({warrior:'sword',archer:'bow',mage:'staff',cleric:'mace',rogue:'dagger'})[m.cls]||'sword');
    if(it&&gain(m,it)>0)G.equip(m.id,it.id);
   });
  }
 }
 function season(n){
  if(n===0)for(const r of stats.recruitLog){
   const years=s.day-r.year;
   if(r.target<=r.level||years<=0||r.caught)continue;
   const m=s.mercs.find(x=>x.id===r.id);
   if(!m)continue;
   if(years===5)r.level5=m.level;
   if(m.level>=r.target)r.caught=years;
  }
  roster();
  for(const m of active()){
   if(G.canPromote(m)&&s.gold>=keep()+G.promoteCost(1))spend('promotion',()=>G.promote(m.id,globalData.PROMOTIONS[m.cls][0].key));
   if(G.canMaster(m)&&s.gold>=keep()+G.promoteCost(2))spend('promotion',()=>G.promoteMaster(m.id,globalData.MASTERS[m.adv][0].key));
  }
  const count=G.advancedCourse().length;
  if(count&&(count>=s.mercs.length*.7||n===3)&&s.gold>=keep()+400){
   spend('course',()=>{if(G.runCourse()){stats.classes++;stats.students+=count;}});
  }
 }
 return {annual,recruit,equip,season,stats};
};
