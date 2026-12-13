'use strict';
// Read-only observations of the game's actual v2 captain challenge table.
const vm=require('node:vm'),assert=require('node:assert/strict');
const {run}=require('../bot');
const [arm,lo0,hi0,mode='battle']=process.argv.slice(2),lo=+lo0,hi=+(hi0||lo0);
assert(['A0','hexer0'].includes(arm)&&['battle','roll'].includes(mode)&&Number.isInteger(lo)&&Number.isInteger(hi)&&lo>0&&hi>=lo);
const defKey=d=>[d.t,d.k??d.f??'',d.t==='standing'?(d.min==null?'max':'min'):'',
 d.min??d.max??d.v??d.days??d.d??''].filter(x=>x!=='').join(':');
function one(seed){
 let defs,phase,keys,live;
 const open={},caps={},missions=[],dispatches=[];
 let firstCalamity=null;
 const watched=new Set(['saintknight','hexer','pirateking']);
 const boards=[],offers=[],story=[],seenStory=new Set();
 const gamble={first:{},daily:[],rank:{}};
 const heads=(g,co)=>g.availableMembers(co).filter(m=>m.fatigue<80);
 function snapshot(g){return g.ownCompanies().filter(c=>!c.missionId).map(c=>[c.id,heads(g,c).map(m=>m.level)]);}
 function digest(c){return [c.id,c.level,c.reward,c.size??c.members??c.minParty??null,c.capStory?.key??null,c.capStory?.ch??null];}
 function board(g){
  const s=g.state,ref=g.boldStar?.()??g.rankIndex()+2;
  const refRank=g.rankIndex(),hist={};let eligible=0;
  const active=s.contracts.filter(c=>watched.has(c.capStory?.key)).map(digest);
  for(const c of s.contracts){
   hist[c.level]=(hist[c.level]??0)+1;
   if(c.level>=ref)eligible++;
  }
  boards.push([s.day,refRank,ref,eligible,hist,active,active.length?snapshot(g):null]);
  const track=s.track?.gambles??0;
  const x=gamble.rank[refRank]??={days:0,dry:0,hist:{}};
  x.days++;if(!eligible)x.dry++;
  for(const [star,n] of Object.entries(hist))x.hist[star]=(x.hist[star]??0)+n;
  gamble.daily.push([s.day,track]);
 }
 function collect(g){
  const s=g.state;
  if(firstCalamity===null&&(s.calamityDay||s.calamity))firstCalamity=s.calamityDay||s.day;
  const track=s.track?.gambles??0;
  for(const x of [2,3])if(track>=x)gamble.first[x]??=s.day;
  for(const c of s.contracts){
   if(!watched.has(c.capStory?.key)||seenStory.has(c.id))continue;
   seenStory.add(c.id);story.push([s.day,...digest(c)]);
  }
 }
 let gambleSent=0, gambleWon=0;
 const evaluate=(g,k,d)=>g.evalCond(d,k);
 function observe(g){
  live=g;
  collect(g);
  const s=g.state;
  for(const p of new Set(Object.values(phase)))if(s.phases[p]==='open'&&open[p]==null)open[p]=s.day;
  for(const k of keys){
   const cs=s.captains[k],b=caps[k],cur=defs[k].conds.map(d=>evaluate(g,k,d)), opened=cs.open??null;
   if(opened!==null&&b.open!==opened){
    b.opens.push(opened);b.open=opened;
    b.atOpen=cur.map(x=>!!x.ok);b.first=cur.map(()=>null);
    b.firstAfterOpen=cur.map(()=>null);
    if(k==="bard"){b.mercsAtOpen=s.mercs.length;b.mercsOnDeadline=null;b.mercsAtExpiry=null;}
   }
   cur.forEach((x,i)=>{
    const d=defs[k].conds[i];
    if(x.ok&&b.first[i]===null&&(d.t!=='window'||opened!==null))b.first[i]=s.day;
    if(x.ok&&b.firstAfterOpen[i]===null&&opened!==null)b.firstAfterOpen[i]=s.day-opened;
   });
   const conds=defs[k].conds;
   const unmet=cur.flatMap((x,i)=>x.ok?[]:[{key:defKey(conds[i]),text:x.text,dead:!!x.dead}]);
   if(k==='bard'&&opened!==null&&b.deadline===s.day)b.mercsOnDeadline=s.mercs.length;
   if(b.last!==cs.status){
    b.events.push([s.day,cs.status]);
    if(cs.status==='foe')b.foeSeen=true;
    if(b.last==='foe'&&cs.status==='challenge')b.foeReturned=true;
    if(cs.status==='lost'){
     b.why=cs.why??null;b.lostUnmet=unmet;
     if(k==='bard'&&cur.some(x=>x.dead)&&b.deadline!==null&&s.day>b.deadline)b.mercsAtExpiry=s.mercs.length;
     // cs.why is the game's first-dead reason; count window as the actual reason, not just a coincident unmet condition.
     b.windowLoss=cur.findIndex(x=>x.dead)===conds.findIndex(d=>d.t==='window')&&conds.some(d=>d.t==='window');
    }
    b.last=cs.status;
   }
   if(b.impossible===null&&!['joined','pursuing'].includes(cs.status)&&cur.some((x,i)=>['standing','alive'].includes(conds[i].t)&&!x.ok&&x.dead))b.impossible=s.day;
   if(cs.status==='challenge')b.endUnmet=unmet;
   b.deadline=opened===null?null:(conds.find(d=>d.t==='window')?.d!=null?opened+conds.find(d=>d.t==='window').d:null);
  }
 }
 const r=run(seed,365,'default',{
  resolve:mode,shadow:false,
  onStart(g,ctx){
   defs=vm.runInContext('CAPTAIN_CHALLENGES',ctx);
   phase=Object.fromEntries(vm.runInContext('CAPTAIN_PHASES',ctx).flatMap(x=>x.list.map(k=>[k,x.key])));
   keys=Object.keys(phase);assert.equal(keys.length,24);
   keys.forEach(k=>{
    assert(Number.isInteger(defs[k].tier)&&defs[k].tier>=1&&defs[k].tier<=4);
    caps[k]={last:null,events:[],first:defs[k].conds.map(()=>null),firstAfterOpen:defs[k].conds.map(()=>null),atOpen:null,
     impossible:null,open:null,opens:[],foeSeen:false,foeReturned:false,deadline:null,windowLoss:false,endUnmet:[],lostUnmet:[]};
   });
   if(arm==='hexer0'){
    const d=defs.hexer.conds.find(x=>x.t==='standing'&&x.f==='cities');
    assert.equal(d.min,5);
    d.min=require('./d13-drafts.json').recruit.hexer.cities;
   }
   const check=g.checkCaptains;
   g.checkCaptains=function(...args){observe(this);const result=check.apply(this,args);observe(this);return result;};
   if(typeof g.tbRestoreCaptain==='function'){
    const restore=g.tbRestoreCaptain;
    g.tbRestoreCaptain=function(...args){observe(this);const result=restore.apply(this,args);observe(this);return result;};
   }
   const dispatch=g.dispatch;
   g.dispatch=function(id,units,...rest){
    const quest=this.state.contracts.find(x=>x.id===id);
    const count=this.state.missions.length;
    const result=dispatch.call(this,id,units,...rest);
    if(this.state.missions.length>count){
     const mission=this.state.missions.at(-1);
     dispatches.push([this.state.day,...digest(quest??mission.contract),units.map(u=>[u.companyId,u.memberIds?.map(i=>this.state.mercs.find(x=>x.id===i)?.level)??null]),mission.refStar??null]);
     if(mode==='roll'&&mission.chance<0.4)gambleSent++;
    }
    return result;
   };
   observe(g);
  },
  onDay(g){observe(g);board(g);},
  onOffer(c,units,ch,g){
   if(mode==='roll'&&watched.has(c.capStory?.key))offers.push([g.state.day,...digest(c),ch,'roll',snapshot(g)]);
  },
  onBattleOffer(c,units,spec,e,g){
   if(watched.has(c.capStory?.key))offers.push([g.state.day,...digest(c),e.R,e.band,snapshot(g)]);
  },
  onReport(r,g){
   observe(g);
   if(r.quest.capStory)missions.push([g.state.day,r.quest.capStory.key,r.quest.capStory.ch,r.outcome]);
  }
 });
 observe(live);
 gambleWon=live.state.track?.gambles??0;
 return {seed,arm,mode,firstCalamity,story,boards,offers,gamble,dispatches,gambleSent,gambleWon,r,endDay:r.day,open,caps,missions,phase,
  tiers:Object.fromEntries(keys.map(k=>[k,defs[k].tier])),
  conditions:Object.fromEntries(keys.map(k=>[k,defs[k].conds.map(defKey)]))};
}
for(let s=lo;s<=hi;s++)console.log(JSON.stringify(one(s)));
