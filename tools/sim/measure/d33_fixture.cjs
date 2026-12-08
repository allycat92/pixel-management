'use strict';
// node tools/sim/measure/d33_fixture.cjs off|scout seed targetDay questId out.json
// Actual campaign result with only its disposable viewing slot selected; no game code modifications.
const fs=require('node:fs');
const [mode,seedArg,dayArg,idArg,out]=process.argv.slice(2),seed=+seedArg,day=+dayArg,id=+idArg;
if(!['off','scout'].includes(mode)||!Number.isInteger(seed)||!Number.isInteger(day)||!Number.isInteger(id)||!out)throw Error('bad fixture arguments');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_UNIT_KNOBS=process.env.SIM_PACE_KNOBS='{"on":true}';
if(mode==='scout'){process.env.SIM_SCOUT_KNOBS='{"on":true}';process.env.SIM_SCOUT_BOT='base';}
const {run}=require('../bot.js');
let found=false;
run(seed,day+1,'all',{resolve:'battle',onReport(r,G){
 if(found||G.state.day!==day||r.quest.id!==id)return;
 const save=JSON.parse(JSON.stringify(G.state));save.pendingReports=[];save.reportSlot={item:r,stage:'battle'};
 fs.writeFileSync(out,JSON.stringify({save,meta:{mode,seed,day,id,title:r.quest.title,hash:r.battle?.hash}}));
 found=true;
 console.log(mode,seed,day,id,r.quest.title,r.battle?.hash);
}});
if(!found)throw Error('native fixture not found');
