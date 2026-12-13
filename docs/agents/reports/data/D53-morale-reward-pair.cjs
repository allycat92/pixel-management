#!/usr/bin/env node
'use strict';
// Run in a pinned game checkout or pass D53_ROOT. No game files or owner saves are written.
// node this.cjs pair off 1 ; node this.cjs pair on 1 ; node this.cjs window 30 1
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(process.env.D53_ROOT||process.cwd());
delete process.env.SIM_MOR_KNOBS;
const {run,makeScript,mulberry}=require(path.join(root,'tools/sim/bot.js'));
const [kind,arg,seedArg]=process.argv.slice(2),seed=Number(seedArg);
if(!seed||!['pair','window'].includes(kind))throw Error('pair on|off SEED or window DAY SEED');
const C=x=>JSON.parse(JSON.stringify(x));
const fp=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const snapDays=[30,60,120], capture={}, rows=[], dispatches=[];
const goldUnits=(G)=>new Map(G.state.mercs.map(m=>[m.id,m.morale]));
const oldLoad=new vm.Script('Game.state=JSON.parse(d53state); this.d53mission=JSON.parse(d53raw);');
const compiled=makeScript(['battle.js']);
const modeOff=makeScript(['battle.js'],'var MOR_KNOBS={ON:0};');
const W=x=>['success','great'].includes(x);
const rec=(G,result,report,pre,inv,KB)=>{
 if(!report||!result||!report.battle)throw Error('missing battle report');
 const {rec,share,spec}=result, outcome=report.outcome, win=W(outcome);
 const baseFlag=!win&&(outcome==='fail'||rec.end==='retreat'||(spec.mr&&rec.end==='time'));
 const base=baseFlag?Math.round(report.quest.reward*KB.LOSS_PAY):0;
 const pool=!win?Math.round(report.quest.reward*((baseFlag?KB.LOSS_PAY:0)+KB.LOSS_PAY_SHARE*share))-base:0;
 const arrived=G.state.inventory.filter(x=>!inv.has(x.id)).map(x=>[x.id,x.base||x.key||x.name,x.name,x.tier,x.rarity,x.enh||0]);
 return {outcome,end:rec.end,hash:rec.hash,win,share,base,pool,gold:report.gold,cash:G.state.gold-pre,
  rep:report.rep,shareExt:report.share||0,xp:report.members.reduce((n,m)=>n+(m.exp||0),0),
  injured:report.members.filter(x=>x.injury).length,injDays:report.members.reduce((n,x)=>n+(x.injury||0),0),dead:report.members.filter(x=>x.dead).length,
  extDead:report.ext.reduce((n,x)=>n+(x.lost||0),0),loot:arrived,lootNotes:report.notes.filter(n=>/전리품|고유 보상/.test(n)),
  dual:report.final?{duels:report.final.duels.map(x=>x.hash),raid:report.final.raid?.hash??null}:null};
};
function watchers(G,ctx,mode,alt){
 const dispatch=G.dispatch;
 G.dispatch=function(...args){
  const prior=new Set(this.state.missions.map(x=>x.id));const ans=dispatch.apply(this,args);
  for(const m of this.state.missions)if(!prior.has(m.id)){dispatches.push([this.state.day,m.id,m.contract.level,m.contract.title,m.contract.reward]);if(mode==='off'&&alt&&m.spec?.bm){
   // Both OFF and ON twins are based on this same frozen sortie. Attach only morale metadata at dispatch, where the stock ON route prepares it.
   const preset=C(m.spec);ctx.Stats.MOR.ON=1;
   try{this.morLate(preset);}finally{ctx.Stats.MOR.ON=0;}
   prep.set(m.id,preset);
  }}
  return ans;
 };
}
const prep=new Map();
function ruleOff(spec){delete spec.mr;delete spec.mor;for(const g of spec.groups||[])for(const u of g.units){delete u.fl;delete u.mw;delete u.mt;}
 for(const d of spec.kings?.duels||[])ruleOff(d.spec);return spec;}
function stripAndHash(sp){return fp(ruleOff(C(sp)));}
function windowOutput(start){return {seed,kind,start,pin:capture[start]??null,
 dispatches:dispatches.filter(x=>x[0]>=start&&x[0]<start+30),raw:rows.filter(x=>x.day>start&&x.day<=start+30)};}
