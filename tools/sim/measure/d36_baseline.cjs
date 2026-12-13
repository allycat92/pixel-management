#!/usr/bin/env node
'use strict';
// Pinned pre-morale balance audit. node tools/sim/measure/d36_baseline.cjs [out] [jobs] [seed0] [seeds per arm] [days]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const cp=require('node:child_process');
const out=path.resolve(process.argv[2]||'/tmp/d36'),tasks=(process.env.D36_ARMS||'stock,pace,scout').split(',');
if(process.argv[3]!=='worker'){
 const j=+(process.argv[3]||6),first=+(process.argv[4]||1201),n=+(process.argv[5]||12),days=+(process.argv[6]||240);
 fs.mkdirSync(out,{recursive:true});
 const items=Array.from({length:n},(_,i)=>tasks.map(m=>[m,first+i])).flat();let i=0;
 async function lane(){
  while(i<items.length){
   const [m,s]=items[i++],f=path.join(out,m+'-'+s+'.json');
   if(fs.existsSync(f))continue;
   await new Promise((resolve,reject)=>{
    const env={...process.env};
    for(const k of Object.keys(env))if(k.startsWith('SIM_'))delete env[k];
    if(m!=='stock')env.SIM_UNIT_KNOBS=env.SIM_PACE_KNOBS='{"on":true}';
    if(m==='scout'){env.SIM_SCOUT_KNOBS='{"on":true}';env.SIM_SCOUT_BOT='base';}
    const q=cp.spawn(process.execPath,[__filename,out,'worker',m,String(s),String(days)],{env,stdio:'inherit'});
    q.on('exit',(n,sig)=>n===0?resolve():reject(Error(m+' '+s+' failed '+(sig||n))));q.on('error',reject);
   });
  }
 }
 Promise.all(Array.from({length:j},lane)).catch(e=>{console.error(String(e));process.exitCode=1});
}else {
 const arm=process.argv[4],seed=+process.argv[5],days=+process.argv[6];
 const {run,makeScript,mulberry}=require('../bot.js');
 const shadowCtx=vm.createContext({Math:Object.create(Math),console,localStorage:{getItem(){return null},setItem(){},removeItem(){}}});
 shadowCtx.Math.random=mulberry(seed);
 makeScript(['battle.js']).runInContext(shadowCtx);
 const branch=shadowCtx.Game;branch.newGame();branch.equipGuard=true;branch.shadowBattle=false;
 const results=[],live=[],miss=[],seen=new Set(),parts=new Map(),errors={};
 let tracedDay=0,reached=0,totalBoard=0,gotToday=0,deadly=0,offered=0,firstHook=0;
 const tag=arm+'-'+seed, outFile=path.join(out,tag+'.json');
 const sampleFile=tag+'.partial';
 function failed(key,e) { errors[key]=(errors[key]||0)+1;if(miss.length<12)miss.push([key,String(e||'')]); }
 function key(c,day){return c.id+':'+day;}
 function pack(phase,day,quest,units,r,est,expected){
   const b=r.battle;if(!b||b.end==null||!r.members)throw Error('missing battle/settlement');
   return {phase,day,returnDay:r.day,id:quest.id,q:quest.title,p:quest.province,type:quest.type,star:quest.level,kind:shadowCtx.Stats.kindOf(quest),
    units:units.map(x=>[x.companyId,...(x.memberIds||[])]),band:est.band,R:est.R,bReport:b.band,simSeed:b.spec?.seed||null,
    rule:b.spec?.rule||null,hash:b.hash,outcome:r.outcome,end:b.end,win:b.winner===0,t:b.t,need:quest.size,heads:b.spec?.heads||null,
    members:r.members.length,inj:r.members.filter(x=>x.injury>0).length,death:r.members.filter(x=>x.dead).length,
    down:r.members.filter(x=>x.down).length,special:!!(quest.story||quest.capStory||quest.boss||quest.final),multi:!!r.final,
    ...(r.final?{stages:r.final.duels.map(d=>({end:d.end,t:d.t,win:d.winner===0})).concat(r.final.raid?[{end:r.final.raid.end,t:r.final.raid.t,win:r.final.raid.winner===0}]:[])}:{}),
    ...(expected?{shadowHash:expected.hash,shadowOutcome:expected.outcome}: {})};
 }
 function choose(q,G){
   const free=G.state.companies.filter(co=>!co.missionId&&(co.own?G.availableMembers(co).some(m=>m.fatigue<80):!G.extRefusal(co,q)));
   const unit=co=>co.own?{companyId:co.id,memberIds:G.availableMembers(co).filter(m=>m.fatigue<80).map(m=>m.id)}:{companyId:co.id};
   if(q.story){
    const co=free.find(x=>x.own&&G.availableMembers(x).some(m=>m.hero===q.story.hero));
    if(!co)return null;
    const u=[unit(co)];return G.storyHeroMissing(q,u)?null:u;
   }
   const ranked=free.map(co=>({co,u:unit(co)})).sort((a,b)=>G.unitsPower(q,[b.u])-G.unitsPower(q,[a.u]));
   let u=ranked.filter(x=>!q.kings||x.co.own).slice(0,G.dispatchSlots(q)).map(x=>x.u);
   if(!q.campaign&&ranked.length){
    const ranks=ranked.slice(0,2).map(x=>[G.forecast(G.muster(q,[x.u])).R,x.u]).sort((a,b)=>b[0]-a[0]);
    u=[ranks[0][1]];
   }
   return u.length?u:null;
 }
 function evaluate(q,units,G,est){
   // Disposable engine state and independent RNG. Never call a settling-mutator on live G.
   const day=G.state.day;
   shadowCtx.Math.random=mulberry(shadowCtx.Stats.mix(seed,day,q.id,0xd36));
   branch.state=structuredClone(G.state);branch.ownIdx=null;branch._aim=null;branch.judgedHere=new WeakSet();
   const s=branch.state, c=s.contracts.find(c=>c.id===q.id);
   if(!c)throw Error('offer absent on clone');
   const n=s.missions.length;
   branch.dispatch(c.id,structuredClone(units));
   if(s.missions.length!==n+1)return null;
   const mi=s.missions.pop();
   // Use the real frozen departure spec and actual injury/death code; other missions/daily tick are not simulated in the clone.
   const frozen=mi.est||est;
   s.day=mi.returnDay;
   const before=s.pendingReports.length;
   branch.resolveMission(mi);
   const r=s.pendingReports.slice(before).find(x=>x.quest?.id===q.id);
   if(!r||!r.battle)throw Error('engine report missing');
   return pack('board',day,q,units,r,est||frozen);
 }
 const attempt=(q,u,G,e)=>{
   if(seen.has(q.id)||!u)return;offered++;
   try{
    const x=evaluate(q,u,G,e);
    if(!x){failed('dispatch rejected',q.id);return;}
    seen.add(q.id);results.push(x);gotToday++;if(x.death)deadly++;
   }catch(err){seen.add(q.id);failed('probe exception',err.stack||err);}
 };
 const r=run(seed,days,'all',{resolve:'battle',equipGuard:true,shadow:false,
  onDay(G){
   reached=G.state.day;gotToday=0;
   if(reached%60===0){
    fs.writeFileSync(path.join(out,sampleFile),JSON.stringify({arm,seed,reached,n:results.length,live:live.length,errors}));
    console.log(tag,'D'+reached,'board',results.length,'actual',live.length,'error',JSON.stringify(errors));
   }
  },
  onStart(G){
   const dispatch=G.dispatch;
   G.dispatch=function(id,units){
    const a=this.state.missions.length;
    const y=dispatch.call(this,id,units);
    if(this.state.missions.length>a){
      const x=this.state.missions.at(-1);
      parts.set(id,{day:x.startDay,u:structuredClone(x.units),est:structuredClone(x.est)});
    }
    return y;
   };
  },
  onBattleOffer(q,u,spec,est,G){
   // First legal daily decision: supplement candidates below the place where the bot would have exhausted its last free team.
   // The exact callback wins for the first candidate, and the same selection rule above is used for all other still-available cards.
   if(tracedDay!==G.state.day){
     tracedDay=G.state.day;firstHook++;totalBoard+=G.state.contracts.length;
     attempt(q,u,G,est);
     for(const c of [...G.state.contracts])if(c.id!==q.id&&!seen.has(c.id)){
       const v=choose(c,G);
       if(v)attempt(c,v,G,G.forecast(G.muster(c,v)));
     }
   }else attempt(q,u,G,est);
  },
  onReport(r,G){
   if(!r.battle)return;
   const z=parts.get(r.quest.id);
   if(!z?.est)return;
   const match=results.find(x=>x.id===r.quest.id&&x.day===z.day&&JSON.stringify(x.units)===JSON.stringify(z.u.map(v=>[v.companyId,...(v.memberIds||[])])));
   try{live.push(pack('sent',z.day,r.quest,z.u,r,z.est,match));}
   catch(err){failed('live record',err);}
  },
 });
 const summary={arm,seed,target:days,reached,endDay:r.day,finish:r.over||r.ending||r.end||null,firstHook,totalBoard,offered,deadly,errors,miss,results,live};
 fs.writeFileSync(outFile+'.tmp',JSON.stringify(summary));fs.renameSync(outFile+'.tmp',outFile);
 console.log(tag,'DONE',reached,results.length,live.length,errors);
}
