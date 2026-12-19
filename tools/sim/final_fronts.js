'use strict';
// Controlled endgame combat fixture. No campaign earnings or recruitment assumed.
const assert=require('node:assert/strict'), vm=require('node:vm');
const start=require('./seal_timing');
function fixture(faction,seed=1){
 const {G,s,ctx}=start(seed,'officer'), get=x=>vm.runInContext(x,ctx);
 const {Stats,Battle,CLASS_WEAPON,PROMOTIONS,MASTERS,HEROES}=get('({Stats,Battle,CLASS_WEAPON,PROMOTIONS,MASTERS,HEROES})');
 const rng=Stats.rng(seed+1321), heroes=Object.keys(HEROES);
 const keys=['titan','windhunter','shadowqueen','dragonslayer','archmagus','lightbearer','crusader','elfwarden'];
 const party=[];
 const base=G.ownCompanies()[0];
 s.companies=s.companies.filter(t=>!t.own);s.mercs=[];
 for(let i=0;i<16;i++){
   const key=keys[i]||['beastmaster','runesmith','demonhunter','purifier','censer','rootkeeper','arbalest','blademaster'][i-8], hero=heroes[i];
   if(i<8)assert([3,4].includes(G.captainMerit(key).tier));
   const lead=G.makeNamedCaptain(key,1,rng), aide=G.makeHero(hero,rng);
   Object.assign(s.heroes[hero],{ch:3,hired:true});
   const team={...base,id:s.nextId++,leaderId:lead.id,aideId:aide.id,cohesion:100,name:'Company '+i};
   s.companies.push(team);
   const members=[lead,aide,...['warrior','cleric',i%2?'archer':'mage'].map(cls=>{
     const m=G.makeUnit(cls,10,rng,{gv:95}), adv=PROMOTIONS[cls][0].key;
     G.applyPromotion(m,adv);
     while(m.level<20)G.levelUp(m,true,rng);
     G.applyMaster(m,MASTERS[adv][0].key);
     return m;
   })];
   for(const m of members){
     m.companyId=team.id;m.morale=100;s.mercs.push(m);
     while(!G.atCap(m))G.levelUp(m,true,rng);
     for(const b of [CLASS_WEAPON[m.cls],['cleric','mage'].includes(m.cls)?'robe':'leather','ring']){
       const item=G.makeItem(b,5,rng);m.equip[item.slot]=item;
     }
   }
   assert(G.isAide(aide,team));assert.equal(aide.level,G.levelCap(aide));
   party.push({companyId:team.id,memberIds:members.map(m=>m.id)});
 }
 G.breakSeal(G.sealsOf(faction)[0],faction);G.checkFinalBattle();
 return {G,s,party,Battle};
}
function orders(G,c,party,mixed){
 const p=G.finalPattern(c);
 return party.slice(0,G.dispatchSlots(c)).map((u,i)=>{
   if(!mixed)return u;
   const deployment=['center','left','right','center','left','right','left','right'][i];
   const [base,rage,frenzy]=[p,...p.phases].map(({skill:a})=>deployment==='center'?'rotate':a.evade?'scatter':a.block?'screen':'rotate');
   return {...u,deployment,directive:base,plan:{base,rage,frenzy}};
 });
}
function sample(f,n,slot,mixed,offset=0,expanded=false){
 const {G,s,party,Battle}=fixture(f,1+offset);
 if(slot===4){s.kingsDown={[s.calamity]:[0,1,2,3]};G.checkFinalBattle();}
 if(expanded){
   G.breakSeal(G.sealsOf('north')[0],'north');
   s.scourge.idle=5;
   for(const k of ['cities','elves','clans'])G.setOwner(G.provincesOf(k)[0],s.calamity);
 }
 const c=s.contracts.find(x=>x.endgame?.slot===slot);
 const {held,joined}=G.finalPattern(c);
 assert.equal(G.dispatch(c.id,orders(G,c,party,mixed)),true);
 const spec=s.missions.at(-1).spec;
 const friends=spec.groups.filter(g=>!g.side).flatMap(g=>g.units), foe=spec.groups.find(g=>g.side).units[0];
 assert.equal(friends.length,c.raidSize);
 const generals=friends.filter(u=>u.general).length;
 if(slot===4){
   assert.equal(generals,10);
   assert.equal(friends.filter(u=>u.champ===4).length,10);
   assert.equal(friends.filter(u=>u.level===60).length,40);
 }
 let wins=0,hp=0,t=0;
 for(let j=0;j<n;j++){
   const st=Battle.begin(JSON.parse(JSON.stringify({...spec,seed:spec.seed+j})));
   while(!st.over)Battle.step(st);
   wins+=+(st.winner===0);hp+=Math.max(0,st.raidBoss.hp)/st.raidBoss.maxHp;t+=st.t;
 }
 console.log(JSON.stringify({f,slot,offset,mixed,held,joined,generals,n,wins,hp:+(hp/n).toFixed(3),seconds:+(t/n).toFixed(1),stats:foe.st}));
}
if(require.main===module){
 const [n='1',slots='4',modes='1',offset='0']=process.argv.slice(2);
 for(const f of ['crown','church'])for(const i of slots)for(const m of modes)sample(f,+n,+i,!!+m,+offset,process.argv.includes('--expanded'));
}
module.exports={fixture,orders,sample};
