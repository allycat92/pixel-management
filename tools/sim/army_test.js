'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('./bot.js'), script=makeScript(['battle.js']);
function start(seed=1){
 const saves=new Map();
 const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),localStorage:{getItem:k=>saves.get(k)||null,setItem:(k,v)=>saves.set(k,v),removeItem:k=>saves.delete(k)}});
 script.runInContext(ctx);
 const G=ctx.Game;
 G.yearTurns=true;G.newGame('battle');G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
 const s=G.state,B=vm.runInContext('Battle',ctx),co=G.ownCompanies()[0];
 const party=[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}];
 const small=G.makeContract({province:'frost',issuer:'crown',target:'north',type:'siege',level:3});
 const cp={id:s.nextId++,attacker:'crown',defender:'north',slots:1};
 const recon=G.campaignCard(cp,'frost','attack','crown','north',3);
 const big=G.campaignCard(cp,'frost','defense','north','crown',3);
 const assault=ops=>G.siegeCard(recon.operation.base,'assault',['recon',...ops],['recon',...ops]);
 return {G,s,B,party,small,recon,big,assault};
}
const count=(spec,side)=>spec.groups.filter(g=>g.side===side).reduce((n,g)=>n+g.units.length,0);
for(const key of ['small','big']){
 const game=start(),{G,s,B,party}=game,c=game[key],n=key==='small'?30:50;
 s.contracts.unshift(c);
 assert.equal(G.armySize(c),n);
 assert.ok(G.dispatch(c.id,party));
 const spec=s.missions[0].spec;
 assert.equal(spec.armySize,n);
 assert.equal(count(spec,0),n);
 assert.equal(count(spec,1),n);
 assert.ok(spec.groups.every(g=>g.units.length>=3&&g.units.length<=5));
 const st=B.begin(spec);
 assert.equal(st.units.length,n*2);
 for(const u of st.units){
  assert.ok(u.x>0&&u.x<320&&u.y>=80&&u.y<=170);
  assert.ok(st.units.every(v=>v===u||Math.hypot(v.x-u.x,v.y-u.y)>4));
 }
 assert.ok(G.save()&&G.load());
 assert.equal(JSON.stringify(G.state.missions[0].spec),JSON.stringify(spec));
 for(let i=0;i<6&&G.state.missions.length;i++)assert.ok(G.dayRun());
 const report=G.state.pendingReports.find(r=>r.battle);
 assert.ok(report?.battle);
 assert.equal(report.members.length,party[0].memberIds.length);
 const result=B.run(JSON.parse(JSON.stringify(report.battle.spec)));
 assert.equal(result.hash,report.battle.hash);
 assert.equal(result.units.length,n*2);
 assert.ok(result.units.every(row=>row.every(Number.isFinite)));
 console.log(n,'v',n,result.end,result.t,result.hash);
}
{
 const {G,s,B,party,small,recon,assault}=start(2);
 assert.equal(G.armySize(recon),0);
 assert.equal(G.armySize({...small,type:'warDefense'}),30);
 for(const extra of [{war:false},{type:'envoy'},{boss:true},{kings:true},{final:true},{enemy:'wolf'}])
  assert.equal(G.armySize({...small,...extra}),0);
 const a=G.muster(assault([]),party),b=G.muster(assault(['supplies','reserves']),party);
 assert.equal(count(a,1),50);assert.equal(count(b,0),50);
 assert.ok(count(b,1)<50);
 assert.equal(B.run(b).units.length,count(b,1)+50);
 assert.ok(!G.muster(recon,party).armySize);
}
console.log('army_test: deployment, saves, campaign operations, return and replay passed');
