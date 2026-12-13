'use strict';
const assert = require('node:assert/strict');

const arms = {
  P5:[5, null, [[10,.5],[20,.4],[35,1.4]],1,0],
  P6:[6, null, [[10,.5],[20,.4],[35,1.4]],1,0],
  P8:[8, null, [[1,.8],[10,.35],[20,.3],[35,5]],.5,20],
};
for(const [label,x] of [['45',4.5],['55',5.5],['60',6]]) {
  const e=[[1,.8],[10,.35],[20,.3],[35,x]]; arms['P8x'+label]=[8,{expMul:e},e,.5,20];
}
const ramp=[[1,.8],[10,.35],[20,.3],[35,2.5],[42,5],[48,8]];
arms.P8ramp=[8,{expMul:ramp},ramp,.5,20];
arms.P8d14=[8,{dwell:14},arms.P8[2],.5,14];
arms.P8d28=[8,{dwell:28},arms.P8[2],.5,28];
arms.P8rep1=[8,{repMul:1},arms.P8[2],1,20];
const [arm,mode,week,first='1',last=first]=process.argv.slice(2);
const [rule,knobs,expected,mul,days]=arms[arm] || [];
assert(rule && ['roll','battle'].includes(mode) && ['1','2'].includes(week));
process.env.SIM_PACE_KNOBS = JSON.stringify(rule===8 ? {on:true} : {on:true,rule});
if(knobs) process.env.SIM_LEVEL_KNOBS = JSON.stringify({rankCurve8:knobs});
else delete process.env.SIM_LEVEL_KNOBS;
process.env.SIM_MASTER_WEEKS = week;
// bot reads env at module load.
const {run}=require('../bot.js');
const RN=['F','E','D','C','B','A','S'], milestones=[30,60,100,150,200,250,300];
const levels=new Set([5,10,15,20,25,30,34,35,36,40,45,50]);
for(let seed=+first;seed<=+last;seed++){
  const rec={arm,mode,week:+week,seed,boot:null,rep:{},rank:{},ups:[],lv:{},tempo:{},repSum:{},unscaled:{},repRounding:{},master:[],seal:null,end:null};
  const sum=(obj,k,v)=>{obj[k]=(obj[k]||0)+v;};
  let G, prior=-1, source=null, fresh=new Map();
  function observe(g){
    const s=g.state;
    const rr=RN[g.repRankIndex()], ri=g.rankIndex();
    rec.rep[rr]??=s.day;
    rec.rank[RN[ri]]??=s.day;
    if(ri>prior){rec.ups.push([s.day,RN[ri],s.rankUpDay??null,s.rankUpIdx??null]);prior=ri;}
    if(milestones.includes(s.day)){
      const avg=g.ownCompanies().map(c=>g.members(c).filter(m=>!g.isCaptain(m)))
        .filter(a=>a.length).map(a=>a.reduce((x,m)=>x+m.level,0)/a.length);
      rec.lv[s.day]=avg.length?+Math.max(...avg).toFixed(2):null;
    }
  }
  const result=run(seed,process.env.D26_BOOT==='1'?0:500,'all',{resolve:mode,onDay:observe,onStart(g){
    G=g;
    const c=g.rankCurve();rec.boot={rule:g.state.paceRule,unit:g.state.unitRule??null,expMul:c.expMul,repMul:g.repMul(),dwell:c.dwell??0,xp:Object.fromEntries([1,5,9,10,19,20,34,35,40,42,48,50].map(l=>[l,g.expToNext({level:l})]))};
    assert.equal(rec.boot.rule,rule);assert.equal(rec.boot.repMul,mul);assert.equal(rec.boot.dwell,days);
    assert.deepEqual(JSON.parse(JSON.stringify(c.expMul)),expected);
    function wrap(name,fn){
      const original=g[name]; if(typeof original!=='function')return;
      g[name]=function(...args){return fn.call(this,original,args);};
    }
    for(const [name,kind] of [['completeStory','hero_story'],['completeCaptainChapter','captain_story'],['captainJoin','captain_join']]){
      wrap(name,function(original,args){const before=source;source=kind;try{return original.apply(this,args)}finally{source=before}});
    }
    wrap('addRep',function(original,args){
      const booked=original.apply(this,args),k=source??'event';
      sum(rec.repSum,k,booked);sum(rec.unscaled,k,args[0]);return booked;
    });
    wrap('resolveMission',function(original,args){
      const c=args[0].contract,n=this.state.pendingReports.length;
      const val=original.apply(this,args);const report=this.state.pendingReports.slice(n).find(r=>r.quest?.id===c.id && r.outcome);
      if(!report)throw Error('mission report order changed');
      const amount=report.rep||0;
      const k=amount<0?'loss':c.final?'final':'contract';
      sum(rec.repSum,k,amount);
      if(amount<0 && this.repMul()===.5 && !c.final){
        // Campaign loss impact is measured independently in the controlled fixture.
        sum(rec.repRounding,'lossEvents',1);
      }
      return val;
    });
    wrap('applyMaster',function(original,args){
      const [m]=args;const known=this.state.mercs.includes(m),before=m.master;
      const val=original.apply(this,args);
      if(known&&!before&&m.master)rec.master.push([this.state.day,m.id]);return val;
    });
    wrap('levelUp',function(original,args){
      const [m,silent]=args,old=m.level, tracked=!silent&&!this.isCaptain(m)&&!m.hcls&&this.state.mercs.includes(m);
      const val=original.apply(this,args);
      if(tracked&&m.level===old+1){
        const start=fresh.get(m.id);
        if(start&&start[0]===old&&levels.has(old))(rec.tempo[old]??=[]).push(this.state.day-start[1]);
        fresh.set(m.id,[m.level,this.state.day]);
      }
      return val;
    });
  }});
  if(process.env.D26_BOOT==='1'){console.log(JSON.stringify(rec.boot));break;}
  observe(G);
  const s=G.state, sg=G.rkT().sealGate;
  rec.seal=sg?{ready:s.sealReady??null,waiting:s.sealWait??null,rank:[RN[G.rankIndex()],sg.rank],clauses:sg.clauses.map(c=>({clause:c,have:G.examCount(c)}))}:null;
  rec.end=s.ending?[s.ending.key,s.ending.day]:[s.over||'none',s.day];rec.gold=[Math.round(result.minGold),Math.round(s.gold)];rec.finalRep=s.rep;
  console.log(JSON.stringify(rec));
}
