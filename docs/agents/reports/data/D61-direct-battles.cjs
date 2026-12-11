'use strict';
// Disposable runtime only. No writes to source/save. Natural muster and diagnostic lab arms are kept separate.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const [root,out]=process.argv.slice(2);if(!root||!out)throw Error('CHECKOUT OUTPUT');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=path.resolve(root);process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
const {makeScript,mulberry}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
const math=Object.create(Math), clone=x=>JSON.parse(JSON.stringify(x));
math.random=mulberry(6119);
const v=vm.createContext({console,Math:math,localStorage:{setItem(){},getItem(){return null;},removeItem(){}}});
makeScript(['battle.js']).runInContext(v);
const rawStatMap=vm.runInContext(`const D61RAW=new WeakMap(),D61STAT=passiveStats; passiveStats=function(u){if(u.st)D61RAW.set(u,{...u.st});return D61STAT(u);};D61RAW`,v);
const {G,B,C,M,PR,MA,ST,ULT,passiveStats,EN}=vm.runInContext('({G:Game,B:Battle,C:CAPTAINS,M:MEMBER_P,PR:PROMOTIONS,MA:MASTERS,ST:Stats,ULT:CAPTAIN_ULT,passiveStats,EN:ENEMIES})',v);
const capKeys=['lancer','huntress','hedgemage','fieldmedic','fixer','veteran','dragonslayer','demonhunter','bard','pirateking','archmagus','lightbearer','shadowqueen','titan','purifier','censer','mooncaller','rootkeeper','arbalest'];
const probeKeys=['pilgrim','elfwarden','frostjarl','highpriest','oracle','assassin','elementalist','stormmage','pathfinder'];
function fixture(key){
 math.random=mulberry(6119);
 G.devWorld=2;G.newGame('battle');
 const s=G.state,co=G.ownCompanies()[0];
 assert.equal(s.paceRule,8);assert.equal(s.unitRule,2);assert.ok(ST.MOR.ON);
 const cap=G.makeNamedCaptain(C[key]?key:'blademaster',20,math.random);
 for(const x of Object.values(s.captains))if(x.status==='candidate')x.status='lost';
 s.captains[cap.cap].status='joined';
 const members=['warrior','archer','cleric','mage'].map(job=>G.makeUnit(job,20));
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
 const boss=Object.keys(EN).find(k=>EN[k].boss&&EN[k].big)||Object.keys(EN).find(k=>EN[k].boss);
 const cards=[G.makeContract({...common,type:'hunt',level:3}),G.makeContract({...common,issuer:'crown',target:'church',type:'battle',level:5}),G.makeContract({...common,type:'hunt',level:7,enemy:boss})];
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
  const raw=rawStatMap.get(u);assert.ok(raw,'missing unmodified frozen spec');
  return {card:{id:c.id,type:c.type,title:c.title,star:c.level},spec,key,id:target.id,raw:{hp:raw.hp,atk:raw.atk,def:raw.def}};
 });
 return {specs,state:clone(s)};
}
function bare(arm, disablePassive, disableUlt){
 const spec=clone(arm.spec), u=spec.groups.find(g=>g.kind==='own').units.find(u=>u.id===arm.id);
 if(disablePassive){
  const target=arm.passName||(C[arm.key]?u.p[0].name:M[arm.key].name); assert.ok(u.p.some(p=>p.name===target));
  const drop=u.p.find(p=>p.name===target);
  u.p=u.p.filter(p=>p.name!==target);
  if(drop.self?.hp||drop.self?.atk||drop.self?.def){u.st=clone(arm.raw);passiveStats(u);}
 }
 if(disableUlt) spec.groups.filter(g=>g.side===0).forEach(g=>g.units.forEach(u=>delete u.ult));
 return spec;
}
const r3=x=>+Number(x||0).toFixed(3);
function view(st,q){
 let u=st.units.find(u=>u.id===q&&u.side===0&&u.g.kind==='own');
 assert.ok(u,q);
 const each=z=>({id:z.id??null,job:z.job||z.cls||z.mon,n:z.named||null,hp:r3(z.hp),mx:r3(z.maxHp),atk:r3(z.atk),def:r3(z.def),stun:r3(z.stunUntil),stealth:r3(z.stealthUntil),
  range:r3(z.skills[0].range),aoe:r3(z.skills[0].aoe),shield:r3(z.shield),x:r3(z.x),y:r3(z.y),pa:Object.fromEntries(Object.entries(z.pa||{}).map(([k,v])=>[k,r3(v)])),
  target:z.target?st.units.indexOf(z.target):null, buffs:z.buffs.map(b=>b.key),dot:z.dots?.length||0,dmg:r3(z.dealt),heal:r3(z.healed),kills:z.kills});
 return {t:r3(st.t),features:st.units.map(each),ours:st.units.indexOf(u),
  ult:st.ultLog.filter(a=>a.u===u).map(a=>[a.key,r3(a.t)]),ending:st.over?B.record(st).end:null};
}
function labPlace(st,id,key,mode){
 const a=st.units.filter(x=>x.side===0&&x.g.kind==='own'), f=st.units.filter(x=>x.side===1);
 const pivot=a.find(x=>x.id===id);
 a.forEach((u,i)=>{u.x=190+(i%2?0:18);u.y=160+i*9;u.hp=u.maxHp*0.45;});
 if(mode==='ult'){
  f.forEach((u,i)=>{u.x=225+(i%3)*9;u.y=170+Math.floor(i/3)*9;u.hp=u.maxHp*0.42;});
  if(['fieldmedic','lightbearer','bard'].includes(key)){
   const u=a.at(-1);u.alive=false;u.hp=0;u.downAt=.001;u.g.downs++;
  }
  if(key==='hedgemage')pivot.spHits=3; // production prerequisite represented as post-special state, not a normal cast proof
  if(key==='titan'){pivot.hp=pivot.maxHp*.40;}
  return;
 }
 f.forEach((u,i)=>{u.x=260+i*10;u.y=180+i*4;});
 if(key==='frostjarl')f[0].x=pivot.x+21,f[0].y=pivot.y;
 if(key==='assassin'||key==='elementalist'){
  // One nearer isolated front opponent versus slightly farther rear / clustered opponents.
  pivot.x=185;pivot.y=182;
  f.forEach((u,i)=>{u.x=i===0?217:250+(i%2)*5;u.y=i===0?183:183+(i%3)*4;});
 }
 if(key==='stormmage'){f.forEach((u,i)=>{u.x=pivot.x+30+i*12;u.y=pivot.y;}); pivot.skills[0].left=0;}
 if(key==='veteran'){const u=a.at(-1);u.alive=false;u.hp=0;u.downAt=.001;u.g.downs++;}
 if(mode==='inherited'){
  a.forEach((u,i)=>{u.x=i===0?125:170+i*2;u.y=175+i*3;u.skills[0].left=10;});
  pivot.x=180;pivot.y=180;pivot.skills[0].left=0;
  f.forEach((u,i)=>{u.x=i?410+i*4:207;u.y=180+i;u.skills[0].left=10;});
 }

}
function battle(arm,key,phase,off=false,skipUlt=false){
 const st=B.begin(bare(arm,off,skipUlt));
 if(phase!=='natural')labPlace(st,arm.id,key,phase);
 const initial=view(st,arm.id), samples=[];
 let ticks=0;
 while(!st.over&&ticks<3000){
  B.step(st);ticks++;
  if(ticks===1||ticks===5||ticks===10||ticks===20||ticks===40||ticks===80||ticks===120)samples.push(view(st,arm.id));
 }
 assert.ok(st.over,'simulation did not terminate '+key);
 const rec=B.record(st), end=view(st,arm.id);
 return {hash:rec.hash,t:rec.t,end:rec.end,seed:arm.spec.seed,card:arm.card,initial,samples,final:end};
}
const rows={probes:[],caps:[]}; 
for(const k of probeKeys){
 const {specs}=fixture(k), a=specs[1];
 rows.probes.push({k,pass:a.spec.groups[0].units.find(x=>x.id===a.id).p.map(x=>x.name),natural:[battle(a,k,'natural',false,true),battle(a,k,'natural',true,true)],
  lab:[battle(a,k,'probe',false,true),battle(a,k,'probe',true,true)]});
}
for(const k of capKeys){
 const {specs}=fixture(k);
 const natural=specs.map(x=>battle(x,k,'natural'));
 const a=specs[1];
 const lab=natural.some(z=>z.final.ult.length)?[]:specs.map(x=>battle(x,k,'ult'));
 const companion=battle(a,k,'natural',true,false);
 const passive=battle(a,k,'probe',false,true), noPassive=battle(a,k,'probe',true,true);
 rows.caps.push({k,name:C[k].name,pass:a.spec.groups[0].units[0].p.map(x=>x.name),conditions:ULT[k].trig,qualifier:ULT[k].fb||null,
  natural,lab,companion,passive,noPassive});
}
const pa=fixture('pathfinder').specs[1];pa.passName=M.ranger.name;
const inherited=[battle(pa,'pathfinder','inherited',false,true),battle(pa,'pathfinder','inherited',true,true)];
const result={inherited,checks:{probes:rows.probes.length,caps:rows.caps.length},...rows};
fs.writeFileSync(out+'.tmp',JSON.stringify(result));fs.renameSync(out+'.tmp',out);
console.log(JSON.stringify({checks:result.checks, pro:rows.probes.map(x=>[x.k,x.lab[0].hash!==x.lab[1].hash]),
 cap:rows.caps.map(x=>[x.k,x.natural.map(a=>a.final.ult),x.lab.map(a=>a.final.ult),x.natural[1].hash!==x.companion.hash])}));
