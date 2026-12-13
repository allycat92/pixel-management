'use strict';
// Exercise production makeContract and resolveMission, controlling outcomes only.
const vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('../bot.js');
const script=makeScript(['battle.js']);
function fixture(rule,mode,level,desired){
  const M=Object.create(Math);M.random=mulberry(26);
  const ctx=vm.createContext({Math:M,console,localStorage:{setItem(){},getItem(){return null},removeItem(){}}});
  script.runInContext(ctx);
  const G=ctx.Game;
  G.newGame();
  const starter=vm.runInContext('STARTER_CAPTAINS[0]',ctx);G.chooseStarter(starter);
  G.state.paceRule=rule;G.setResolve(mode);G.state.rep=500;
  G.state.pendingReports=[];
  const p=Object.keys(G.state.provinces)[0];
  const c=G.makeContract({type:'hunt',province:p,size:2,level,noDeadline:true});
  const money0=G.state.rep;
  const rseed=Array.from({length:500},(_,i)=>i+1).find(i=>{
    const x=vm.runInContext('Stats.rng('+i+')()',ctx);
    return desired==='disaster'?x>.8:desired==='fail'?x>.25&&x<.7:desired==='success'?x>.3&&x<.9:x<.2;
  });
  const mission={id:888,contract:c,units:[],chance:desired==='success'||desired==='great'?1:desired==='disaster'?.1:.2,rseed};
  if(mode==='battle'){
    mission.spec={bm:true,seed:26};
    G.battleResolve=()=>({verdict:{outcome:desired},fates:new Map(),contrib:{},spec:mission.spec,rec:{end:'timeout'},share:0});
  }
  G.resolveMission(mission);
  const r=G.state.pendingReports.find(r=>r.quest?.id===c.id);
  assert.equal(r.outcome,desired);
  assert.equal(r.rep,G.state.rep-money0);
  return {rule,mode,level,outcome:r.outcome,posted:c.rep,mul:c.repMul??1,applied:r.rep,rseed,province:p};
}
for(const mode of ['roll','battle']){
  for(const [level,outcome] of [[1,'disaster'],[9,'fail'],[2,'fail'],[1,'success'],[2,'success'],[1,'great']]){
    for(const rule of [6,8])console.log(JSON.stringify(fixture(rule,mode,level,outcome)));
  }
}
