'use strict';
const assert=require('node:assert/strict'),start=require('./seal_timing.js');
function crisis(){
 const game=start(2),{G}=game;
 G.breakSeal(G.sealsOf('church')[0],'church');
 G.invasionYear();
 return game;
}
{
 const {G,s}=crisis(),rows=G.supplyLines(),cost=s.frontSupply.cost;
 assert.equal(rows.length,5);
 assert.equal(cost,4800);
 const [first,second]=rows;
 assert.equal(G.supplyFront(),false);
 assert.equal(s.gold,450);
 const card=G.postDefense(first.p);
 assert.equal(card.crisisRate,20);
 assert.equal(G.postSeal('church').crisisRate,undefined);
 s.gold=5*cost;
 assert.ok(G.supplyFront(first.p));
 assert.equal(G.supplyFront(first.p),false);
 G.invasionYear();
 assert.ok(G.supplyLines()[0].paid);
 assert.ok(G.supplyFront());
 assert.equal(s.accounts.supply,5*cost);
 assert.equal(s.gold,0);
 for(const l of s.invasion.lines)l.wins=l.slots;
 s.day++;G.invasionYear();
 assert.equal(G.owner(second.p),second.f);
 assert.ok(!s.invasion);
 assert.ok(G.supplyLines().length);
 assert.ok(G.supplyLines().every(l=>!l.paid));
 const abandoned=G.supplyLines().find(l=>!G.isGuardedCapital(l.p,s.calamity));
 s.provinces[abandoned.p].control=100;
 s.day++;G.invasionYear();
 assert.equal(G.owner(abandoned.p),s.calamity);
}
{
 const {G,s}=crisis();
 const l=s.invasion.lines.find(x=>!G.isGuardedCapital(x.p,s.calamity));
 l.wins=l.slots;
 s.day++;G.invasionYear();
 assert.equal(G.owner(l.p),s.calamity);
}
{
 const {G,s}=crisis(),l=G.supplyLines()[0];
 s.calamity=null;
 s.day++;G.invasionYear();
 assert.equal(G.owner(l.p),l.f);
 assert.equal(G.supplyLines().length,0);
}
{
 const a=crisis(),b=crisis(),p=a.G.supplyLines()[0].p;
 const opts={province:p,type:'warDefense',issuer:a.G.owner(p),target:a.s.calamity};
 b.s.calamity=null;
 assert.equal(a.G.makeContract(opts).reward,Math.round(b.G.makeContract(opts).reward*.2));
}
{
 const {G,s}=crisis();
 s.gold=s.frontSupply.cost;
 const p=G.supplyLines()[0].p;
 assert.ok(G.supplyFront(p));
 assert.ok(G.save()&&G.load());
 assert.ok(G.supplyLines().find(l=>l.p===p).paid);
 assert.equal(G.supplyFront(p),false);
 G.state.day+=15;G.invasionYear();
 assert.equal(G.state.frontSupply.cost,9300);
}
console.log('Annual supply, shortages, defense, collapse, recovery and wartime pay passed');
