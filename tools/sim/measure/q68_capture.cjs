'use strict';
// Reproduce a fixture: node tools/sim/measure/q68_capture.cjs <old-worktree> <off|scout> <seed> <out-dir> [days=400]
// Runs the old bot. Save objects come from that revision's own Game.save, not a reconstructed schema.
// Old worktrees before scout support run only the off arm. Saves don't belong in Git.
const fs=require('node:fs'), cp=require('node:child_process'), os=require('node:os'), path=require('node:path'), vm=require('node:vm');
const [work,mode,seedStr,dest,dayStr='400']=process.argv.slice(2);
if(!work||!dest||!['off','scout'].includes(mode)||!Number.isInteger(+seedStr)||+seedStr<1||!Number.isInteger(+dayStr)||+dayStr<150) throw Error('usage: <old-worktree> off|scout <seed> <out-dir> [days>=150]');
const root=fs.realpathSync(work), out=path.resolve(dest), seed=+seedStr;
const revision=cp.execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const hasScout=fs.existsSync(path.join(root,'js/scout.js'));
if(mode==='scout'&&!hasScout){console.log(JSON.stringify({revision,mode,unsupported:'no scout.js'}));process.exit(0);}
const pt=path.join(root,'js/playtest.js'), switches=fs.existsSync(pt)?fs.readFileSync(pt,'utf8'):'';
const env=process.env;
for(const x of Object.keys(env)) if(x.startsWith('SIM_')) delete env[x];
env.SIM_ROOT=root;
if(switches.includes('PACE_RULES.on = true'))env.SIM_PACE_KNOBS='{"on":true}';
if(switches.includes('UNIT_RULES.on = true'))env.SIM_UNIT_KNOBS='{"on":true}';
if(mode==='scout'){env.SIM_SCOUT_KNOBS='{"on":true}';env.SIM_SCOUT_BOT='base';}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'q68-'));
fs.mkdirSync(out,{recursive:true});
const resolved=new Set(), records=[];
function store(G,ctx,tag){
 if(resolved.has(tag))return;
 const pathToSave=path.join(out,tag+'.json');
 // Capture the value written by the old save API without changing the bot state or RNG.
 let data, key;
 const prior=ctx.localStorage.setItem;
 ctx.localStorage.setItem=(k,v)=>{key=k;data=v;};
 try{if(!G.save()||typeof data!=='string')throw Error('old Game.save failed');}
 finally{ctx.localStorage.setItem=prior;}
 const s=JSON.parse(data);
 if(!!s.scoutRule !== (mode==='scout'))throw Error('wrong mode in old save');
 fs.writeFileSync(pathToSave,data);
 const source={revision,mode,seed,tag,day:s.day,key,version:s.version,pace:s.paceRule||0,unit:s.unitRule||0,
   scout:s.scoutRule||0,gold:s.gold,rep:s.rep,ending:s.ending?.key||null,calamity:s.calamity||null,
   caps:s.captains, missions:s.missions.map(m=>({id:m.contract.id,ret:m.returnDay,units:m.units.map(u=>u.companyId)})),
   pending:s.pendingReports.map(r=>({type:r.special||'mission',title:r.title||null,kicker:r.kicker||null,enemy:r.enemy||null}))};
 records.push(source);resolved.add(tag);
 console.log(JSON.stringify(source));
}
try{
 let original=fs.readFileSync(path.join(root,'tools/sim/bot.js'),'utf8');
 let re=/^    G\.nextDay\(\);$/gm;
 if([...original.matchAll(re)].length!==1)throw Error('old daily loop could not be hooked');
 const bot=path.join(tmp,'bot.js');
 fs.writeFileSync(bot,original.replace(re,'$&\n    if (opts.q68BeforeReports) opts.q68BeforeReports(G, ctx);'));
 const {run}=require(bot);
 run(seed,+dayStr,'all',{resolve:'battle',onDay(G,ctx){
   const s=G.state;
   if([10,60,150].includes(s.day))store(G,ctx,'D'+s.day);
   if(s.calamity&&s.day>=150)store(G,ctx,'after-calamity');
   if(s.contracts.some(x=>x.final||x.kings))store(G,ctx,'near-final');
   if(mode==='scout'&&s.scout?.pending?.length)store(G,ctx,'scout-inflight');
   if(mode==='scout'&&Object.values(s.captains||{}).some(c=>c.status==='pursuing'&&c.tAt==null))store(G,ctx,'story-inflight');
   if(mode==='scout'&&Object.values(s.captains||{}).some(c=>c.status==='pursuing'&&c.tAt!=null))store(G,ctx,'trial-inflight');
   if(mode==='scout'&&Object.values(s.captains||{}).some(c=>c.tRn!=null||c.tf>0))store(G,ctx,'trial-relax-or-fail');
   if(mode==='scout'&&Object.values(s.captains||{}).some(c=>c.tf>0))store(G,ctx,'trial-failed');
 },q68BeforeReports(G,ctx){
   const q=G.state.pendingReports;
   const names=q.filter(x=>x.special==='notice'&&x.enemy&&/^(재앙|지역 보스) 출현: /.test(x.title || ''));
   if(names.length>=2)store(G,ctx,'pending-boss');
   const seals=q.filter(x=>x.special==='news'&&x.title==='봉인 공명'&&x.factions?.[0]);
   if(seals.some((x,i)=>seals.slice(i+1).some(y=>y.factions[0]===x.factions[0])))store(G,ctx,'pending-seal');
   const C=vm.runInContext('CAPTAINS',ctx), plain=(x)=>x.special==='dialog'&&!x.kicker&&!x.fork&&!x.capFork&&!x.choice&&!x.hero&&x.lines?.length;
   if(q.some((x,i)=>plain(x)&&C[x.captain]&&q.slice(i+1).some(y=>plain(y)&&y.captain===x.captain&&y.title?.startsWith('영입 의뢰: '))&&
      (x.title===C[x.captain].title+' '+C[x.captain].name||x.title?.endsWith(' — 완료'))))store(G,ctx,'pending-visit');
 }});
}finally{
 fs.rmSync(tmp,{recursive:true,force:true});
 fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(records,null,2));
}
