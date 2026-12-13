'use strict';
const assert=require('node:assert/strict'),{run}=require('../bot');
function classify(s){
 const enemy=s?.groups?.filter(g=>g.side===1).flatMap(g=>g.units);
 if(!enemy)return 'unknown';
 if(enemy.some(u=>u.boss||u.rank==='boss'))return 'boss';
 if(enemy.some(u=>u.unique&&u.capKey))return 'deputy';
 if(enemy.some(u=>u.bigMon))return 'bigMon';
 if(enemy.some(u=>u.captain||u.leader||u.rank==='leader'))return 'captain';
 return 'ordinary';
}
module.exports={classify};
if(require.main!==module)return;
const [lo,hi]=process.argv.slice(2,4).map(Number),mode=process.argv[4]||'battle';assert(Number.isInteger(lo)&&lo>0&&hi>=lo);
for(let seed=lo;seed<=hi;seed++){
 const fights=[],dates={};
 const r=run(seed,365,'default',{resolve:mode,shadow:false,knobs:JSON.parse(process.env.D8_KNOBS||'{}'),
  onStart(g){
   const f=g.nextDay;g.nextDay=function(){
    const v=f.call(this),{day,gold,rep}=this.state;
    if([60,90,120,180].includes(day))dates[day]={gold,rep,rank:this.rank()?.name};
    return v;
   };
  },
  onReport(x,g,{Stats}){
   const c=x.quest,b=x.battle;
   fights.push([g.state.day,c.id,Stats.kindOf(c),b?.band??null,+(['great','success'].includes(x.outcome)),
    x.gold,+!!c.campaign,+!!c.final,classify(b?.spec),b?.hash??null]);
  }});
 console.log(JSON.stringify({seed,r,dates,fights}));
}
