'use strict';
// Exact natural bot policy and RNG use; only override the selected founder.
const vm=require('node:vm'),assert=require('node:assert/strict'),{run}=require('../bot');
const [key,lo,hi]=process.argv.slice(2);
assert(Number.isInteger(+lo)&&Number.isInteger(+hi)&&+hi>=+lo&&+lo>0);
for(let seed=+lo;seed<=+hi;seed++){
 const dates={},reach={2:null,3:null},early={60:{n:0,won:0,disaster:0},120:{n:0,won:0,disaster:0}};
 let starterId,starterLv10=null,difficulty=null,deaths=0,injuries=0,injuryDays=0;
 function observe(g){
  const {day,gold,mercs}=g.state;
  if([60,90,120].includes(day))dates[day]={gold};
  for(const rank of [2,3])if(reach[rank]===null&&g.rankIndex()>=rank)reach[rank]=day;
  if(starterLv10===null&&mercs.some(m=>m.id===starterId&&m.level>=10))starterLv10=day;
 }
 const r=run(seed,365,'default',{resolve:'battle',shadow:false,
  onStart(g,ctx){
   assert(vm.runInContext('STARTER_CAPTAINS',ctx).includes(key),key);
   difficulty=vm.runInContext('STARTER_DIFFICULTY',ctx)[key];
   assert([1,2,3].includes(difficulty));
   const choose=g.chooseStarter;
   g.chooseStarter=function(){
    const result=choose.call(this,key);
    const m=this.state.mercs.find(m=>m.cap===key);assert(m,key);starterId=m.id;
    g.chooseStarter=choose;observe(this);return result;
   };
   const day=g.nextDay;
   g.nextDay=function(){const result=day.call(this);observe(this);return result;};
  },
  onDay(g){observe(g);},
  onReport(x,g){
   for(const d of [60,120])if(g.state.day<=d){
    early[d].n++;early[d].won+=+['great','success'].includes(x.outcome);
    early[d].disaster+=+(x.outcome==='disaster');
   }
   for(const m of x.members||[]){deaths+=+!!m.dead;injuries+=+!!m.injury;injuryDays+=m.injury||0;}
   observe(g);
  }
 });
 console.log(JSON.stringify({key,seed,difficulty,end:r.over,endDay:r.day,dates,reach,starterLv10,early,deaths,injuries,injuryDays,fallen:r.fallen}));
}
