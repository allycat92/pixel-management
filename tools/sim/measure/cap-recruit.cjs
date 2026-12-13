'use strict';
// 대장 과제 통과(pursuing 이상)·합류 세기 — 새 규칙 판(SIM_PACE_KNOBS on), 전투 모드, 365일. 과제 덮어쓰기: CAP_OVERRIDE='{"key":{conds:[...],tier:n}}'
// node tools/sim/measure/d25-recruit.cjs <seedFrom> <seedTo>  → 씨앗마다 JSON 한 줄
const vm=require('node:vm');
const {run}=require('../bot');
const [a,b=a]=process.argv.slice(2).map(Number);
const over=process.env.CAP_OVERRIDE?JSON.parse(process.env.CAP_OVERRIDE):{};
for(let seed=a;seed<=b;seed++){
 let g,keys,best={},term=null,open={};
 const rank={locked:0,challenge:1,lost:1,pursuing:2,joined:3};
 const watch=()=>{const s=g.state;if(s.ending&&term==null)term=s.day;for(const k of keys){const st=s.captains[k].status;if(st==='challenge')open[k]??=s.day;if((rank[st]||0)>(rank[best[k]]||0))best[k]=st;}};
 run(seed,365,'default',{resolve:'battle',shadow:false,onStart(game,ctx){
  g=game;const defs=vm.runInContext('CAPTAIN_CHALLENGES',ctx);
  for(const [k,v] of Object.entries(over))Object.assign(defs[k],v);
  keys=Object.keys(defs);
  for(const name of ['checkCaptains']){const o=g[name];g[name]=function(...x){const r=o.apply(this,x);watch();return r;};}
  const j=g.captainJoin;g.captainJoin=function(k,...x){const r=j.call(this,k,...x);if(this.state.captains[k].status==='joined')best[k]='joined';else watch();return r;};
 }});
 console.log(JSON.stringify({seed,term,best,open}));
}
