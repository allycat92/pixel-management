'use strict';
// Autonomous world turns only. No guild income, battles or player interventions.
const vm=require('node:vm'),{makeScript,mulberry}=require('./bot.js'),script=makeScript(['battle.js']);
function start(seed,origin){
 const saves=new Map();
 const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),localStorage:{getItem:k=>saves.get(k)||null,setItem:(k,v)=>saves.set(k,v),removeItem:k=>saves.delete(k)}});
 script.runInContext(ctx);
 const G=ctx.Game;
 G.yearTurns=true;G.newGame('battle');
 if(origin&&!G.beginDirector(origin,'에린'))throw Error('director');
 G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
 return {G,s:G.state,ctx};
}
module.exports=start;
if(require.main===module){
 const rows=[];
 for(let seed=1;seed<=Number(process.argv[2]||40);seed++){
  const {G,s}=start(seed);
  if(process.argv.includes('--no-feuds'))G.fiefYear=()=>{};
  for(;s.day<=100&&!s.over;s.day++){
   G.worldDaily();
   if(s.day%7===1&&!s.over)G.worldWeekly();
   s.pendingReports.length=0;
  }
  const first=kind=>Object.values(s.seals||{}).find(x=>x.result===kind);
  const big=first('rise'),small=first('scourge');
  rows.push([seed,big?.day,big?.by,small?.day,small?.by,G.provincesOf('crown').length,s.over,s.cornered?.[big?.by]?.how]);
 }
 console.log(JSON.stringify(rows));
}
