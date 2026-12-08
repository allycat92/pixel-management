'use strict';
// Run from anywhere: node q72_fixture.cjs <checkout> <outdir>
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'.'),out=path.resolve(process.argv[3]||'q72-fixtures');
process.env.SIM_ROOT=root;
const {makeScript,mulberry}=require(path.join(root,'tools/sim/bot.js'));
const script=makeScript(['battle.js']), config=JSON.parse(fs.readFileSync(path.join(root,'docs/world_v2/world_v2.json')));
const e=Object.fromEntries(config.endings.filter(x=>x.screen).map(x=>[x.key,x.screen]));
const factions=Object.keys(e.conquest.branches);
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/art/manifest.json')));
const seed=720001,tickSeed=720002, conquestBuffer=Number(process.env.Q72_CONQUEST_BUFFER ?? 1);
fs.mkdirSync(out,{recursive:true});
const grid=[];
const tiers={ally:90,neutral:0,hostile:-90};
const art={conquest:'end_conquest',liberation:'end_liberation',hegemony:'end_hegemony',salvation:'savior',darkness:'darkness',rankS:'win',bankrupt:'bankrupt',empty:'bankrupt'};
const C=(c,s)=>vm.runInContext(s,c);
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(key,{f='crown',tier,cal,cause,scout=false}={}){
 const id=[key,f,tier,cal,cause,scout?'scout':null].filter(Boolean).join('-');
 const math=Object.create(Math);math.random=mulberry(seed);
 let saved=null;
 const ctx=vm.createContext({console,Math:math,localStorage:{setItem(k,v){saved=v},getItem(){return saved},removeItem(){saved=null}}});
 script.runInContext(ctx);
 C(ctx,`UNIT_RULES.on=true;PACE_RULES.on=true;SCOUT_RULES.on=${scout}`);
 const G=ctx.Game;
 G.newGame('battle'); G.chooseStarter('blademaster');
 const s=G.state;
 assert(!G.needsStarter(),'starter');
 s.day=72;s.home=C(ctx,'homeProvince()');s.guildName=tier==='neutral'?'햇살':'새벽';s.gold=22000;
 s.pendingReports=[];s.reportSlot=null;
 const cap=C(ctx,'CAPITALS'), ps=C(ctx,'PROVINCE_KEYS'), fac=C(ctx,'FACTIONS');
 const owner=(p)=>G.owner(p), protect=new Set(Object.values(cap));
 const tierTo=(g,t)=>{s.factions[g].standing=tiers[t];};
 function occupy(g,n,except=[]){
  const todo=ps.filter(p=>owner(p)!==g&&!protect.has(p)&&!except.includes(p)&&!G.isCalamity(owner(p)));
  for(const p of todo){if(G.provincesOf(g).length>=n)break;G.setOwner(p,g);s.provinces[p].control=75;}
  assert.equal(G.provincesOf(g).length,n,`${id} occupy ${g}`);
 }
 function cue(kind='ordinary'){
  const co=G.ownCompanies()[0],us=[{companyId:co.id,memberIds:G.members(co).map(m=>m.id)}];
  // Rig the disposable party's level, not results. Pre-mission save contains a real battle spec.
  for(const m of G.members(co)){m.level=40;m.fatigue=0;m.morale=100;}
  let q;
  if(kind==='final'){
   G.checkFinalBattle();q=s.contracts.find(c=>c.final);
  }else if(kind==='capital'){
   const issuer=G.owner(s.home),p=cap[f];
   q=G.makeContract({province:p,issuer,target:f,type:'battle',level:3,size:3,days:2});
   q.title=`전면전: ${C(ctx,'PROVINCES')[p].name} 수도 공략전`;
   q.campaign={id:s.nextId++,attacker:issuer,defender:f,slots:2,side:'attack',capital:true};
   s.contracts.unshift(q);
  }else{
   const p=s.home, issuer=owner(p);
   q=G.makeContract({province:p,issuer,target:null,type:'escort',level:1,size:3,days:1});
   q.title='검수: 같은 날 귀환';s.contracts.unshift(q);
  }
  assert(q,`${id} mission`);
  G.dispatch(q.id,us);
  const mi=s.missions.find(x=>x.contract.id===q.id);
  assert(mi?.spec?.bm,`${id} battle spec`);
  if(kind!=='ordinary')for(const spec of [mi.spec,...(mi.spec.kings?.duels||[]).map(d=>d.spec)]){
   for(const g of spec.groups||[])if(g.side===0)for(const a of g.units){
     a.st.hp*=200; a.st.atk*=200; a.st.def*=200;
   }
  }
  s.day=mi.returnDay-1;
  return mi;
 }
 function raise(key){
  const seal=C(ctx,'WORLD.seals').find(z=>z.grade==='great'&&z.holds===key);
  assert(seal);
  G.riseCalamity(key,ctx.Math.random,{seal,by:seal.keepers[0]});
  s.pendingReports=[];  // already acknowledged on the prior day
 }
 if(key==='conquest'){
  occupy(f,C(ctx,'WORLD.rules.conquest.at')+conquestBuffer);tierTo(f,tier);cue();
 }else if(key==='liberation'||key==='hegemony'){
  occupy(f,C(ctx,'WORLD.rules.conquest.at'));tierTo(f,'hostile');
  G.nextDay();assert.equal(s.totalWar?.f,f,`${id} total war not started`);
  s.pendingReports=[];
  if(key==='liberation'){
   if(cause==='guild'){
    s.provinces[cap[f]].control=10;
    cue('capital');
   }else{G.transferProvince(cap[f],owner(s.home));cue();}
  }else{
   if(cause==='share')occupy(f,G.totalWarLose(),[s.home]);else G.transferProvince(s.home,f);
   cue();
  }
 }else if(key==='salvation'){
  raise(cal||'demons');
  if(G.provincesOf(f).length<30)occupy(f,30);
  tierTo(f,tier);
  cue('final');
 }else if(key==='darkness'){
  raise(cal);occupy(cal,G.darknessAt(),[s.home]);cue();
 }else if(key==='rankS'){
  s.paceRule=0;s.rep=C(ctx,'RANKS.at(-1).rep')-1;
  cue();
 }else if(key==='bankrupt'){
  s.gold=-20000;
 }else if(key==='empty'){
  s.gold=20;s.mercs=[];s.companies=[];
 }
 assert(!s.over&&!s.ending,`${id} already ended`);
 const before=clone(s);
 math.random=mulberry(tickSeed);
 G.nextDay();
 const after=clone(s),expected=key==='rankS'?'win':key;
 const result=after.ending||null, last=after.pendingReports.find(r=>r.special===expected||r.special==='ending');
 assert(last,`${id} missing ${expected}; ${JSON.stringify(after.pendingReports.map(x=>[x.special,x.quest?.title,x.outcome,x.battle?.end,x.battle?.winner,x.final?.raid?.end]))}`);
 if(e[key]){
  assert.equal(result?.key,key,id);
  if(cause)assert.equal(result.cause,cause,id);
  if(tier){assert.equal(result.tier,tier,id);assert.equal(result.f,f,id);}
  if(cal)assert.equal(result.cal,cal,id);
 }
 const view=result?clone(G.endingView(result)):null;
 const meta={id,key,expected,f,tier,cause,cal,scout,beforeDay:before.day,day:after.day,seed,tickSeed,
  savedOver:after.over||null,result,view,art:manifest['event/'+art[key]]?.file||null,
  reports:after.pendingReports.map(r=>r.special||r.quest?.title),log:after.log.filter(x=>x.day===after.day)};
 fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify({before,after,meta}));
 grid.push(meta);console.log(id,meta.day,JSON.stringify(meta.reports));
}
const done=(key,opts)=>{const id=[key,opts.f||'crown',opts.tier,opts.cal,opts.cause,opts.scout?'scout':null].filter(Boolean).join('-');if(process.env.Q72_FILTER&&!new RegExp(process.env.Q72_FILTER).test(id))return;try{fixture(key,opts)}catch(err){console.error(key,opts,err.stack);process.exitCode=1;}};
for(const f of factions){
 for(const tier of ['ally','neutral'])done('conquest',{f,tier});
 for(const tier of Object.keys(tiers))done('salvation',{f,tier,cal:'demons'});
}
for(const cause of ['guild','other'])done('liberation',{cause});
for(const cause of ['share','home'])done('hegemony',{cause});
for(const k of config.seals.filter(x=>x.grade==='great').map(x=>x.holds))done('darkness',{cal:k});
done('salvation',{tier:'neutral',cal:'demons',scout:true});
done('darkness',{cal:'demons',scout:true});
for(const k of ['rankS','bankrupt','empty'])done(k,{});
fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(grid,null,2));
