'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),z=require('node:zlib');
const [repo,cohort,raw,fixdir,maxarg]=process.argv.slice(2), seed=+raw,max=+(maxarg||500);
if(!repo||!['basic','scout'].includes(cohort)||!Number.isInteger(seed)||seed<1||!Number.isInteger(max)||max<2)throw Error('usage: node D59-captain-paths.cjs CHECKOUT basic|scout SEED [fixture-dir|-] [last-day=500]');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=path.resolve(repo);
process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
if(cohort==='scout')process.env.SIM_SCOUT_KNOBS='{"on":true}';
const {run}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
if(fixdir&&fixdir!=='-')fs.mkdirSync(fixdir,{recursive:true});
let G,roster;const history={},passes=[],violations=[],dialogs=[],gaps={};const saved=new Set,flags=new Set;
function flag(kind,key,busy){
 const id=JSON.stringify([G.state.day,kind,key,busy]);
 if(!flags.has(id)){flags.add(id);violations.push(JSON.parse(id));}
}
function snap(k,stage,s){
 if(!fixdir||fixdir==='-')return;
 const id=cohort+'-'+k+'-'+stage, f=path.join(fixdir,id+'.json.gz');
 if(saved.has(id))return;saved.add(id);
 if(fs.existsSync(f))return;
 const tmp=f+'.'+process.pid+'.tmp';
 fs.writeFileSync(tmp,z.gzipSync(JSON.stringify({id,day:s.day,seed,cohort,stage,key:k,s}),{level:1}));
 try{fs.linkSync(tmp,f);}catch(e){if(e.code!=='EEXIST')throw e;}finally{fs.unlinkSync(tmp);}
}
function inspect(g,when){
 const s=g.state,busy=g.capBusy(), h=s.tiebreak?.heroes||[], offered=new Map, flying=new Map;
 if(busy.length>1)flag('active-overlap',null,busy);
 for(const c of s.contracts){const k=c.capStory?.key||c.tbRecruit;if(k)offered.set(k,c.id);}
 for(const m of s.missions){const k=m.contract.capStory?.key||m.contract.tbRecruit;if(k)flying.set(k,m.contract.id);}
 for(const [k,c] of Object.entries(s.captains)){
  const t=h.find(x=>x.cap===k), stage=c.status==='pursuing'?(c.hold?'choice':c.tDone!=null?'final-fee':flying.has(k)?'mission':offered.has(k)?'chapter-board':cohort==='scout'?'trial':'chapter-unposted'):c.status==='challenge'?(c.wait!=null?'queue':c.met!=null?'contact':c.rumor!=null?'rumor':c.ready!=null?'ready':'challenge'):c.status==='foe'?(t?.joined?'whisper-joined':t?.wait!=null?'whisper-queue':t?.recruit?'whisper-quest':'whisper-foe'):c.status;
  const r={stage,status:c.status,ch:c.ch,opened:c.open??null,ready:c.ready??null,rumor:c.rumor??null,loc:c.loc??null,met:c.met??null,wait:c.wait??t?.wait??null,why:c.why??null,trialWins:c.tWin??null,tNeed:c.tNeed??null,tAt:c.tAt??null,tDone:c.tDone??null,tClr:c.tClr??null,posted:offered.get(k)??null,inFlight:flying.get(k)??null,whisper:!!t?.recruit,left:t?.left??null};
  const a=history[k]??=[];const str=JSON.stringify(r);
  if(a.at(-1)?.signature!==str)a.push({day:s.day,when,...r,signature:str});
  if(['rumor','trial','chapter-board','choice','whisper-quest','final-fee'].includes(stage))snap(k,stage,s);
  if(stage==='chapter-unposted'&&when==='next') {
   const v=roster[k].chapters[c.ch]?.province;const key=k+':'+c.ch;
   const q=gaps[key]??={key:k,ch:c.ch,province:v||null,days:0,closed:0,first:s.day,last:s.day};
   q.days++;q.last=s.day;if(v&&!g.provinceOpen(v))q.closed++;
  }
 }
 if(when==='next')for(const d of s.pendingReports||[]){
  if(d.captain)dialogs.push({day:s.day,k:d.captain,join:!!d.capJoin,title:d.title});
 }
}
const r=run(seed,max-1,'all',{resolve:'battle',shadow:false,scoutBot:'base',onStart(g,ctx){
 G=g;const s=g.state;
 if(s.paceRule!==8||s.unitRule!==2||!(s.capRumor)||!!s.scoutRule!==(cohort==='scout')||Number(ctx.Stats.MOR.ON)!==1)throw Error('wrong rules');
 roster=vm.runInContext('Object.fromEntries(Object.entries(CAPTAINS).map(([k,c])=>[k,{name:c.name,title:c.title,start:STARTER_CAPTAINS.includes(k),phase:CAPTAIN_PHASES.find(p=>p.list.includes(k))||null,challenge:CAPTAIN_CHALLENGES[k]||null,chapters:(c.chapters||[]).map(ch=>({title:ch.title,province:ch.province,type:ch.type}))}]))',ctx);
 function wrap(name,on){
  const old=g[name];if(typeof old!=='function')throw Error('missing hook '+name);
  g[name]=function(...a){const before=this.capBusy().slice(), ret=old.apply(this,a);on(name,a,before,ret);return ret;};
 }
 wrap('capRumorFound',(_,a,b,ret)=>{if(ret){passes.push([s.day,'rumor',a[0],a[1]]);if(b.some(k=>k!==a[0]))flag('rumor-while-other-active',a[0],b);}});
 wrap('capVisit',(_,a,b)=>{if(s.captains[a[0]]?.status==='pursuing'){passes.push([s.day,'visit',a[0]]);if(b.some(k=>k!==a[0]))flag('visit-while-other-active',a[0],b);}});
 wrap('tbRecruitStart',(_,a,b)=>{if(g.tbRecruitActive().includes(a[0])){passes.push([s.day,'whisper-start',a[0]]);if(b.some(k=>k!==a[0]))flag('whisper-while-other-active',a[0],b);}});
 wrap('captainJoin',(_,a,b)=>{if(s.captains[a[0]]?.status==='joined'){passes.push([s.day,'join',a[0],b]);if(b.some(k=>k!==a[0]))flag('join-while-other-active',a[0],b);}});
 wrap('nextDay',()=>inspect(g,'next'));
},onDay(g){inspect(g,'stable');}});
inspect(G,'end');
for(const rows of Object.values(history))for(const x of rows)delete x.signature;
console.log(JSON.stringify({cohort,seed,day:r.day,over:r.over,roster,history,passes,violations,dialogs,gaps,bot:r}));
