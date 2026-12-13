'use strict';
// Erden / battle mode, measuring existing Game methods in an isolated bot VM.
const vm=require('node:vm'),assert=require('node:assert/strict');
const {run}=require('../bot'),draft=require('./d8-challenges.json');
const arms=['A0','A1','A1b','A0s','A2','A2v','A3','identity'];
const [arm,lo0,hi0]=process.argv.slice(2),lo=+lo0,hi=+(hi0||lo0);
assert(arms.includes(arm)&&Number.isInteger(lo)&&lo>=1&&hi>=lo);
const chase=['A1','A1b','A2','A2v','A3'].includes(arm);
const proposed=['A0s','A2','A2v','A3'].includes(arm);
const usePolicy=arm==='A3';
function one(seed){
 let originals,defs,phase,keys,factions,live;
 const open={},caps={},audit=[],missions=[],campaign=[0,0],trackMax={},force=[],attempt={n:0,last:-Infinity,firstWin:null,fail:0};
 const logLost=(g,k,y)=>{
  const curr=evals(g,k);
  y.why=g.state.captains[k].why??null;
  y.lostUnmet=curr.flatMap((r,i)=>r.ok?[]:[{key:defKey(defs[k].conds[i]),text:r.text}]);
 };
 const defKey=d=>[d.t,d.k??d.f??'',d.min??d.max??d.v??d.days??''].filter(x=>x!=='').join(':');
 const evaluate=(g,k,d)=>{
  const s=g.state;
  if(d.t!=='window')return g.evalCond(d);
  const deadline=(open[phase[k]]??s.day)+d.v;
  return {ok:s.day<=deadline,dead:s.day>deadline,text:`공개 후 ${d.v}일 안에 (기한 ${deadline}일, 현재 ${s.day}일)`};
 };
 const evals=(g,k)=>defs[k].conds.map(d=>evaluate(g,k,d));
 function see(g){
  live=g;
  const s=g.state;
  for(const [k,v] of Object.entries(s.track??{}))
    if(typeof v==='number')trackMax[k]=Math.max(trackMax[k]??0,v);
  for(const k of keys){
   const cs=s.captains[k], b=caps[k], cur=evals(g,k);
   if(b.last!==cs.status){
    b.events.push([s.day,cs.status]);
    if(cs.status==='lost')logLost(g,k,b);
    b.last=cs.status;
   }
   cur.forEach((r,i)=>{
    if(r.ok&&b.first[i]===null&&(defs[k].conds[i].t!=='window'||open[phase[k]]!=null))b.first[i]=s.day;
   });
   if(b.atOpen===null&&open[phase[k]]!=null){
    b.atOpen=cur.map(r=>r.ok);
    b.expiredAtOpen=defs[k].conds.some(x=>x.t==='dayMax'&&x.v<open[phase[k]]);
   }
   if(b.impossible===null&&cs.status!=='joined'&&cs.status!=='pursuing')
    for(let i=0;i<cur.length;i++){
     const d=defs[k].conds[i];
     if(['standing','alive'].includes(d.t)&&cur[i].dead&&!cur[i].ok){b.impossible=s.day;break;}
    }
  }
 }
 function goals(g){
  const s=g.state;
  const matches=(d)=>{
   if(d.t==='stat'){
    if(['hardStreak','gambles'].includes(d.k))return [0,(c,b)=>b===2];
    if(d.k==='bigGambles')return [1,(c,b)=>b===1&&s.day-attempt.last>=10];
    if(['monster','magic','raid','siege','counterspy'].includes(d.k))return [2,(c,b)=>b>=2&&(d.k==='monster'?c.cat==='monster':c.type===d.k)];
    if(d.k==='campaign')return [3,(c,b)=>b>=2&&c.campaign&&!c.final];
    if(d.k==='calamity')return [4,(c,b)=>b>=2&&g.isCalamity(c.target)];
   }
   if(d.t==='bosses')return [5,(c,b)=>b>=2&&!!c.boss];
   if(d.t==='standing'&&d.min!=null)return [6,(c,b)=>b>=3&&c.issuer===d.f];
   return null;
  };
  const items=[];
  for(const k of keys){
   if(s.captains[k].status!=='challenge')continue;
   const group=defs[k].conds;
   const end=Math.min(Infinity,...group.filter(d=>d.t==='dayMax'||d.t==='window').map(d=>d.t==='dayMax'?d.v:(open[phase[k]]??s.day)+d.v));
   for(const d of group){
    if(evaluate(g,k,d).ok)continue;
    const m=matches(d); if(m)items.push({k,d,end,n:m[0],test:m[1]});
   }
  }
  return items.sort((a,b)=>(a.end===b.end?0:a.end-b.end)||a.n-b.n||a.k.localeCompare(b.k));
 }
 function act(g){
  const s=g.state,used=new Set();
  if(!goals(g).length)return;
  const free=()=>s.companies.filter(c=>c.own&&!c.missionId&&g.availableMembers(c).some(m=>m.fatigue<80));
  const unit=c=>({companyId:c.id,memberIds:g.availableMembers(c).filter(m=>m.fatigue<80).map(m=>m.id)});
  for(const target of goals(g)){
   if(target.n===1&&s.day-attempt.last<10)continue;
   if(!free().length)break;
   const list=s.contracts.slice().sort((a,b)=>((!!(b.story||b.boss||b.campaign||b.capStory||b.sponsored))-(!!(a.story||a.boss||a.campaign||a.capStory||a.sponsored)))*1e6+b.reward-a.reward||a.id-b.id);
   for(const c of list){
    if(used.has(c.id)||!s.contracts.includes(c)||(usePolicy&&c.final&&s.day<200))continue;
    // Cheap structural filter: reject nonmatches before estimating any troops.
    if(![1,2,3,4].some(b=>target.test(c,b)))continue;
    const options=free().map(unit).sort((a,b)=>g.unitsPower(c,[b])-g.unitsPower(c,[a]));
    let best=null;
    if(c.campaign){
     if(options.length<c.campaign.slots)continue;
     const units=options.slice(0,c.campaign.slots);
     if(g.storyHeroMissing(c,units))continue;
     best={units,est:g.forecast(g.muster(c,units))};
    }else{
     for(const u of options.slice(0,2)){
      if(g.storyHeroMissing(c,[u]))continue;
      const est=g.forecast(g.muster(c,[u]));
      if(target.test(c,est.band)&&(!best||est.R>best.est.R))best={units:[u],est};
     }
    }
    if(!best||!target.test(c,best.est.band))continue;
    const n=s.missions.length;g.dispatch(c.id,best.units);
    used.add(c.id);
    if(s.missions.length===n){attempt.fail+=+(target.n===1);continue;}
    force.push({day:s.day,id:c.id,for:target.k,d:defKey(target.d),band:best.est.band});
    if(target.n===1){attempt.n++;attempt.last=s.day;force.at(-1).bigIndex=attempt.n;}
    if(!free().length||target.n===1)break;
    // Every qualifying even offer can be taken while this objective is still unmet.
   }
  }
 }
 const config={
  resolve:'battle',shadow:false,
  ...(usePolicy?{policy:(c,g)=>!c.final||g.state.day>=200}:{}),
  onStart(g,ctx){
   originals=vm.runInContext('CAPTAIN_CHALLENGES',ctx);
   phase=Object.fromEntries(vm.runInContext('CAPTAIN_PHASES',ctx).flatMap(x=>x.list.map(k=>[k,x.key])));
   keys=Object.keys(phase);assert.equal(keys.length,24);
   defs=Object.fromEntries(keys.map(k=>[k,{...originals[k]}]));
   if(proposed)for(const [k,conds] of Object.entries(draft.challenges))defs[k].conds=conds;
   if(arm==='A2v'){
    defs.pilgrim.conds=draft.variants.pilgrim_B;
    defs.lightbearer.conds=draft.variants.lightbearer_12;
   }
   factions=[...new Set(keys.flatMap(k=>defs[k].conds.flatMap(d=>d.f?[d.f]:[])))].sort();
   keys.forEach(k=>caps[k]={last:null,events:[],first:defs[k].conds.map(()=>null),atOpen:null,impossible:null});
   if(proposed||arm==='identity')g.challengeOf=function(k){
    const d=defs[k]??originals[k];if(!d)return null;
    const conds=d.conds.map(cd=>evaluate(this,k,cd));return {name:d.name,conds,ok:conds.every(x=>x.ok),dead:conds.some(x=>x.dead)};
   };
   const check=g.checkCaptains;
   g.checkCaptains=function(...args){
    see(this);const pre={...this.state.phases};
    const result=check.apply(this,args);const s=this.state;
    for(const p of Object.values(phase))if(pre[p]==='locked'&&s.phases[p]==='open'&&open[p]==null){
     open[p]=s.day;
     for(const k of keys)if(phase[k]===p&&['pursuing','lost'].includes(s.captains[k].status))caps[k].events.push([s.day,'challenge']);
    }
    see(this);return result;
   };
   if(chase){
    const upgrade=g.upgrade;
    g.upgrade=function(...a){
     const blocked=['runesmith','admiral'].some(k=>this.state.captains[k].status==='challenge'&&defs[k].conds.some(d=>d.t==='gold'));
     return blocked?false:upgrade.apply(this,a);
    };
   }
   if(arm==='A1b')for(const m of ['hire','hireUnit']){
    const original=g[m];assert(typeof original==='function',m);
    g[m]=function(...a){return this.state.mercs.length>=7?false:original.apply(this,a);};
   }
   see(g);
  },
  onDay(g){
   see(g);const s=g.state;
   if(s.day%10===0)audit.push({day:s.day,adv:s.mercs.filter(m=>m.adv).length,masters:s.mercs.filter(m=>m.master).length,
    level:Math.max(0,...s.mercs.map(m=>m.level)),track:{...s.track},trackMax:{...trackMax},gold:s.gold,rep:s.rep,
    bosses:Object.keys(s.bossDefeated).length,companies:g.ownCompanies().length,mercs:s.mercs.length,
    standing:Object.fromEntries(factions.map(f=>[f,[g.standing(f),g.isDestroyed(f)]]))});
   if(chase)act(g);
  },
  onReport(r,g){
   see(g);const c=r.quest,win=['great','success'].includes(r.outcome);
   if(c.capStory){
    const lev=r.battle?.spec?.groups.filter(x=>x.kind==='own'&&x.side===0).flatMap(x=>x.units.map(u=>u.level||0))??[];
    missions.push([g.state.day,c.capStory.key,c.capStory.ch,r.outcome,r.battle?.band??null,Math.max(0,...lev,...(r.companies??[]).flatMap(x=>x.members?.map(m=>m.level||0)??[]))]);
   }
   if(c.campaign){campaign[1]++;campaign[0]+=+win;}
   if(win&&attempt.firstWin===null){
    const a=force.find(x=>x.id===c.id&&x.bigIndex);
    if(a)attempt.firstWin=a.bigIndex;
   }
  }
 };
 const r=run(seed,365,'default',config);see(live);
 return {seed,arm,r,endDay:r.day,ending:r.w2?.ending??r.over,open,caps,audit,missions,campaign,force,
  attempt:{n:attempt.n,firstWin:attempt.firstWin,failedDispatches:attempt.fail},
  conditions:Object.fromEntries(keys.map(k=>[k,defs[k].conds.map(defKey)]))};
}
for(let s=lo;s<=hi;s++)console.log(JSON.stringify(one(s)));
