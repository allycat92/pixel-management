#!/usr/bin/env node
'use strict';
const fs=require('node:fs'), path=require('node:path');
const root=process.env.Q123_SOURCE||path.join(__dirname,'src');
const {run}=require(path.join(root,'tools/sim/bot.js'));
const seed=Number(process.argv[2]),day=Number(process.argv[3]||60),dest=process.argv[4],expected=process.env.SIM_SCOUT_KNOBS?1:0;
try{
 const end=run(seed,day+1,'all',{resolve:'battle',shadow:false,onDay(G,ctx){const s=G.state;if(s.day===day){
  if(+!!s.scoutRule!==expected||s.paceRule!==8||s.unitRule!==2||ctx.Stats.MOR.ON!==1||s.over)throw Error('wrong save mode '+JSON.stringify({rule:s.scoutRule,pace:s.paceRule,unit:s.unitRule,expected,mor:ctx.Stats.MOR.ON,over:s.over}));
  const raw=JSON.stringify(s);fs.writeFileSync(dest,raw);
  console.log(JSON.stringify({seed,day,expected,gold:s.gold,rank:G.rank().name,comps:G.ownCompanies().map(x=>[x.id,G.members(x).length]),k:s.calamity,rumor:Object.values(s.captains||{}).filter(x=>x.rumor!=null).length}));
  throw new Error('captured');
 }}});
 if(end)throw Error('ended before capture: '+JSON.stringify([end.over,end.day]));
}catch(e){if(e.message!=='captured')throw e;}
