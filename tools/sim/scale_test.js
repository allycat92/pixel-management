'use strict';
const assert=require('node:assert/strict'),start=require('./seal_timing.js');
{
 const {G,s}=start(1);
 assert.equal(G.branchExpense(),0);
 assert.equal(G.branchExpense(19),6441);
 s.branches.wheat=s.branches.riverford=true;
 const f=G.paydayForecast(),before=s.gold;
 assert.equal(f.admin,66);
 assert.equal(f.need,G.paydayTotal());
 s.day++;G.weeklyPayday();
 assert.equal(s.gold,before-f.deduct);
 assert.equal(s.accounts.admin,f.admin);
}
{
 const {G,s}=start(3),t=G.ownCompanies()[0],p=G.stationOf(t);
 const job=()=>G.quoteLocal({post:p,province:p,issuer:'locals',type:'hunt',cat:'monster',reward:1000});
 const fixed=job();
 s.jobLoad={[p]:{year:1,value:8}};
 assert.equal(job().reward,550);
 assert.equal(G.quoteLocal(fixed).reward,1000);
 assert.equal(G.localLoad('wheat'),0);
 assert.equal(G.quoteLocal({...job(),reward:1000,localRate:null,raidSize:50}).reward,1000);
 s.day+=3;assert.equal(job().reward,910);
 s.day++;assert.equal(job().reward,1000);
 const c=G.quoteLocal({...G.makeContract({type:'hunt',province:p,issuer:'locals',level:1,size:3}),post:p});
 s.contracts.unshift(c);
 assert.ok(G.dispatch(c.id,[{companyId:t.id,memberIds:G.availableMembers(t).map(m=>m.id)}]));
 assert.equal(G.localLoad(p),1);
 const m=G.leader(t);
 const profile=(trait,level)=>G.commandPolicy({...m,level,trait,trait2:null,trait3:null,legacyTrait:null,taughtStyle:null,bookStyle:null});
 assert.ok(profile('cautious',10).fatigue<profile('reckless',10).fatigue);
 assert.ok(profile('focused',15).chance>profile('focused',1).chance);
 assert.ok(G.save()&&G.load());assert.equal(G.localLoad(p),1);
}
{
 const {G,s}=start(1);s.day=3;G.fiefYear();
 const {start:day,a,b}=s.feud,old=G.houseBond(a,b);
 const cost=G.peaceCost(),gold=s.gold;
 assert.ok(cost>0&&G.brokerFeud(day));assert.equal(s.gold,gold-cost);
 assert.equal(G.houseBond(a,b),old+30);assert.equal(G.houseFavor(a),6);
 assert.ok(!G.brokerFeud(day));
 for(;s.day<50;s.day++)G.armsYear();
 const arms=G.arms(a);
 assert.ok(arms.fort&&arms.troops);
 const cash=arms.fund;G.armsYear();const fund=arms.fund;G.armsYear();assert.equal(arms.fund,fund);
 assert.ok(cash>=0);
 const t=G.ownCompanies()[0],party=[{companyId:t.id,memberIds:G.availableMembers(t).map(m=>m.id)}];
 const card=G.makeContract({type:'raid',issuer:'crown',province:'wheat',level:3});
 const front=n=>G.muster({...card,feudId:3,mobilized:n},party).groups.find(g=>g.side===1);
 assert.equal(front(0).units.length,3);assert.equal(front(2).units.length,5);
}
{
 const {G,s}=start(2);G.breakSeal(G.sealsOf('church')[0],'church');s.day+=18;G.invasionYear();
 const w=s.invasion,l=w.lines[0],c=G.postDefense(l.p);
 assert.equal(w.escalation,5);
 const t=G.ownCompanies()[0],party=[{companyId:t.id,memberIds:G.availableMembers(t).map(m=>m.id)}];
 const enemies=x=>G.muster(x,party).groups.filter(g=>g.side===1).flatMap(g=>g.units);
 const prev=enemies({...c,invasion:{...c.invasion,escalation:0}}),now=enemies(c);
 assert.ok(now[0].st.hp>prev[0].st.hp&&now[0].st.atk>prev[0].st.atk);
 assert.ok(now.length>=prev.length&&now.slice(1).some(u=>u.bigMon));
}
console.log('Administration, demand, delegation, armories, mediation and invasion escalation passed');
