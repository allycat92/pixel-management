'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('./bot.js'), script=makeScript(['battle.js']);
function start(seed=1){
 const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),localStorage:{getItem(){return null},setItem(){},removeItem(){}}});
 script.runInContext(ctx);
 const G=ctx.Game;
 G.yearTurns=true;G.newGame('battle');G.chooseStarter(ctx.STARTER_CAPTAINS[(seed-1)%ctx.STARTER_CAPTAINS.length]);
 const s=G.state,B=vm.runInContext('Battle',ctx),co=G.ownCompanies()[0];
 const party=[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
 const [issuer,target]=seed%2?['crown','north']:['north','crown'];
 const small=G.makeContract({province:'frost',issuer,target,type:'siege',level:3});
 const cp={id:s.nextId++,attacker:target,defender:issuer,slots:1};
 const big=G.campaignCard(cp,'frost','defense',issuer,target,3);
 return {G,B,party,small,big};
}

const n=Number(process.argv[2]||108),first=Number(process.argv[3]||1);
assert.ok(Number.isInteger(n)&&n>1&&Number.isInteger(first)&&first>=1);
const plans=['center','left','right','reserve','focus','guard'];
const out={};
for(const key of ['small','big']){
 const wins=plans.map(()=>0),gain=wins.slice(),loss=wins.slice(),down=wins.slice();
 const crown=wins.slice();
 let deployed=0;
 for(let i=first;i<first+n;i++){
  const game=start(i),{G,B,party}=game;
  const frozen=G.muster(game[key],party);
  assert.equal(frozen.armySize,key==='small'?30:50);
  let base;
  for(const [j,plan] of plans.entries()){
   const spec=JSON.parse(JSON.stringify(frozen)),own=spec.groups.find(g=>g.kind==='own');
   if(j<4) own.deployment=plan;
   else for(const u of own.units) if(u.tactics) u.tactics.directive=plan;
   const rec=B.run(spec),won=Number(rec.winner===0);
   if(!j)base=won;
   if(plan==='reserve'&&rec.frontLog.some(e=>e.text.includes('예비대 투입')))deployed++;
   if(rec.frontLog.some(e=>e.side===0&&e.text.includes('전선 붕괴')))down[j]++;
   wins[j]+=won;
   if(i%2) crown[j]+=won;
   if(won>base)gain[j]++;
   if(won<base)loss[j]++;
  }
 }
 out[key]={wins,gain,loss,down,deployed,crown};
}
console.log(JSON.stringify({n,first,plans,out}));
