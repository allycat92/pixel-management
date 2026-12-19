'use strict';
const assert=require('node:assert/strict'),start=require('./seal_timing.js');
function game(origin='merchant'){
 const g=start(11);
 assert.equal(g.G.director(),undefined);
 assert.ok(g.G.beginDirector(origin,'나리'));
 assert.equal(g.G.beginDirector(origin,'duplicate'),false);
 return g;
}
{
 const {G,ctx}=start(22);
 G.newGame('battle');
 assert.ok(G.beginDirector('noble','단장'));
 G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
 assert.ok(G.director()&&G.save()&&G.load());
 assert.equal(G.director().name,'단장');
}
for(const key of ['merchant','officer','scholar','noble','veteran','pioneer']){
 const {G}=game(key);
 const skill=G.directorOrigins[key][1];
 assert.equal(G.directorSkill(skill),30);
 const fields=G.directorSkills[skill];
 assert.equal(fields.length,3);
 assert.ok(fields.every(v=>typeof v==='string'&&v.trim()));
}
{
 const {G,s}=game();
 assert.ok(G.branchExpense(19)<6441);
 for(let i=0;i<12;i++)G.directorLearn('command',1,'veteran');
 assert.equal(G.directorSkill('command'),9);
 assert.ok(G.directorHas('veteran'));
 for(const [k,n] of [['envoy',3],['iron',5],['shield',10]])for(let i=0;i<n;i++)G.directorLearn('trust',0,k);
 assert.equal(G.director().traits.length,3);
 assert.equal(G.directorHas('shield'),false);
 assert.ok(G.directorOrder('draft'));
 assert.equal(s.mercs.length,5);
 assert.equal(s.gold,250);
 assert.ok(G.save()&&G.load());
 assert.ok(!G.directorOrder('envoy','north'));
 assert.equal(G.director().name,'나리');
}
{
 const {G,s,ctx}=game('scholar');
 const p=G.makeProspect(42,'home','home','archer',1,3,0);
 assert.equal(p.w,2);
 const m=s.mercs[0],xp=m.exp;
 assert.ok(G.directorOrder('train'));assert.ok(m.exp>xp);
 assert.ok(G.nameDirectorHeir('family'));
 assert.ok(!G.handoverDirector('family'));
 s.day+=10;s.gold=600;
 const f=require('node:vm').runInContext('FACTION_KEYS',ctx).find(x=>G.standingAfter(x,5,false)>G.standing(x));
 const before=G.standing(f);
 assert.ok(G.directorOrder('envoy',f));assert.ok(G.standing(f)>before);
 const preview=G.directorSuccessor('family');
 assert.ok(G.handoverDirector('family'));
 assert.deepEqual(G.director().skills,preview.skills);
 assert.ok(!G.directorOrder('award'));
 assert.equal(G.director().generation,2);
 assert.equal(G.director().legacy.eye,6);
 s.day++;m.morale=30;
 assert.ok(G.directorOrder('award'));assert.equal(m.morale,40);
}
for(const retired of [false,true]){
 const {G,s}=game();
 s.day+=15;
 const m=s.mercs.find(x=>G.isCaptain(x)),id=String(m.id);
 const team=G.company(m.companyId);
 if(retired)assert.ok(G.retire(m.id));
 assert.ok(G.nameDirectorHeir(id));
 if(!retired){
   m.status='quest';assert.ok(!G.handoverDirector(id));m.status='idle';
 }
 assert.ok(G.handoverDirector(id));
 assert.equal(G.director().name,m.name);
 assert.ok(!G.members(team).includes(m));
 assert.equal(s.alumni.filter(a=>a.memberId===m.id).length,1);
 assert.ok(!G.directorCandidates().some(c=>c.id===id));
 assert.ok(G.save()&&G.load());
 assert.equal(G.director().member,m.id);
 G.state.day+=10;
 assert.ok(G.nameDirectorHeir('family')&&G.handoverDirector('family'));
 assert.equal(G.director().history.length,2);
 assert.ok(!G.directorCandidates().some(c=>c.id===id));
}
{
 const {G,s}=game('pioneer');
 G.breakSeal(G.sealsOf('north')[0],'north');G.invasionYear();
 assert.ok(s.frontSupply.cost<4800);
 const p=G.supplyLines()[0].p;
 s.gold=10000;s.provinces[p].control=50;
 assert.ok(!G.directorOrder('reinforce',p));
 assert.ok(G.supplyFront(p)&&G.directorOrder('reinforce',p));
 assert.equal(s.provinces[p].control,70);
}
{
 const {G,s}=game();
 G.directorOrder('draft');
 for(let i=0;i<4;i++){s.pendingReports=[];G.advanceTurn();}
 assert.equal(s.annualReports[0].director,200);
 assert.equal(G.director().growth.eye,undefined);
}
console.log('Director origins, growth, traits, orders, succession and saves passed');
