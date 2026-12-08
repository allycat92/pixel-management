'use strict';
// SIM_ROOT=<checkout> node tools/sim/measure/d34_timing_probe.js <seed> <day> [off|base]
const path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.SIM_ROOT||path.resolve(__dirname,'../../..');
process.env.SIM_ROOT=root;
const arm=process.argv[4]||'base';assert(['off','base'].includes(arm));
process.env.SIM_UNIT_KNOBS=process.env.SIM_PACE_KNOBS='{"on":true}';
if(arm==='base'){process.env.SIM_SCOUT_KNOBS='{"on":true}';process.env.SIM_SCOUT_BOT='base';}
else {delete process.env.SIM_SCOUT_KNOBS;delete process.env.SIM_SCOUT_BOT;}
const {run}=require(path.resolve(root,'tools/sim/bot.js'));
const seed=+(process.argv[2]||24),at=+(process.argv[3]||158),through=at+1;
assert(Number.isInteger(seed)&&seed>=1&&Number.isInteger(at)&&at>=2&&at<=400);
const rows=[],seen=new WeakSet(),interesting=[at-1,at,at+1];
run(seed,through,'all',{resolve:'battle',onStart(G){
 for(const method of ['capEventJoin','capTrialVisit','tbRecruitDaily','capTrialDaily','capVisit','captainJoin']){
  const orig=G[method];
  G[method]=function(...args){
   const s=this.state,q0=new Set(s.pendingReports),day=s.day;
   const v=orig.apply(this,args);
   if(interesting.includes(day)){
    const added=s.pendingReports.filter(r=>!q0.has(r)&&r.captain&&!seen.has(r)).map(r=>{seen.add(r);return {cap:r.captain,title:r.title,kicker:r.kicker||null};});
    if(added.length)rows.push({day,method,key:typeof args[0]==='string'?args[0]:null,freeDay:s.capFreeDay||null,added});
   }
   return v;
  };
 }
}});
console.log(JSON.stringify({arm,seed,at,rows},null,2));
