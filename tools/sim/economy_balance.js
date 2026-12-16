'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('./bot.js'), script=makeScript(['battle.js']);
function play(seed,mode,years){
 const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),localStorage:{getItem(){return null},setItem(){},removeItem(){}}});
 script.runInContext(ctx);
 const G=ctx.Game;
 G.yearTurns=true; G.newGame('battle');
 const idx=(seed-1)%ctx.STARTER_CAPTAINS.length;
 G.chooseStarter(ctx.STARTER_CAPTAINS[idx]);
 const s=G.state;
 assert.equal(s.gold,450);
 let long=0,jobs=0,hires=0,retired=0,low=0,spent=0;
 const snapshots={};
 for(let year=1;year<=years&&!s.over;year++){
  s.pendingReports.length=0;
  const co=G.ownCompanies()[0],managed=['active','post','late','mixed'].includes(mode);
  if(managed){
   const stock=s.gold;
   const applicant=G.scoutState().list.slice().sort((a,b)=>G.prospectAsk(a)-G.prospectAsk(b))[0];
   if(mode==='post' || year>=5){
    const p=G.estateSites()[0];
    if(s.gold>= (year===1?160:240)+2*G.paydayTotal()) G.buildEstate(p,'post');
   }
   if(s.ledger.era.crisis) G.relief();
   if(s.ledger.era.petition) G.signCharter('charter');
   const old=s.mercs.find(m=>G.isOrdinaryUnit(m)&&G.ageOf(m)>=50&&!G.retirementBlock(m));
   if(old && s.gold>150 && applicant && G.prospectAsk(applicant)<s.gold-50)
    retired+=+G.retire(old.id);
   if(co && s.mercs.length<5){
    const kin=s.ledger.era.families.find(h=>!h.joined&&s.day-h.born>=18);
    const r=applicant;
    const size=s.mercs.length;
    if(kin && s.gold>=60+G.paydayTotal()) G.recruitKin(kin.id);
    else if(r && s.gold>=G.prospectAsk(r)+G.paydayTotal()) G.scoutHire(r.key);
    if(s.mercs.length>size){hires++;G.assign(s.mercs.at(-1).id,co.id);}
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
   spent+=stock-s.gold;
  }
  const longJob=mode==='mixed' && year%3===0;
  const limit=mode==='idle'||mode==='post'||(mode==='late'&&year<=6)?0:mode==='light'||longJob?1:2;
  if(limit && co && G.leader(co)?.status==='idle'){
   let n=0;
   const targets=s.contracts.filter(c=>!!G.instantContract(c)!==longJob&&!c.operation&&!c.ruin&&!c.boss).sort((a,b)=>a.level-b.level||b.reward-a.reward);
   for(const c of targets){
    const ms=G.availableMembers(co);
    if(c.size>ms.length||c.level>Math.max(2,Math.ceil(ms.reduce((v,m)=>v+m.level,0)/ms.length)+1))continue;
    if(G.dispatch(c.id,[{companyId:co.id,memberIds:ms.map(m=>m.id)}])){
     jobs++;if(longJob)long++;if(++n>=limit||s.over) break;
    }
   }
  }
  if(!s.over) assert.ok(G.dayRun());
  assert.ok(Number.isFinite(s.gold));
  assert.equal(s.day,year+1);
  if(!low && (s.gold<G.paydayTotal()||G.backPayTotal()))low=year;
  if([5,10,20,30,40,years].includes(year)||s.over)
   snapshots[year]={net:s.gold-G.backPayTotal(),jobs,long,hires,retired,spent,low,over:s.over||null};
 }
 return snapshots;
}
const median=a=>{a.sort((x,y)=>x-y);const i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
function run(mode,n,years){
 const samples=Array.from({length:n},(_,i)=>play(i+1,mode,years));
 for(const y of [5,10,20,30,40].filter(y=>y<=years)){
  const rows=samples.map(a=>a[y]||Object.values(a).at(-1)),alive=rows.filter(a=>!a.over);
  const med=k=>alive.length?median(alive.map(a=>a[k])):null;
  console.log(mode,y,JSON.stringify({n,low:rows.filter(a=>a.low).length,bankrupt:rows.filter(a=>a.over==='bankrupt').length,alive:alive.length,net:med('net'),long:med('long'),jobs:med('jobs'),retired:med('retired'),hires:med('hires'),spent:med('spent')}));
 }
}
const modes=['idle','post','light','active','late','mixed'];
const requested=process.argv[2]||'all', count=Number(process.argv[3]||27);
assert.ok(Number.isInteger(count)&&count>0);
assert.ok(requested==='all'||modes.includes(requested));
for(const mode of modes) if(requested==='all'||mode===requested) run(mode,count,40);
