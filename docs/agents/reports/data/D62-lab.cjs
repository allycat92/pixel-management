'use strict';
// Disposable runtime only. No writes to source/save. Natural muster and diagnostic lab arms are kept separate.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {alter,hooks}=require('./D62-rules.cjs');
const [root,out,key0]=process.argv.slice(2);if(!root||!out)throw Error('CHECKOUT OUTPUT');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=path.resolve(root);process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
const {makeScript,mulberry}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
const math=Object.create(Math), clone=x=>JSON.parse(JSON.stringify(x));
math.random=mulberry(6119);
const v=vm.createContext({console,Math:math,localStorage:{setItem(){},getItem(){return null;},removeItem(){}}});
const read=fs.readFileSync;
let sc;
try {fs.readFileSync=hooks(read,'all-lab',true);sc=makeScript(['battle.js']);} finally {fs.readFileSync=read;}
sc.runInContext(v);
const {G,B,C,M,PR,MA,ST,ULT,passiveStats,EN,FA}=vm.runInContext('({G:Game,B:Battle,C:CAPTAINS,M:MEMBER_P,PR:PROMOTIONS,MA:MASTERS,ST:Stats,ULT:CAPTAIN_ULT,passiveStats,EN:ENEMIES,FA:FACTIONS})',v);
const capKeys=['lancer','huntress','hedgemage','fieldmedic','fixer','veteran','dragonslayer','demonhunter','bard','pirateking','archmagus','lightbearer','shadowqueen','titan','purifier','censer','mooncaller','rootkeeper','arbalest'];
const probeKeys=['pilgrim','elfwarden','frostjarl','highpriest','oracle','assassin','elementalist','stormmage','pathfinder'];
function fixture(key,world){
 math.random=mulberry(world);
 G.devWorld=2;G.newGame('battle');
 const s=G.state,co=G.ownCompanies()[0];
 assert.equal(s.paceRule,8);assert.equal(s.unitRule,2);assert.ok(ST.MOR.ON);
 const level=[12,16,20][(world-6201)%3];
 const cap=G.makeNamedCaptain(key,level,math.random);
 for(const x of Object.values(s.captains))if(x.status==='candidate')x.status='lost';
 s.captains[cap.cap].status='joined';
 const members=['warrior','archer','cleric','mage'].map(job=>G.makeUnit(job,level));
 let target=cap;
 if(!C[key]){
  const adv=Object.keys(MA).find(c=>MA[c].some(p=>p.key===key)), a=adv||key;
  const job=Object.keys(PR).find(c=>PR[c].some(p=>p.key===a));assert.ok(job,key);
  target=G.makeUnit(job,25);G.applyPromotion(target,a);if(adv)G.applyMaster(target,key);
  assert.equal(target.master||target.adv,key);members[0]=target;
 }
 co.leaderId=cap.id;co.aideId=null;s.mercs=[cap,...members];s.mercs.forEach(q=>{q.companyId=co.id;q.status='idle';q.fatigue=0;q.injury=0;q.equip={weapon:null,armor:null,trinket:null};});
 const home=s.contracts.find(q=>q.province&&q.issuer)||s.contracts[0];assert.ok(home);
 const common={province:home.province,issuer:home.issuer,size:4,reqSize:4,days:2,noDeadline:true};
 const bosses=Object.keys(EN).filter(k=>EN[k].boss&&EN[k].big);const boss=bosses[(world-6201)%bosses.length];
 const targets=['church','clans','pirates','elves'].filter(k=>Object.keys(FA).includes(k));
 const cards=[G.makeContract({...common,type:'hunt',level:3}),G.makeContract({...common,issuer:'crown',target:targets[(world-6201)%targets.length],type:'battle',level:5}),G.makeContract({...common,type:'hunt',level:7,enemy:boss})];
 const selections=[{companyId:co.id,memberIds:[cap,...members].map(x=>x.id)}];
 const fixed=clone(s);
 const specs=cards.map(c=>{
  G.state=clone(fixed);
  G.state.contracts.push(clone(c));
  const start=G.state.day;
  G.dispatch(c.id,selections);
  const mission=G.state.missions.find(x=>x.contract.id===c.id);
  assert.ok(mission?.spec?.bm&&mission.spec.mr&&mission.startDay===start,'not dispatched '+c.id);
  const spec=mission.spec,g=spec.groups.find(x=>x.kind==='own'),u=g.units.find(u=>u.id===target.id);
  assert.ok(u&&u.p?.length);
  return {card:{id:c.id,type:c.type,title:c.title,star:c.level},spec,key,id:target.id,world,level};
 });
 return {specs,state:clone(s)};
}

function battle(a){
 const st=B.begin(clone(a.spec));
 const u=st.units.find(x=>x.id===a.id&&x.side===0&&x.g.kind==='own');assert.ok(u&&u.ultD);
 let ticks=0;
 while(!st.over&&ticks<3000){B.step(st);ticks++}
 assert.ok(st.over&&Number.isFinite(st.t));
 const R=B.record(st), hit=st.ultLog.find(e=>e.u===u);
 return {world:a.world,level:a.level,seed:a.spec.seed,card:a.card,hash:R.hash,end:R.end,win:R.winner===0,
  battleT:R.t,castT:hit?hit.t:null,met:!!u.d62Met||!!hit};
}
const keys=key0?[key0]:Object.keys(C);assert.equal(Object.keys(C).length,39);
const data={};
for(const key of keys){
 const a=[];
 for(let s=6201;s<=6212;s++)a.push(...fixture(key,s).specs);
 const before=clone(ULT[key].trig), after=alter(before),base=a.map(battle);
 ULT[key].trig=after;
 const variant=a.map(battle);
 ULT[key].trig=before;
 assert.ok([base,variant].every(rows=>rows.length===36&&[3,5,7].every(star=>rows.filter(r=>r.card.star===star).length===12)));
 const groups=Object.fromEntries([3,5,7].map(x=>[x,base.filter(r=>r.card.star===x).map(r=>r.seed)]));
 for(const s of Object.values(groups))assert.equal(new Set(s).size,12);
 data[key]={name:C[key].name,title:C[key].title,ult:ULT[key].name,before,after,fb:ULT[key].fb||null,base,variant};
 console.error(JSON.stringify({key,n:a.length,base:base.filter(r=>r.castT!==null).length,variant:variant.filter(r=>r.castT!==null).length}));
}
fs.writeFileSync(out+'.tmp',JSON.stringify(data));fs.renameSync(out+'.tmp',out);
