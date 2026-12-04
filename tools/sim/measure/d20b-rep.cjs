'use strict';
// D20b: read-only bot taps; mid reputation is changed only through STAT_KNOBS.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { run, makeScript } = require('../bot');
const [mode, setting, list] = process.argv.slice(2);
const knob = Number(setting), seeds = list.split(',').map(Number);
assert(['battle','roll'].includes(mode) && ['2.25','1','0'].includes(setting));
assert(seeds.length && new Set(seeds).size === seeds.length && seeds.every(s=>Number.isInteger(s)&&s>=1&&s<=48));
assert(!Object.keys(process.env).some(k=>/^SIM_/.test(k)));
const script = makeScript(mode==='battle'?['battle.js']:[], 'var STAT_KNOBS = '+JSON.stringify({ BM_MID_REP: knob })+';');
const ranks=['C','B','A','S'];
function snapshot(g) {
  return g.ownCompanies().map(c=>{
    const ms=g.members(c).filter(m=>!g.isCaptain(m));
    return {id:c.id,n:ms.length,avg:ms.length?Math.round(100*ms.reduce((a,m)=>a+m.level,0)/ms.length)/100:null,
      master:ms.filter(m=>g.classTier(m)===2).length};
  }).sort((a,b)=>(b.avg??-1)-(a.avg??-1)||a.id-b.id);
}
for (const seed of seeds) {
  const rankAt={}, ledger=[], pending=[], campaigns=[], endings={}, samples=[];
  let gates, rep, initial, scope, game, lastIndex=0;
  const result=run(seed,365,'default',{resolve:mode,script,shadow:false,onStart(g,ctx) {
    game=g; const s=g.state;
    assert.equal(vm.runInContext('Stats.KN.BM_MID_REP',ctx),knob);
    gates=Object.fromEntries(Array.from(vm.runInContext('RANKS',ctx),r=>[r.name,r.rep]));
    initial=rep=s.rep;
    Object.defineProperty(s,'rep',{enumerable:true,configurable:true,get:()=>rep,set(v) {
      if(scope?.first){
        scope.first=false;
        const entry=[s.day, rep, v, scope.c.id,scope.c.campaign&&!scope.c.final?1:0];
        pending.push(entry); ledger.push(entry);
      } else if(v!==rep) ledger.push([s.day,rep,v]);
      rep=v;
    }});
    const resolve=g.resolveMission, next=g.nextDay, end=g.endGame;
    g.resolveMission=function(mission) {
      const c=mission.contract, before=scope;
      // The only other campaign flag is the finale (fixed reward, not doubled).
      scope={c,first:true};
      try { return resolve.apply(this,arguments); } finally { scope=before; }
    };
    const sample=()=>{
      samples.push([s.day,rep,ledger.length]);
      for(const k of ranks) if(!rankAt[k]&&rep>=gates[k]){
        const best=snapshot(g)[0];
        rankAt[k]=[s.day,rep,best?.avg??null,best?.master??null];
      }
    };
    g.nextDay=function(){const res=next.apply(this,arguments);sample();return res;};
    g.endGame=function(key){const res=end.apply(this,arguments);endings[key]??=[s.day,snapshot(g)];return res;};
    sample();
  },onReport(r) {
    const c=r.quest;
    const event=pending[lastIndex++];
    assert(event && event[3]===c.id && event[2]===Math.max(0,event[1]+r.rep),'campaign reward tap does not match report');
    assert.equal(event[4],+(!!c.campaign&&!c.final));
    if(event[4]) assert.equal(c.rep%2,0);
    event.push(c.rep,c.repMul??1,r.outcome,r.rep);
    if(event[4]) campaigns.push(c.id);
  }});
  assert.equal(lastIndex,pending.length);
  assert.equal(rep,game.state.rep);
  // The result carries ending type separately; snapshots were taken at endGame.
  const ending=result.w2.ending||result.w2.endings?.[0]||null;
  console.log(JSON.stringify({seed,mode,knob,gates,day:result.day,over:result.over,rankAt,initial,rep,ledger,samples,ending,endings,calDay:result.calDay,campaigns:campaigns.length}));
}
