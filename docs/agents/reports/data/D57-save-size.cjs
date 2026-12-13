#!/usr/bin/env node
'use strict';
const operation=process.argv.splice(2,1)[0];
if (operation === "sim") {
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const [root,out,cohort,sarg,variant='normal']=process.argv.slice(2);
const seed=+sarg,scout=cohort==='scout';
if(!root||!out||!['basic','scout'].includes(cohort)||!Number.isInteger(seed))throw Error('sim CHECKOUT OUTPUT basic|scout SEED [normal|long]');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=path.resolve(root);process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
if(scout)process.env.SIM_SCOUT_KNOBS='{"on":true}';
if(variant==='long')process.env.SIM_W2_PAST_SALVATION='1';
const {run}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
const SAVE='pixel-guild-save-v4';
const stat=new Map(), keyMap={}, failures=[], store=new Map(), meta={mode:cohort,seed,variant};
const counts=new Map();let g,ctx,peak=null,sequence=0,markers={};
const stableMilestones=new Set([1,30,100,200,300,400,500]),label=cohort+'-'+seed+'-'+variant;
const source=(v)=>typeof v==='string'?v:String(v);
const keyBytes=(values)=>Object.fromEntries([...values].map(([k,v])=>[k,2*(k.length+v.length)]));
const topBytes=s=>Object.fromEntries(Object.entries(s).flatMap(([k,v])=>{const x=JSON.stringify(v);return x===undefined?[]:[[k,2*(JSON.stringify(k).length+1+x.length)]];}));
const lens=s=>Object.fromEntries(Object.entries(s).flatMap(([k,v])=>Array.isArray(v)?[[k,v.length]]:v&&typeof v==='object'?[[k,Object.keys(v).length]]:[]));
const fresh=d=>stat.get(d)||{d,writes:0,maxWrite:0,maxTotal:0,keys:{},pendingBytes:0,maxPending:0,logN:0};
function snapshot(g,when,raw=null){
 const s=g.state,d=s.day;if(d>500)return;
 if(raw==null)raw=JSON.stringify(s);
 const a=fresh(d),byte=raw.length*2;
 a.state=byte;a.chars=raw.length;a.utf8=Buffer.byteLength(raw,'utf8');a.logN=s.log?.length||0;a.logFirst=s.log?.[0]?.day??null;a.logLast=s.log?.at(-1)?.day??null;a.counts=lens(s);
 a.pending=s.pendingReports.length;a.slot=!!s.reportSlot;
 if(when==='stable'||a.fields==null||stableMilestones.has(d))a.fields=topBytes(s);
 if(stableMilestones.has(d)&&when==='stable'){
   markers[d]={state:byte,keys:keyBytes(store),fields:a.fields,counts:a.counts,log:[a.logN,a.logFirst,a.logLast],phase:when};
   if([100,300,500].includes(d))fs.writeFileSync(path.join(out,label+'-D'+d+'.save.json'),raw);
 }
 stat.set(d,a);
}
fs.mkdirSync(out,{recursive:true});
const result=run(seed,499,'all',{resolve:'battle',shadow:false,scoutBot:'base',onStart(G,C){
 g=G;ctx=C;const s=g.state;
 if(s.paceRule!==8||s.unitRule!==2||!!s.scoutRule!==scout||ctx.Stats.MOR.ON!==1)throw Error('wrong cohort');
 ctx.localStorage.getItem=k=>store.get(String(k))??null;
 ctx.localStorage.removeItem=k=>store.delete(String(k));
 ctx.localStorage.setItem=(k,value)=>{
  k=source(k);const raw=source(value),prev=store.get(k);store.set(k,raw);
  const d=g.state.day,a=fresh(d),b=keyBytes(store),bw=b[k],tot=Object.values(b).reduce((x,y)=>x+y,0);
  const p=g.state.pendingReports;
  a.writes++;a.maxWrite=Math.max(a.maxWrite,bw);a.maxTotal=Math.max(a.maxTotal,tot);a.keys=b;
  if(p?.length){a.maxPending=Math.max(a.maxPending,p.length);a.pendingBytes=Math.max(a.pendingBytes,JSON.stringify(p).length*2);}
  if(!peak||tot>peak.total){peak={day:d,total:tot,raw,keys:b,fields:topBytes(g.state),counts:lens(g.state),pending:p.length};}
  keyMap[k]=(keyMap[k]||0)+1;stat.set(d,a);sequence++;
 };
 const original=g.save;
 g.save=function(){const r=original.call(this);if(r===false)failures.push([this.state.day,this.saveErr]);return r;};
 g.save(); // capture day 1 before the bot's first decision; no RNG
},onDay(G){snapshot(G,'stable');}});
snapshot(g,'stable');g.save(); // current complete state, not a disk save
const dlast=g.state.day,k=keyBytes(store);
if(peak)fs.writeFileSync(path.join(out,label+'-peak.save.json'),peak.raw);
fs.writeFileSync(path.join(out,label+'-end.save.json'),JSON.stringify(g.state));
const safePeak=peak&&(({raw,...p})=>p)(peak);
const data={meta:{...meta,day:dlast,ending:g.state.over??null,statDays:stat.size,first:1,last:result.day,sequence,keyMap,failures,keys:k},markers,peak:safePeak,days:[...stat.values()]};
const final=path.join(out,label+'.json.gz');fs.writeFileSync(final+'.tmp',zlib.gzipSync(JSON.stringify(data),{level:3}));fs.renameSync(final+'.tmp',final);
console.log(JSON.stringify({label,...data.meta,peak:safePeak?.total,peakDay:safePeak?.day}));
}
if (operation === "browser") {
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const [root,target,fixture]=process.argv.slice(2);
if(!root||!target)throw Error('browser BUILD OUTPUT [synthetic saved JS state]');
const from=fixture?fs.readFileSync(fixture,'utf8'):null;
fs.mkdirSync(target,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const K='pixel-guild-save-v4',F='d57-qa-filler';
const server=http.createServer((q,r)=>{
 const uri=decodeURIComponent(new URL(q.url,'http://127.0.0.1').pathname.slice(1))||'index.html';
 if(uri==='qa-init'){r.writeHead(200,{'Content-Type':'text/html'});r.end('<!doctype html><title>Storage probe</title>');return;}
 if(uri.split('/').some(p=>p==='..')){r.writeHead(404);r.end();return;}
 fs.readFile(path.join(root,uri),(e,b)=>{r.writeHead(e?404:200,{'Content-Type':types[path.extname(uri)]||'application/octet-stream'});r.end(e?'not found':b);});
}).listen(0,'127.0.0.1');
const wait=p=>p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state&&document.querySelector('#guild-hud-grid')?.children.length);
const read=(p)=>p.evaluate(({K,F})=>{
 const s=Game.state,raw=localStorage.getItem(K)||'',keyBytes=Object.fromEntries(Object.keys(localStorage).map(x=>[x,2*(x.length+(localStorage.getItem(x)||'').length)]));
 let saved;try{saved=JSON.parse(raw);}catch{}
 return {day:s.day,savedDay:Game.savedDay,storedDay:saved?.day??null,busy:Game.dayBusy,broken:!!Game.dayBroken,error:Game.saveErr,loaded:Game.rejectedSave,held:Game.holdRaw!=null,
  chars:raw.length,keyBytes,total:Object.values(keyBytes).reduce((x,y)=>x+y,0),gameOnly:Object.entries(keyBytes).filter(j=>j[0]!==F).reduce((x,j)=>x+j[1],0),
  stateBytes:2*JSON.stringify(s).length,pending:s.pendingReports.length,slot:s.reportSlot?.stage||null,contrib:s.reportSlot?.item?.battle?.hash??null,
  warning:document.querySelector('#save-warn')?.innerText??null,warningRole:document.querySelector('#save-warn')?.getAttribute('role')??null,
  modal:document.querySelector('#modal:not(.hidden) .modal-body')?.innerText?.slice(0,470)??null};
},{K,F});
const fill=async(p,margin=0,unit='a')=>p.evaluate(({F,margin,unit})=>{
 localStorage.removeItem(F);
 const previous=Object.keys(localStorage).reduce((a,k)=>a+k.length+localStorage.getItem(k).length,0);
 let lo=0,hi=7*1024*1024,rejected=null;
 while(lo<hi){const m=Math.ceil((lo+hi+1)/2);try{localStorage.setItem(F,unit.repeat(m));lo=m;}catch(e){if(e.name!=='QuotaExceededError')throw e;rejected=e.name;hi=m-1;}}
 if(!rejected)throw Error('quota not reached');
 localStorage.setItem(F,unit.repeat(Math.max(0,lo-margin)));
 const largestUnits=lo*unit.length, boundaryBytes=2*(largestUnits+F.length+previous);
 return {filler:unit,largestUnits,boundaryBytes,rejected,margin,previousBytes:previous*2,actualBytes:boundaryBytes-2*margin*unit.length};
},{F,margin,unit});
const getRaw=(p)=>p.evaluate(K=>localStorage.getItem(K),K);
const clearFill=(p)=>p.evaluate(F=>localStorage.removeItem(F),F);
const results=[];
async function caseOne(b,base,kind,width,raw=null){
 const touch=width<=420,ctx=await b.newContext({viewport:{width,height:844},hasTouch:touch,isMobile:touch,acceptDownloads:true});
 const p=await ctx.newPage(),r={kind,width,console:[],pageError:[],http:[],data:{}};
 p.setDefaultTimeout(6500);p.on('pageerror',e=>r.pageError.push(e.message));
 p.on('console',e=>{if(e.type()==='error'&&!/net::|Failed to load resource/.test(e.text()))r.console.push(e.text().slice(0,330));});
 p.on('response',r0=>{if(r0.status()>=400)r.http.push([r0.status(),new URL(r0.url()).pathname]);});
 const shot=async n=>p.screenshot({path:path.join(target,kind+'-'+n+'.jpg'),type:'jpeg',quality:70,timeout:5000}).catch(()=>{});
 const act=l=>touch?l.tap():l.click();
 const m=p.locator('#modal:not(.hidden) .modal-body');
 const choose=async()=>{const start=m.getByRole('button',{name:/시작한다$/}).first();if(await start.isVisible()){await act(start);await p.waitForTimeout(430);}};
 try{
 await p.addInitScript(()=>{
  window.d57writes=[];
  const native=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){try{const x=native.apply(this,arguments);if(k.startsWith('pixel-guild-save-v4'))window.d57writes.push([k,v.length,'pass']);return x;}
  catch(e){if(k.startsWith('pixel-guild-save-v4'))window.d57writes.push([k,v.length,e.name]);throw e;}};
 });
 await p.goto(base+'/qa-init');
 if(raw)await p.evaluate(({K,raw})=>localStorage.setItem(K,raw),{K,raw});
 await p.evaluate(()=>localStorage.setItem('pixel-guild-bgm','{"on":false}'));
 await p.goto(base);await wait(p);await choose();
 if(kind==='calibrate'){
  r.data.ascii=await fill(p,0,'a');r.data.hangul=await fill(p,0,'한');r.data.pair=await fill(p,0,'🐺');await clearFill(p);
 }else if(kind==='backup'){
  const healthy=await getRaw(p), previous='D57 invalid synthetic primary: '+healthy;
  await p.evaluate(({K,previous})=>localStorage.setItem(K,previous),{K,previous});
  r.data.limit=await fill(p);
  await p.reload();await wait(p);
  r.data.held=await read(p);r.data.primaryHeld=await getRaw(p)===previous;
  r.data.backups=await p.evaluate(K=>[localStorage.getItem(K+'-backup'),localStorage.getItem(K+'-backup-2')].map(x=>x?.length??0),K);
  await shot('held');
  await clearFill(p);await p.reload();await wait(p);r.data.afterFree=await read(p);
  r.data.backupExact=await p.evaluate(({K,previous})=>localStorage.getItem(K+'-backup')===previous,{K,previous});
  if(!r.data.primaryHeld||!r.data.held.held||!r.data.backupExact||r.data.afterFree.held)throw Error('backup guard mismatch');
 }else if(kind==='clean-fixture'){
  r.data.loaded=await read(p);r.data.originalDay=JSON.parse(raw).day;
  await shot('clean-load');
  const original=JSON.parse(raw);r.data.originalPending=original.pendingReports.map(z=>[z.special||null,z.quest?.title||null,z.battle?.hash||null]);
  r.data.originalBytes=2*(raw.length+K.length);
  if(r.data.loaded.day!==r.data.originalDay||r.data.loaded.held)throw Error('fixture did not load');
  for(let i=0;i<24&&await m.isVisible();i++){
   const buttons=await m.locator('button:visible').allTextContents();
   const labels=['모두 건너뛰기','결과 보기 ▶▶','이 전투 건너뛰기 ▶▶','확인','계속하기','다음 ▶','다음','닫기'];
   const label=labels.find(s=>buttons.map(x=>x.trim()).includes(s));if(!label)break;
   try{await act(m.getByRole('button',{name:label,exact:true}).last());}catch{break;}
   await p.waitForTimeout(175);
  }
  r.data.afterReports=await read(p);r.data.round=await p.evaluate(()=>({pending:Game.state.pendingReports.length,slot:Game.state.reportSlot?.item?.special||null,closing:Game.state.over}));
 }else{
  // Keep the initial pre-pressure exact on a fresh, sanitized storage origin.
  const old=await getRaw(p);r.data.before=await read(p);r.data.limit=await fill(p);
  const button=p.locator('#next-day');
  if(!await button.isEnabled()||await m.isVisible())throw Error('next day unavailable');
  await act(button);await p.waitForFunction(d=>Game.state.day>d,r.data.before.day);
  await p.waitForFunction(()=>Game.saveErr?.why==='quota');
  r.data.failed=await read(p);r.data.oldRawIntact=await getRaw(p)===old;
  r.data.failAttempts=await p.evaluate(()=>window.d57writes.filter(x=>x[2]!=='pass'));
  await shot('warning');
  if(!r.data.oldRawIntact||r.data.failed.warningRole!=='alert'||r.data.failed.broken||r.data.failed.storedDay!==r.data.before.day)throw Error('failed write changed committed state or no alert');
  if(kind==='refresh'){
    await p.reload();await wait(p);r.data.reloaded=await read(p);
    r.data.reloadedExact=await getRaw(p)===old;
    if(!r.data.reloadedExact||r.data.reloaded.day!==r.data.before.day)throw Error('old snapshot not restored');
  }else{
    if(kind==='retry'){
      const exportBtn=p.locator('#save-warn').getByRole('button',{name:'진행 사본 내려받기',exact:true});
      const [d]=await Promise.all([p.waitForEvent('download'),act(exportBtn)]);
      const tmp=await d.path(),saved=JSON.parse(fs.readFileSync(tmp,'utf8'));
      r.data.download={name:d.suggestedFilename(),day:saved.day,bytes:fs.statSync(tmp).size};
    }
    const retry=p.locator('#save-warn').getByRole('button',{name:'다시 저장',exact:true});
    if(kind==='retry'){
      await act(retry);await p.waitForTimeout(200);r.data.retryStillFull=await read(p);
    }
    await clearFill(p);await act(retry);await p.waitForFunction(()=>!Game.saveErr&&Game.savedDay===Game.state.day);
    r.data.recovered=await read(p);const newRaw=await getRaw(p);r.data.newRawDiffers=newRaw!==old;
    await p.reload();await wait(p);r.data.reloaded=await read(p);r.data.reloadPreservesCurrent=await getRaw(p)===newRaw;
    if(!r.data.newRawDiffers||r.data.reloaded.day!==r.data.failed.day||r.data.recovered.warning||r.data.reloaded.error)throw Error('retry/reload did not persist progress');
  }
 }
 }catch(e){r.error=String(e);r.at=await read(p).catch(()=>null);}
 finally{results.push(r);await ctx.close();fs.writeFileSync(path.join(target,'summary.json'),JSON.stringify(results,null,2));}
 console.log(JSON.stringify({kind,width,gameErrors:r.pageError,error:r.error,limit:r.data.limit?.boundaryBytes,stored:r.data.failed?.storedDay,day:r.data.failed?.day,savedAfter:r.data.reloaded?.storedDay,held:r.data.held?.held}));
}
(async()=>{
 await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
  const cases=[['retry',1280],['refresh',390],['backup',390],['calibrate',390],...(from?[['clean-fixture',390,from]]:[])];
  for(const a of cases.filter(([kind])=>!process.env.D57_CASE||process.env.D57_CASE.split(',').includes(kind)))await caseOne(b,base,...a);
 }finally{await b.close();server.close();}
 if(results.some(r=>r.error))process.exitCode=2;
})().catch(e=>{console.error(e);process.exitCode=1;});
}
if (operation === "audit") {
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const [dir,out]=process.argv.slice(2);
if(!dir||!out)throw Error('audit RAW_DIR OUTPUT.json');
const all=fs.readdirSync(dir).filter(f=>f.endsWith('.json.gz')).sort().map(f=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,f)))));
const typ=(e)=>e.meta.mode+'-'+e.meta.variant;
const qt=(a,p)=>{if(!a.length)return null;a=[...a].sort((a,b)=>a-b);const j=(a.length-1)*p,n=Math.floor(j);return Math.round(a[n]+(j-n)*((a[n+1]??a[n])-a[n]));};
const ranges=(x)=>x.length?{n:x.length,min:Math.min(...x),median:qt(x,.5),p95:qt(x,.95),max:Math.max(...x)}:{n:0};
const names=new Set(all.map(typ));
const report={count:all.length,groups:{},browserRaw:{},failed:[],max:[],keys:{},logs:{},anomalies:[]};
const each=all.filter(e=>e.meta.variant==='normal');
for(const group of names){
 const a=all.filter(e=>typ(e)===group);
 const days=[...a.flatMap(x=>x.days.map(d=>d.state).filter(Number.isFinite))], counts={};
 let del=[],results={},positive=[],bigDays=[],os={};
 const important=['inventory','mercs','log','missions','pendingReports','reportSlot','annihs','calamityLog','scourgeLog','contracts','provinces','missionOdd','captains','companies','market','factions','endings','recruits','scout','staff','branches','tbResolved','scoutRuns'];
 for(const e of a){
  for(const [k,v] of Object.entries(e.meta.keyMap))report.keys[k]=(report.keys[k]||0)+v;
  if(e.meta.failures.length)report.failed.push(e.meta);os[e.meta.ending||'D500']=(os[e.meta.ending||'D500']||0)+1;
  const p=e.peak, same=e.days.find(d=>d.d===p.day);
  bigDays.push({seed:e.meta.seed,day:p.day,total:p.total,pending:p.pending,fields:p.fields,counts:p.counts,stable:same?.state??null});
  for(let i=1;i<e.days.length;i++){
   const x=e.days[i],y=e.days[i-1];
   if(Number.isFinite(x.state)&&Number.isFinite(y.state)&&x.d-y.d===1){const k=x.state-y.state;del.push(k);if(k>0)positive.push(k);}
  }
  for(const n of important){
   const t=e.days.map(y=>y.counts?.[n]||0);
   const c=counts[n]||={max:0,runs:0};
   c.max=Math.max(c.max,...t);
   if(t.some(v=>v))c.runs++;
  }
  const ln=e.days.filter(d=>Number.isFinite(d.state));if(ln.at(-1)?.d!==e.meta.day||ln.length!==e.meta.day)report.anomalies.push([e.meta.label,e.meta.seed,e.meta.day,ln.length]);
 }
 for(const day of [1,100,300,500]){
  const vals=a.flatMap(x=>x.markers[day]?[x.markers[day]]:[]);
  const fields={};for(const n of important)fields[n]=ranges(vals.map(j=>j.fields[n]||0));
  results[day]={n:vals.length,state:ranges(vals.map(j=>j.state)),fields};
 }
 const measured=(from,to)=>a.flatMap(x=>x.markers[from]&&x.markers[to]?[(x.markers[to].state-x.markers[from].state)/(to-from)]:[]);
 report.groups[group]={n:a.length,seeds:a.map(x=>x.meta.seed).sort((x,y)=>x-y),ends:os,endDay:ranges(a.map(x=>x.meta.day)),finalState:ranges(a.map(x=>x.days.at(-1).state)),dailyDelta:ranges(del),positiveDelta:ranges(positive),saveWrites:a.reduce((sum,x)=>sum+x.meta.sequence,0),
   netGrowth:{d1_100:ranges(measured(1,100)),d100_300:ranges(measured(100,300)),d300_500:ranges(measured(300,500))},
   stateRanges:ranges(days),maxSave:ranges(a.map(x=>x.peak.total)),maxPending:ranges(a.map(x=>Math.max(...x.days.map(y=>y.maxPending)))),
   pendingValue:ranges(a.map(x=>Math.max(...x.days.map(y=>y.pendingBytes)))),counts,milestones:results,
   peakRows:bigDays.sort((x,y)=>y.total-x.total).slice(0,5),
   logTrim:a.map(e=>[e.meta.seed,Math.max(...e.days.map(x=>x.logN)),e.days.at(-1).logLast,e.meta.day])};
}
for(const p of all){
 const {mode,variant,seed}=p.meta,b=p.peak;
 const f=path.join(dir,mode+'-'+seed+'-'+variant+'-peak.save.json'), st=JSON.parse(fs.readFileSync(f,'utf8'));
 const dup=st.pendingReports.concat(st.reportSlot?.item?[st.reportSlot.item]:[]).flatMap(r=>r?.battle&&r.final?.raid&&JSON.stringify(r.battle)===JSON.stringify(r.final.raid)?[2*JSON.stringify(r.battle).length]:[]);
 report.max.push({mode,variant,seed,day:b.day,total:b.total,pending:b.pending,dup:dup.reduce((x,y)=>x+y,0),largest:Object.entries(b.fields).sort((a,b)=>b[1]-a[1]).slice(0,12),inventory:st.inventory?.length||0,history:st.log.length});
}
report.max.sort((a,b)=>b.total-a.total);
for(const t of [100,300,500])report.logs[t]=all.flatMap(a=>a.markers[t]?[a.markers[t].log]:[]);
report.normalTotal=each.length;
fs.writeFileSync(out,JSON.stringify(report,null,2));
console.log(JSON.stringify({count:report.count,normal:report.normalTotal,groups:Object.fromEntries(Object.entries(report.groups).map(([k,v])=>[k,{n:v.n,days:v.endDay,p:v.maxSave.max,end:v.ends}])),failed:report.failed.length,anomalies:report.anomalies,max:report.max.slice(0,3)}));
}
if (!["sim","browser","audit"].includes(operation)) throw Error("Expected sim, browser or audit");
