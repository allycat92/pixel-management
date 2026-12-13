'use strict';
// HP-threshold sweep, identical opponent/seed across stage arms. Whole-group measure,
// not an estimate of the isolated personal contribution of an aura or a passive.
const assert=require('node:assert/strict'),vm=require('node:vm');
process.env.SIM_PACE_KNOBS='{"on":true}';
const {makeScript,mulberry}=require('../bot.js');
const ctx=vm.createContext({localStorage:{setItem(){},getItem(){return null;}},console,Math:Object.create(Math)});
makeScript(['battle.js']).runInContext(ctx);
const {Game:G,Battle:B,HEROES:H,HERO_CLASSES:C,HERO_REWARDS:R,PROMOTIONS:P,MASTERS:M}=vm.runInContext('({Game,Battle,HEROES,HERO_CLASSES,HERO_REWARDS,PROMOTIONS,MASTERS})',ctx);
const clean=m=>{m.exp=0;m.fatigue=0;m.morale=67;m.trait='none';m.equip={weapon:null,armor:null,trinket:null};return m;};
const level=(m,n)=>{while(m.level<n)G.levelUp(m,true);return m;};
function ordinary(cls,L){
 const m=clean(level(G.makeUnit(cls,1),L));
 G.applyPromotion(m,P[cls][0].key);G.applyMaster(m,M[m.adv][0].key);return m;
}
function fixture(key,L,ch,hero=true,omit=null){
 ctx.Math.random=mulberry(7417);
 G.newGame();G.setResolve('battle');assert(G.heroPace());
 const s=G.state,co=G.ownCompanies()[0],h=H[key],cls=h.cls;
 const leader=clean(level(G.makeNamedCaptain('blademaster',2),L));
 const placeholder=ordinary(cls,L);
 const tail=['warrior','archer','cleric','mage'].filter(c=>c!==cls).slice(0,3).map(c=>ordinary(c,L));
 let m=placeholder;
 if(hero){
   m=clean(G.makeHero(key));m.level=1;m.joinLv=0;m.bond=0;
   const base=C[h.hcls].base;Object.assign(m,{str:base.str,dex:base.dex,int:base.int,maxHp:base.hp,grow:{str:0,dex:0,int:0,hp:0}});
   s.heroes[key].ch=0;
 }
 s.mercs=[leader,m,...tail];co.leaderId=leader.id;co.aideId=m.id;
 s.mercs.forEach(x=>{x.companyId=co.id});
 if(hero){
   for(let i=0;i<ch;i++){level(m,Math.min(L,[10,15,20][i]));G.completeStory({hero:key,ch:i});}
   level(m,L);assert.equal(G.heroCh(m),ch);
   // Sensitivity arm: model the same story/level with only its slot or option absent.
   if(omit==='slot')m.equip.sig=null;
   if(omit==='option'){
    const original=G.heroPassives;
    G.heroPassives=function(x){return original.call(this,x).filter(p=>x.hero!==key||p!==R[h.hcls].opt);};
    try{return forge();}finally{G.heroPassives=original;}
   }
 }
 return forge();
 function forge(){
 const card=s.contracts.find(q=>q.type==='hunt'&&q.level===1)||s.contracts[0];
 const spec=G.muster(card,[{companyId:co.id,memberIds:s.mercs.map(x=>x.id)}]);
 const group=spec.groups.find(g=>g.kind==='own');
 assert.equal(group.units.length,5);
 const idx=group.units.findIndex(u=>u.aide);assert(idx>=0);
 return {spec,group,idx,roll:{general:G.power(m),hunt:G.power(m,'hunt'),battle:G.power(m,'battle')},index:hero?G.heroIdx(m):null,cap:G.levelCap(m),growth:G.growthOf(m)};
 }
}
const n=+(process.env.D22_KIT_SEEDS||32), omit=process.env.D22_KIT_OMIT||null;
assert([null,'slot','option'].includes(omit));
const normalize=process.env.D22_KIT_FIX_MULT==='1';
const disputed=Object.fromEntries(Object.entries(H).flatMap(([key,h])=>{
 const p=R[h.hcls].opt;
 return Object.entries(p.self||{}).filter(([k,v])=>['hp','atk','def'].includes(k)&&v>0&&v<1)
 .map(([k,v])=>[key,{stat:k,engineMultiplier:v,describedMultiplier:1+v,opt:p.name}]);
}));
if(normalize)for(const [key,x] of Object.entries(disputed))R[H[key].hcls].opt.self[x.stat]=x.describedMultiplier;
if(process.argv[2]==='inspect'){
 // Probe the existing and candidate multipliers in the actual frozen muster stats.
 for(const [key,x] of Object.entries(disputed)){
  const f=v=>{R[H[key].hcls].opt.self[x.stat]=v;const m=fixture(key,10,1);return m.group.units[m.idx].st[x.stat];};
  console.log(JSON.stringify({key,...x,live:f(x.engineMultiplier),neutral:f(1),candidate:f(x.describedMultiplier)}));
 } process.exit(0);
}
assert(n>=8&&n<=512);
function sweep(f,e){
 const other={...e.group,side:1,kind:'foe',name:'reference',companyId:65536};
 const input={...f.spec,rule:'field',terrain:'plains',limit:90};
 const frequencies={};
 function probe(hp,sample){
  const x=+hp.toFixed(4), group={...other,units:other.units.map(u=>({...u,st:{...u.st,hp:Math.max(1,Math.round(u.st.hp*x))}}))};
  let wins=0,dmg=0,heal=0;
  for(let seed=1;seed<=sample;seed++){
   const v=B.run({...input,seed,groups:[f.group,group]});
   wins+=+(v.winner===0);dmg+=v.units[f.idx][3];heal+=v.units[f.idx][6];
  }
  frequencies[x]=[wins,sample,dmg/sample,heal/sample];return wins;
 }
 let lo=.10,hi=4;
 for(let i=0;i<7;i++){const x=(lo+hi)/2;if(probe(x,Math.max(8,n/2))>=Math.max(8,n/2)/2)lo=x;else hi=x;}
 let a=Math.max(.02,(lo+hi)/2-.065),b=(lo+hi)/2+.065,wa=probe(a,n),wb=probe(b,n);
 for(let i=0;i<4&&!(wa>=n/2&&wb<=n/2);i++){
  const gap=.08*2**i;
  if(wa<n/2){b=a;wb=wa;a=Math.max(.02,a-gap);wa=probe(a,n);}
  else {a=b;wa=wb;b+=gap;wb=probe(b,n);}
 }
 const hp=wa===wb?null:wa>=n/2&&wb<=n/2?a+(b-a)*(wa-n/2)/(wa-wb):null;
 return {hp,frequencies,at1:(probe(1,n),frequencies[1])};
}
if(process.argv[2]==='list'){console.log(Object.keys(H).join('\n'));process.exit(0);}
const key=process.argv[2];assert(H[key]);
G.newGame();
const chs=G.heroChapters(key).length;
const rows=[], only=+(process.env.D22_KIT_STAGE_ONLY||0);
assert(only>=0&&only<=chs);
for(const [stage,L] of [[1,10],[2,15],...(chs===3?[[3,20]]:[])].filter(([stage])=>!only||stage===only)){
 const e=fixture(key,L,0,false),before=fixture(key,L,stage-1),after=fixture(key,L,stage,true,omit);
 // Same stat growth history before and after, with only the current stage reward changing.
 const br=sweep(before,e),ar=sweep(after,e);
 rows.push({stage,L,br,ar,pct:br.hp&&ar.hp?100*(ar.hp/br.hp-1):null,cap:after.cap,index:after.index});
}
const ratios=(only?[]:[10,15,20,30,40,50,60]).map(L=>{
 const ch=Math.min(chs,L>=20?3:L>=15?2:1),m=fixture(key,L,ch),u=fixture(key,L,0,false);
 return {L,ch,cap:m.cap,roll:Object.fromEntries(Object.keys(m.roll).map(k=>[k,m.roll[k]/u.roll[k]])),
  battle:[20,40,60].includes(L)?{m:sweep(m,u),ordinary:sweep(u,u)}:null};
});
console.log(JSON.stringify({key,name:H[key].name,opt:R[H[key].hcls].opt.kind,n,omit,normalize,rows,ratios}));