function fixture(){
 const M=Object.create(Math),ctx={localStorage:{setItem(){},getItem(){return null;},removeItem(){}},console,Math:M};vm.createContext(ctx);compiled.runInContext(ctx);
 const G=ctx.Game;G.devWorld=2;G.equipGuard=false;G.shadowBattle=false;const zr=G.battleResolve;
 G.battleResolve=function(...args){const a=zr.apply(this,args);ctx.d53res=a;return a;};
 return ctx;
}
if(kind==='window'){
 const start=Number(arg);
 const baseline=run(seed,start+29,'all',{script:modeOff,resolve:'battle',shadow:false,
 onStart(G,ctx){watchers(G,ctx,'off',false);},
 onDay(G,ctx){if(G.state.day===start){capture[start]=fp(G.state);ctx.Stats.MOR.ON=1;}},
 onReport(r){if(r.battle)rows.push({day:r.day,id:r.quest.id,title:r.quest.title,level:r.quest.level,reward:r.quest.reward,gold:r.gold,seed:r.battle.spec?.seed,outcome:r.outcome});}
 });
 console.log(JSON.stringify({...windowOutput(start),endDay:baseline.day,ending:baseline.over}));process.exit(0);
}
if(!['on','off'].includes(arg))throw Error('expected pair on/off');
const from=arg==='on'?1:0,twin=fixture(),TG=twin.Game;
let sameChecks=0, prepLate=0, reports=0, nonBattle=0;
const game=run(seed,300,'all',{script:from?compiled:modeOff,resolve:'battle',shadow:false,
 onStart(G,ctx){
  watchers(G,ctx,arg,true);
  const resolve=G.resolveMission,br=G.battleResolve;
  let result;
  G.battleResolve=function(...a){const z=br.apply(this,a);result=z;return z;};
  G.resolveMission=function(mi){
   const g=this, st=g.state, n0=st.pendingReports.length;
   if(!mi.spec?.bm){nonBattle++;return resolve.call(g,mi);}
   const snapshot=JSON.stringify(st), orig=JSON.stringify(mi), rand=ctx.Math.random, tape=[], prior=st.gold, inv=new Set(st.inventory.map(x=>x.id));
   ctx.Math.random=()=>{const y=rand();tape.push(y);return y;}; result=null;
   try{resolve.call(g,mi);}finally{ctx.Math.random=rand;}
   const rr=st.pendingReports.slice(n0).find(x=>x.quest&&x.outcome), origRec=rec(g,result,rr,prior,inv,ctx.Stats.KN);
   function runTwin(on, control){
    const backup=JSON.parse(orig);
    if(!control){
     if(on){
      const frozen=prep.get(mi.id);
      if(frozen){if(stripAndHash(frozen)!==stripAndHash(backup.spec))throw Error('frozen spec drift '+mi.id);backup.spec=frozen;}
      else prepLate++;
     } else ruleOff(backup.spec);
    }
    twin.Stats.MOR.ON=on;
    twin.d53state=snapshot;twin.d53raw=JSON.stringify(backup);oldLoad.runInContext(twin);
    const ms=twin.d53mission, cloned=TG.state,n=cloned.pendingReports.length,old=cloned.gold,v=new Set(cloned.inventory.map(x=>x.id));
    let i=0;const extra=mulberry((seed<<16)^mi.id^0x3153);
    twin.Math.random=()=>i<tape.length?tape[i++]:extra();
    twin.d53res=null;TG.resolveMission(ms);
    const r=cloned.pendingReports.slice(n).find(x=>x.quest&&x.outcome);
    return rec(TG,twin.d53res,r,old,v,twin.Stats.KN);
   }
   if (reports++===0||reports%37===0||rr.final){
    const q=runTwin(from,true);if(JSON.stringify(q)!==JSON.stringify(origRec))throw Error('same-rule clone drift '+JSON.stringify({seed,day:st.day,id:mi.id,q,origRec}).slice(0,2200));sameChecks++;
   }
   const other=runTwin(1-from,false);
   rows.push({day:st.day,start:mi.startDay,id:mi.id,cid:rr.quest.id,title:rr.quest.title,level:rr.quest.level,reward:rr.quest.reward,
    type:ctx.Stats.kindOf(rr.quest),seed:rr.battle.spec?.seed, battle:mi.spec.seed,
    off:from?other:origRec,on:from?origRec:other});
   prep.delete(mi.id);
  };
 },
 onDay(G){if(snapDays.includes(G.state.day))capture[G.state.day]=fp(G.state);},
 onReport(r){if(r.quest&&r.battle&&!r.battle.spec)throw Error('no decisive spec');}
});
console.log(JSON.stringify({seed,kind,from,sameChecks,prepLate,nonBattle,ending:game.over,endDay:game.day,raw:rows,capture,dispatches}));
