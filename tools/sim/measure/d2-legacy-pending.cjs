const fs=require('node:fs'),vm=require('node:vm');
const [root,base,fixture,out]=process.argv.slice(2);
const B0=require(base+'/tools/sim/bot.js');
const P=require(root+'/tools/sim/bot.js');
const c=vm.createContext({console,localStorage:{getItem(){return null;},setItem(){}}});
P.makeScript(['battle.js']).runInContext(c);
if(fixture!=='-'){const s=JSON.parse(fs.readFileSync(fixture,'utf8'));console.log('pinned #11:',c.Battle.run(s.missions[0].spec));}
let changed=0,count=0,flips=0,newFound=false;
for(let seed=1;seed<=6;seed++)B0.run(seed,35,'default',{resolve:'battle',onStart(G,ctx){
 const d=G.dispatch;
 G.dispatch=function(id,units){
  const n=this.state.missions.length, ret=d.call(this,id,units);
  const mi=this.state.missions.find(x=>x.contract.id===id);
  if(n===this.state.missions.length||!mi?.spec)return ret;
  const a=ctx.Battle.run(mi.spec),b=c.Battle.run(mi.spec);
  count++;changed+=+(a.hash!==b.hash);
  flips+=+(a.winner!==b.winner);
  if(!newFound&&a.winner!==b.winner){newFound=true;
   fs.writeFileSync(out,JSON.stringify(this.state));console.log('winner flip',JSON.stringify({seed,day:mi.startDay,returnDay:mi.returnDay,id,mid:mi.id,title:mi.contract.title,spec:mi.spec.seed,old:[a.winner,a.hash,a.end],new:[b.winner,b.hash,b.end]}));}
  return ret;
 };
}});
console.log({count,changed,flips,newFound});
