'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
process.env.SIM_PACE_KNOBS='{"on":true}';
const {mulberry,makeScript}=require('../bot');
const ls=new Map(),M=Object.create(Math);M.random=mulberry(22);
const ctx=vm.createContext({console,Math:M,localStorage:{setItem:(k,v)=>ls.set(k,v),getItem:k=>ls.get(k)??null,removeItem:k=>ls.delete(k)}});
makeScript(['battle.js']).runInContext(ctx);
const {G,H,W,R,P}=vm.runInContext('({G:Game,H:HEROES,W:WORLD,R:HERO_REWARDS,P:HERO_PACE})',ctx);
G.newGame();G.chooseStarter('baren'); const S=G.state;
assert.equal(S.paceRule,5);
const truths=Array.from(W.eras||[]).flatMap(e=>Array.from(e.truths||[])).filter(t=>{
 const [kind,key]=t.unlock.split(':');return kind==='story'&&H[key];
});
const truthKeys=[...new Set(truths.map(t=>t.unlock))];
const landmark=Array.from(G.lmIdx().all).filter(l=>l.owner?.needs?.startsWith('story:')&&H[l.owner.needs.split(':')[1]]);
const result={pool:{size:{},badHealer:[],badFaction:[],badClass:[],truthRecordsByKey:{},permanentLore:{},permanentLandmark:{}},hero:{}};
const tally=(o,k)=>{o[k]=(o[k]||0)+1;};
for(const t of truths)tally(result.pool.truthRecordsByKey,t.unlock);
for(let seed=1;seed<=4096;seed++){
 const plan=Array.from(G.heroPlan(seed));const p=plan.map(x=>x.k);assert(plan.every(x=>x.at>=1&&x.at<=5));assert(plan.some(x=>x.at===1)&&plan.some(x=>x.at===5));tally(result.pool.size,p.length);
 assert.equal(new Set(p).size,p.length);assert.deepEqual(p,Array.from(G.pickHeroPool(seed)));
 if(!p.some(k=>H[k].cls==='cleric'))result.pool.badHealer.push(seed);
 const f=p.map(k=>H[k].faction).filter(Boolean),cl=new Map();
 if(new Set(f).size!==f.length)result.pool.badFaction.push(seed);
 for(const k of p){const c=H[k].cls;cl.set(c,(cl.get(c)||0)+1);}
 if([...cl.values()].some(n=>n>=3))result.pool.badClass.push(seed);
 for(const key of truthKeys)if(!p.includes(key.split(':')[1]))tally(result.pool.permanentLore,key);
 for(const t of landmark)if(!p.includes(t.owner.needs.split(':')[1]))tally(result.pool.permanentLandmark,t.owner.needs);
}
for(const [k,h] of Object.entries(H)){
 const m=G.makeHero(k); S.mercs.push(m);const hs=S.heroes[k];
 const row=result.hero[k]={band:G.heroAt(k),length:h.chapters.length,join:m.level,firstCap:G.levelCap(m),phases:[],opt:R[h.hcls]?.opt?.kind};
 assert.equal(m.level,Math.max(1,P.joinLv[G.heroAt(k)]||0));
 for(let i=0;i<h.chapters.length;i++){
  m.bond=P.bond[i];m.level=P.gate[i]-1;assert(!G.heroChapterReady(m,i,h.chapters[i]));
  m.level=P.gate[i];assert(G.heroChapterReady(m,i,h.chapters[i]));
  G.completeStory({hero:k,ch:i});assert.equal(hs.ch,i+1);
  row.phases.push({index:G.heroIdx(m),cap:G.levelCap(m),kit:G.heroActs(m,true).map(a=>a.name),passives:G.heroPassives(m).map(p=>p.name),sig:m.equip.sig?.name??null});
  assert(m.equip.sig && m.equip.sig.hero===k);
 }
 assert.equal(G.levelCap(m),60);assert.equal(G.heroIdx(m),3);
}
assert(G.save());assert(G.load());
assert.deepEqual(Array.from(G.state.heroPool),Array.from(S.heroPool));
for(const m of G.state.mercs.filter(m=>m.hero)){
 assert.equal(m.equip.sig.hero,m.hero);assert.equal(G.levelCap(m),60);assert.equal(G.heroIdx(m),3);
}
console.log(JSON.stringify(result,null,2));
