#!/usr/bin/env node
'use strict';
const operation=process.argv.splice(2,1)[0];
if (operation === "sim") {
'use strict';
// D56 stores matched real records (including individual stages) alongside
// event facts observed from the actual engine API. No repository writes.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const [root,out,kind,raw,limit='300']=process.argv.slice(2),seed=+raw,scout=kind==='scout',off=kind==='off';
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=path.resolve(root);process.env.SIM_UNIT_KNOBS=process.env.SIM_PACE_KNOBS='{"on":true}';if(scout)process.env.SIM_SCOUT_KNOBS='{"on":true}';
if(off)process.env.SIM_MOR_KNOBS='{"on":0}';
const {run}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
const R=[],traces=new Map(),seen=new Set();let proof=0,miss=0,nums, G;
function key(spec,hash){return spec?.seed+':'+hash;}
function capture(st,rec){
 const round=t=>+t.toFixed(2);
 const events=st.events.filter(e=>e.kind==='mor'||/대장이 쓰러졌다/.test(e.text)).map(e=>[round(e.t),e.text,e.side,e.gid??null]);
 const groups=st.groups.map(g=>({id:g.id,kind:g.kind,side:g.side,name:g.name,foe:!!g.mfl,mix:!!g.mmix,fallen:!!g.mflGone,out:!!g.routed,order:!!g.morder,time:!!g.mtime,
   captain:g.captain&&[g.captain.named||null,g.captain.alive,g.captain.alive?null:round(g.captain.downAt),!!g.captain.boss,!!g.captain.mfl],
   units:g.units.filter(u=>!u.summon).map(u=>[u.named||null,!!u.alive,!!u.fled,!!u.recruit,!!u.mfl,u.g?.morder??null])}));
 return {end:rec.end,winner:rec.winner,t:rec.t,hash:rec.hash,mr:!!st.mor,how:rec.how,mor:rec.mor,m0:rec.m0,key:st.mor?.key||[],events,groups,rule:st.rule,pool:rec.pool,wd:rec.wd,log:st.mor?.log||[]};
}
function onReport(r,g,ctx){
 if(!r?.quest||(!r.battle?.spec&&!r.final))return;
 const record=(b,phase,idx)=>{if(!b?.spec)return null;
  let v=traces.get(key(b.spec,b.hash));
  if(!v){const x=ctx.Battle.begin(b.spec);while(!x.over)ctx.Battle.step(x);v=capture(x,ctx.Battle.record(x));miss++;}
  if(v.hash!==b.hash||v.end!==b.end||v.winner!==b.winner)throw Error('hash disagree '+key(b.spec,b.hash));
  return [phase,idx,b.spec.seed,v];};
 if(seen.has(r))return;seen.add(r);
 const cr=r.final ? [...r.final.duels.map((b,i)=>record(b,'duel',i)),record(r.final.raid,'raid',0)] : [record(r.battle,'report',0)];
 const a=cr.filter(Boolean);if(a.length)R.push({day:r.day??g.state.day,id:r.quest.id,title:r.quest.title,r,a});
}
const outRun=run(seed,+limit,'all',{resolve:'battle',shadow:false,scoutBot:'base',onStart(g,ctx){
 G=g;nums={pace:g.state.paceRule,unit:g.state.unitRule,scout:!!g.state.scoutRule,morale:ctx.Stats.MOR.ON};
 if(nums.pace!==8||nums.unit!==2||nums.morale!==(off?0:1)||nums.scout!==scout)throw Error('unexpected flags '+JSON.stringify(nums));
 const B=ctx.Battle, original=B.run;
 B.run=function(spec){
   // The unmodified exported begin, step and record operations implement the
   // very same runner; in each worker also verify an original run exactly.
   const st=B.begin(spec);while(!st.over)B.step(st);
   const rec=B.record(st);if(proof===0){const plain=original.call(B,spec);if(JSON.stringify(plain)!==JSON.stringify(rec))throw Error('hook mismatch');proof++;}
   traces.set(key(spec,rec.hash),capture(st,rec));return rec;
 };
},onReport});
const summary={seed,kind,limit:+limit,days:G.state.day,ending:G.state.over??null,nums,proof,reran:miss,r: R.length,b:R.reduce((n,x)=>n+x.a.length,0),resultDay:outRun.day};
fs.mkdirSync(out,{recursive:true});const save=path.join(out,kind+'-'+seed+'.json.gz');
fs.writeFileSync(save+'.tmp',zlib.gzipSync(JSON.stringify({summary,rows:R}),{level:3}));fs.renameSync(save+'.tmp',save);
console.log(JSON.stringify(summary));
}
if (operation === "browser") {
'use strict';
// All text comes from the browser loaded with the exact game sources.
// Harness exports a private report entry point and asks the real playback to
// draw the final frame immediately instead of drawing intermediate frames.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),http=require('node:http'),{chromium}=require('playwright');
const [root,out,...dirs]=process.argv.slice(2), players=+(process.env.D56_PAGES||3);
const full=process.env.D56_REPLAY==='full';
if(!root||!out||!dirs.length)throw Error('browser.cjs BUILD OUTPUT SIM_DIRECTORY [SIM_DIRECTORY...]');
fs.mkdirSync(out,{recursive:true});
const assets=new Set(),files=new Map();
function add(rel,fragment,patch){
 const src=files.get(rel)||fs.readFileSync(path.join(root,rel),'utf8');
 if(src.split(fragment).length!==2)throw Error('source anchor '+rel);
 files.set(rel,src.replace(fragment,patch));
}
add('js/ui.js','    init, render, toast, tabs, setTab,','    d56MissionReport: missionReport, init, render, toast, tabs, setTab,');
const label = "  function label(c, str, x, y, size, color, align = 'center') {";
add('js/battle_symbols.js',label,label+'\n    if (globalThis.__d56Paint && (y <= 37 || x === 320 && y === 206)) globalThis.__d56Text.push([String(str), Math.round(x), Math.round(y), align]);');
const beforeField = "      const live = st.units.filter((u) => u.alive && !u.fled);";
const header = "      // 머리띠: 양쪽 서 있는 수 + 전력 막대";
const afterHeader = "      // 궁극기 띠 (P3): 자리는 위에서 잡았다.";
const finalRibbon = "      if (endLabel) {";
add('js/battle_symbols.js',beforeField,'      if (!globalThis.__d56Paint) {\n'+beforeField);
add('js/battle_symbols.js',header,'      }\n'+header);
add('js/battle_symbols.js',afterHeader,'      if (!globalThis.__d56Paint) {\n'+afterHeader);
add('js/battle_symbols.js',finalRibbon,'      }\n'+finalRibbon);
add('js/battle_symbols.js',"      const c = cvs.getContext('2d');","      const c = globalThis.__d56Context || cvs.getContext('2d');");
add('js/battle.js',"    const ctx = cvs.getContext('2d');","    const ctx = globalThis.__d56Context || cvs.getContext('2d');");
add('js/battle.js',"      legend = BattleSym.legend({","      legend = globalThis.__d56Frame ? document.createElement('details') : BattleSym.legend({");
const start="    if (typeof Art !== 'undefined' && Art.beforeBattle) cancelSheetWait = Art.beforeBattle(st.units, start);";
add('js/battle.js',start,`    if (globalThis.__d56Frame) {
      const terminal = globalThis.__d56Terminal;
      let rec;
      if (!terminal) {
        while (!st.over) { step(st); turnWatch.after(); }
        rec = record(st);
        if (real && report.battle) turnMemo.set(report.battle.spec, turnWatch.result());
      } else {
        // Terminal projection from the simulator. Leave the report and renderer
        // intact. Only stable terminal fields with an observable influence on
        // the header, morale meter and result ribbon are transferred.
        st.over = true; st.endT = st.t = terminal.t; st.winner = terminal.winner;
        st.end = terminal.end === 'wipe' || terminal.winner === 0 && terminal.end === 'rout' ? null : terminal.end;
        if (st.mor) {
          st.mor.P = terminal.mor; st.mor.s = terminal.m0;
          st.mor.key = terminal.key; st.mor.gone = [0,1].map(s=>terminal.key.some(e=>e.s===s&&e.k==='gone'));
          st.mor.how = terminal.how; st.mor.pool = terminal.pool;
        }
        let wi=0;
        st.groups.forEach((g,i)=>{
          const t = terminal.groups[i]; if(!t)throw Error('missing group');
          g.side=t.side; g.routed=t.out; g.morder=t.order; g.mtime=t.time;
          g.units.filter(u=>!u.summon).forEach((u,j)=>{
            const q=t.units[j]; if(!q)throw Error('missing unit');
            const wd=terminal.wd?.[wi++], left=wd==='o'||wd==='r';
            u.alive=q[1]; u.fled=q[2]; if(!u.alive)u.hp=0;
            // Mixed groups share a visual name, but departing units may inhabit
            // a virtual routed group while the fearless unit still fights.
            if(left&&!g.routed&&!u.fled||q[5]!=null&&q[5]!==g.morder)
              u.g=Object.assign(Object.create(g),{morder:q[5],routed:!!(g.routed||left)});
            u.side=t.side;
          });
        });
        rec={hash:terminal.hash,end:terminal.end,winner:terminal.winner,how:terminal.how,mor:terminal.mor,mkey:terminal.mr?terminal.key:undefined};
      }
      globalThis.__d56Paint = true;
      if (symOn) { sym.tick(st.t); sym.draw(symCvs, st.t, { text: endText(), good: won }); }
      else draw(ctx, view, st, performance.now(), { text: endText(), good: won });
      globalThis.__d56Paint = false;
      globalThis.__d56Frame(rec, st);
      return wrap;
    }
${start}`);
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.svg':'image/svg+xml'};
function server(){
 return http.createServer((q,r)=>{
 const rel=decodeURIComponent(new URL(q.url,'http://127.0.0.1').pathname.slice(1))||'index.html';
 if(!rel.split('/').every(p=>p!=='.'&&p!=='..')){r.writeHead(404);r.end();return;}
 const patched=files.get(rel);if(patched){r.writeHead(200,{'Content-Type':types['.js']});r.end(patched);return;}
 fs.readFile(path.join(root,rel),(e,b)=>{r.writeHead(e?404:200,{'Content-Type':types[path.extname(rel)]||'application/octet-stream'});r.end(e?'not found':b);});});
}
async function pageFor(b,base){
 const p=await b.newPage({viewport:{width:1280,height:900}}),err=[];
 p.on('pageerror',e=>err.push(e.message));
 await p.route(/\/assets\//,r=>{assets.add(r.request().url().split('/assets/')[1]);return r.fulfill({status:204,body:''});});
 await p.addInitScript(()=>{
  localStorage.setItem('pixel-guild-battle-view','sym');localStorage.setItem('pixel-guild-bgm','{"on":false}');
  // Ignore pixel rasterization, not game logic or canvas text. measureText
  // stays native. Captured tuples are the actual renderer's strings and locations.
  const C=CanvasRenderingContext2D.prototype, ft=C.fillText;window.__d56Text=[];
  for(const k of ['drawImage','fill','stroke','clip','strokeRect','fillRect','clearRect','strokeText'])C[k]=function(){};
  C.fillText=function(){if(!window.__d56Paint)return ft.apply(this,arguments);};
  window.__d56Context=document.createElement('canvas').getContext('2d');
 });
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state&&typeof UI.d56MissionReport==='function');
 return {p,err};
}
function render(data){
 return (typeof data==='string'?JSON.parse(data):data).map(({r,phase})=>{
   let notice=null;
   const read=(d,sel)=>d.querySelector(sel)?.textContent??null;
   try{
     const R=phase.map(([kind,idx,expected,terminal])=>{
       const rec=kind==='duel'?r.final.duels[idx]:kind==='raid'?r.final.raid:r.battle;
       const v=kind==='report'?r:{quest:r.quest,battle:rec,outcome:rec.winner===0?'success':rec.end==='wipe'?'disaster':'fail',notes:[]};
       Game.judgedHere.add(rec);
       window.__d56Text=[];let got,st;
       window.__d56Terminal=terminal||null;window.__d56Frame=(a,b)=>{got=a;st=b;};
       try{Battle.play(v,()=>{});}finally{window.__d56Terminal=null;window.__d56Frame=null;window.__d56Paint=false;Battle.stop();}
       if(!got||got.hash!==expected)throw Error('browser record hash '+got?.hash+' expected '+expected);
       const h=window.__d56Text.filter(([s,x,y])=>y<=37&&(/사기|흔들림|후퇴|패주|무너짐|시간 끝|전멸|겁 없음|^\d+$|^[아적]/.test(s)));
       if(!h.length)throw Error('no painted header');
       const end=window.__d56Text.filter(([s,x,y])=>y===206&&x===320).map(row=>row[0]).at(-1)||null;
       return {kind,idx,hash:got.hash,winner:got.winner,end:got.end,how:got.how,mor:got.mor,key:got.mkey,header:h,endLabel:end};
     });
     // The separately serialized final copy points to the same played spec for
     // the game's own turn cache, just as the live report does.
     if(r.final&&r.battle){
       const latest=r.final.raid||r.final.duels.at(-1);
       if(latest?.hash===r.battle.hash)r.battle=latest;
     }
     const d=UI.d56MissionReport(r);
     const banners=[...d.querySelectorAll('.kb-row .chip')].map(x=>x.textContent);
     const details=[...d.children].map(x=>x.textContent);
     return {R,reason:read(d,'.report-end'),flow:details.find(t=>t.startsWith('사기 흐름:'))||null, result:read(d,'.report-banner'), turn:read(d,'.report-turn'),banners,
       forecast:details.filter(t=>/승률|예상 사기|사기 예측|예상 승패/.test(t)).slice(0,4)};
   }catch(e){return{error:String(e),at:e.stack?.split('\n').slice(0,4)};}
 });
}
(async()=>{
 const s=server().listen(0,'127.0.0.1');await new Promise(r=>s.once('listening',r));const base='http://127.0.0.1:'+s.address().port;
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--js-flags=--expose-gc']});
 const policy=process.env.D56_WATCH==='1',known=new Set(),claimed=new Set();let miss=0;
 try{await Promise.all(Array.from({length:players},async()=>{
   let w=await pageFor(b,base);
   while(true){
     const q=dirs.flatMap(d=>fs.readdirSync(d).filter(n=>n.endsWith('.json.gz')).sort((x,y)=>x.localeCompare(y,undefined,{numeric:true})).map(n=>[d,n]))
       .filter(([d,n])=>(path.basename(d)!=='raw'||n.startsWith('scout-'))&&!claimed.has(path.basename(d)+'-'+n)&&(!process.env.D56_INCLUDE||new RegExp(process.env.D56_INCLUDE).test(n)));
     if(!q.length){if(policy&&!fs.existsSync(process.env.D56_DONE||'/tmp/d56/sim-done')){await new Promise(r=>setTimeout(r,1200));continue;}break;}
     const [d,n]=q[0],name=path.basename(d)+'-'+n, target=path.join(out,name);claimed.add(name);if(fs.existsSync(target))continue;
     const j=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(d,n))));
     const result=[];let pageErrors=w.err.length;
     for(let i=0;i<j.rows.length;i+=14){
       const slice=j.rows.slice(i,i+14).map(({r,a})=>({r,phase:a.map(([k,ix,s,t])=>[k,ix,t.hash,full?null:{hash:t.hash,end:t.end,winner:t.winner,t:t.t,how:t.how,mr:t.mr,mor:t.mor,m0:t.m0,key:t.key,pool:t.pool,wd:t.wd,groups:t.groups}])}));
       let data;for(let retry=0;retry<3;retry++){
         try{data=await w.p.evaluate(render,JSON.stringify(slice));break;}
         catch(e){if(retry===2)throw e;await w.p.close().catch(()=>{});w=await pageFor(b,base);}
       }
       result.push(...data); if(i%42===28)await w.p.evaluate(()=>globalThis.gc?.());
     }
     const errs=result.filter(x=>x.error).length;miss+=errs;
     const report={summary:j.summary,result,method:full?'full':'terminal',errors:w.err.slice(pageErrors)};
     fs.writeFileSync(target+'.tmp',zlib.gzipSync(JSON.stringify(report),{level:3}));fs.renameSync(target+'.tmp',target);known.add(name);
     console.log(JSON.stringify({name,n:result.length,b:j.summary.b,errors:errs,browserErrors:report.errors,...(errs?{first:result.find(x=>x.error)}:{})}));
     if(known.size%3===0){await w.p.close();w=await pageFor(b,base);}
   }
   await w.p.close();
 }));}finally{await b.close();s.close();}
 if(miss)process.exitCode=2;
})().catch(e=>{console.error(e);process.exitCode=1;});
}
if (operation === "audit") {
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const [home,output]=process.argv.slice(2);
if(!home||!output)throw Error('audit.cjs WORK OUTPUT');
const plans=[['modern','ui-modern',/^(basic|off)-/],['raw','ui',/^scout-/]];
const byGroup={}, meta=[], endings={}, phaseTypes={}, cases={}, observations={}, errors=[], missing=[], predictions=[], bstats={}; let nr=0,np=0;
const stream=f=>JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
const inc=(o,k,n=1)=>o[k]=(o[k]||0)+n;
function put(o,k,example){const arr=o[k]||=([]);if(arr.length<6)arr.push(example);}
function event(t,s,p){return t.key.some(v=>v.s===s&&v.k===p);}
function crop(x){return String(x).slice(0,300);}
function counts(group,name,field,ex){const k=group+'|'+name;const a=cases[k]||={n:0,reason:{},flow:{},end:{},head:{},issues:{}};a.n++;if(field){for(const [f,v] of Object.entries(field))if(a[f])inc(a[f],v==null?'(없음)':v);}if(ex)put(observations,k,ex);return a;}
const beforeReason=s=>s?.split(/\s*\(\d+초\)/)[0]||null;
const reasonType=reason=>{
 if(!reason)return 'none';
 if(/단원이 모두 쓰러지고 지휘할 사람 없는 (?:지원군|지원 부대)/.test(reason))return 'allDownSupport';
 if(/단원이 모두 쓰러지고 (?:직속 신병|빈자리를 채운 수습)/.test(reason))return 'allDownRecruit';
 if(/용병단은 먼저.*남은 (?:지원군|지원 부대)/.test(reason))return 'orderSupport';
 if(/아군 사기가 바닥나 질서 있게/.test(reason))return 'allyZeroRetreat';
 if(/남은 아군이 질서 있게|아군이 전열을 잃고/.test(reason))return 'allyLoneRetreat';
 if(/아군 사기가 바닥났고 지휘/.test(reason))return 'allyZeroRout';
 if(/남은 아군이 지휘할 사람 없이|아군이 패주/.test(reason))return 'allyRout';
 if(/제한 시간 안에/.test(reason))return 'fieldTime';
 if(/제한 시간 동안/.test(reason))return 'holdTime';
 if(/아군이 모두 쓰러졌/.test(reason))return 'allyWipe';
 if(/적을 모두 쓰러뜨렸/.test(reason))return 'foeWipe';
 if(/적 사기가 바닥나 겁 있는 적/.test(reason))return 'enemyMixed';
 if(/적 사기가 바닥나 적이 질서/.test(reason))return 'enemyZeroWithdraw';
 if(/적 사기가 바닥나 적이 달/.test(reason))return 'enemyZeroRout';
 if(/남은 적이 무리마다 질서/.test(reason))return 'enemyLoneRetreat';
 if(/남은 적이 무리마다 흩어/.test(reason))return 'enemyLoneRout';
 if(/겁 없는 적.*머릿수/.test(reason))return 'enemyFearlessFall';
 if(/보스.*쓰러졌습니다/.test(reason))return 'bossDown';
 if(/적이 달아났습니다/.test(reason))return 'legacyFoeRout';
 if(/적이 물러났습니다/.test(reason))return 'foeOther';
 return 'other:'+reason;
};
const numberLabel=v=>String(v>0&&v<1?1:Math.round(v));
const good=o=>o==='great'||o==='success';
const captionSide=(h,side)=>h.filter(x=>x[1]!==320&&(side===0?x[1]<320:x[1]>320)&&x[2]<=20).map(x=>x[0]);
for(const [src,ui,filter] of plans){
 const dir=path.join(home,src);if(!fs.existsSync(dir))continue;
 for(const n of fs.readdirSync(dir).filter(n=>n.endsWith('.json.gz')&&filter.test(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))){
 const raw=stream(path.join(dir,n)), dest=path.join(home,'ui-v4',src+'-'+n), group=raw.summary.kind;
 meta.push({...raw.summary,hasBrowser:fs.existsSync(dest)});if(!fs.existsSync(dest)){missing.push(src+'/'+n);continue;}
 const view=stream(dest);meta.at(-1).browserMethod=view.method||'full';if(raw.rows.length!==view.result.length)throw Error('length '+n);
 const gg=byGroup[group]||={reports:0,phases:0,match:0,uiErr:0};gg.reports+=raw.rows.length;
 for(let j=0;j<raw.rows.length;j++){
  const {r,a,day,id,title}=raw.rows[j],u=view.result[j];if(day>300){gg.reports--;continue;}nr++;
  if(u.error){gg.uiErr++;errors.push({group,day,id,error:u.error});continue;}
  const categories=new Set(),q=r.quest;
  if(q.final)categories.add('최종 결전');else if(q.campaign)categories.add('원정');else if(q.boss)categories.add('지역 보스');else if(q.tbHero)categories.add('영웅 토벌');else if(q.story||q.capStory)categories.add('이야기');else categories.add('일반');
  if(q.scourge||q.final||['beasts','demons','dead','blight','deep'].includes(q.target)||/^scourge_|^cal/.test(q.target||''))categories.add('재앙 관련');
  const reporterGood=good(r.outcome), explanation=beforeReason(u.reason), rt=reasonType(explanation);
  if(u.forecast.length)predictions.push([group,raw.summary.seed,day,id,u.forecast]);
  if(!r.battle)continue;
  for(let ua=0;ua<a.length;ua++){
   const [ph,ix,bs,t]=a[ua],uiP=u.R[ua];np++;gg.phases++;
   if(uiP?.hash===t.hash)gg.match++;else{errors.push({group,day,id,error:'phase hash '+t.hash+' != '+uiP?.hash});continue;}
   const actual=r.final?(ph==='duel'?r.final.duels[ix]:r.final.raid):r.battle;
   const isMain=ph==='report'||ph==='raid'||(r.final&&!r.final.raid&&ix===r.final.duels.length-1);
   const outcomeWin=t.winner===0, keyGone=event(t,0,'gone'), foeGone=event(t,1,'gone'), zero=event(t,0,'zero');
   const allyLone=t.events.filter(e=>e[2]===0&&e[1].includes('마지막 한 명이 물러난다')), soleMain=allyLone.find(e=>Math.abs(e[0]-t.t)<0.061);
   const supportLone=allyLone.find(e=>t.groups.find(g=>g.id===e[3])?.kind==='support'&&t.t-e[0]>.1);
   const support=t.groups.some(g=>g.kind==='support'&&g.side===0), landmark=actual.spec.groups.some(g=>g.landmark), hitch=actual.spec.groups.some(g=>g.tbHero==='ally');
   const fearless=t.groups.some(g=>g.side===1&&(g.foe||g.mix)), killedFearless= t.events.some(e=>e[2]===1&&/무너짐!/.test(e[1]));
   const enemyLeader=t.groups.some(g=>g.side===1&&g.captain&&!g.captain[1]), sideLeader=t.groups.some(g=>['own','ext'].includes(g.kind)&&g.side===0&&g.captain&&!g.captain[1]);
   const successor=t.events.some(e=>e[2]===0&&e[1].includes('지휘를 잇는다'));
   const lab=uiP.endLabel, L=captionSide(uiP.header,0),F=captionSide(uiP.header,1);
   const ex={group,seed:raw.summary.seed,day,id,title,phase:ph,hash:t.hash,battleSeed:bs,t:t.t,k:t.key,end:t.end,how:t.how,win:outcomeWin,outcome:r.outcome,why:u.reason,flow:u.flow,turn:u.turn,endLabel:lab,header:uiP.header,events:t.events.slice(-14),groups:t.groups.map(x=>[x.name,x.kind,x.side,x.captain,x.out,x.order,x.units.filter(y=>y[1]).length])};
   const tag=(n,flags=[])=>{const x=counts(group,n,{reason:isMain?rt:'단계별 보고 원인 없음',flow:isMain?u.flow?.startsWith('사기 흐름:')?'있음':'없음':'해당 없음',end:lab,head:[...L,...F].filter(l=>/후퇴|패주|전멸|무너짐|시간 끝/.test(l)).join('/')},ex);for(const f of flags)inc(x.issues,f);};
   const issue=(f)=>{inc(bstats,f);put(observations,'ISSUE|'+f,ex);};
   inc(phaseTypes,group+'|'+ph);inc(endings,group+'|'+[+outcomeWin,t.end,t.how||'-'].join('/'));
   for(const c of categories)tag(c);
   if(support)tag('지원군 동행');
   if(landmark)tag('명소 원군 실출전');
   if(hitch)tag('편승 영웅 실출전');
   if(ph==='duel')tag('결전 각개');
   if(ph==='raid')tag('결전 토벌전');
   if(t.mr){
    if(t.end==='time')tag(t.rule==='hold'?'거점 시간 종료':'야전 시간 종료');
    if(t.end==='retreat'&&!outcomeWin)tag('아군 후퇴');
    if(t.end==='rout'&&!outcomeWin)tag('아군 패주');
    if(t.end==='wipe')tag(outcomeWin?'적 전멸':'아군 전멸');
    if(supportLone)tag('지원군 먼저 이탈');
    if(t.key.some(x=>x.l))tag('직속 먼저 후퇴 + 나머지 패주(l)');
    if(fearless)tag('겁 없는 적 편성');
    if(killedFearless)tag('겁 없는 무리 실제 붕괴');
    if(t.pool?.[1]===0)tag('적 저장고 없음');
    if(sideLeader)tag(successor?'아군 대장 쓰러짐 + 승계':'아군 대장 쓰러짐 + 승계 없음');
    if(enemyLeader)tag('적 우두머리 쓰러짐');
    if(zero)tag('아군 사기 0 도달');
    if(keyGone)tag('아군 편 전체 0.5초 뒤 붕괴');
    if(foeGone)tag('적 사기 바닥 이탈(혼합 포함)');
    if(soleMain&&!keyGone)tag('종료 틱 아군 외톨이 이탈');
    if(isMain&&r.final&&!r.final.raid)tag('각개 뒤 토벌대 없음');
    if(isMain&&rt==='allyZeroRetreat'&&!keyGone)issue(soleMain?'zero-before-lone-'+ph:'zero-without-gone-'+ph);
    if(isMain&&rt==='allyZeroRout'&&!keyGone)issue('zero-rout-without-gone-'+ph);
    if(isMain&&rt==='allDownSupport'&&!t.groups.some(g=>g.side===0&&g.kind==='support'&&g.units.some(u=>u[1])))issue('says-support-without-living-support-'+ph);
    if(isMain&&rt==='allDownRecruit'&&!t.groups.some(g=>g.side===0&&g.kind==='own'&&g.units.some(u=>u[1]&&u[3])))issue('says-recruits-without-living-recruit-'+ph);
    if(outcomeWin&&isMain&&rt==='bossDown'&&!t.events.some(e=>/보스.+(쓰러짐|잃음)/.test(e[1])))issue('boss-claim-no-event-'+ph);
    if(isMain&&rt==='enemyFearlessFall'&&!killedFearless)issue('fearless-fall-no-headcount-event-'+ph);
    if(isMain&&u.flow){
     const decisive=t.key.filter(e=>e.k==='gone'&&e.s===(outcomeWin?1:0)).at(-1);
     if(decisive&&t.key.indexOf(decisive)>=4){
       const side=(decisive.f?'겁 있는 ':'')+(decisive.s===0?'아군':'적');
       const token=Math.max(1,Math.round(decisive.t))+'초 '+side+' '+(decisive.l?'남은 병력 패주':decisive.o?'후퇴':'패주');
       if(!u.flow.includes(token))issue('decisive-gone-not-in-first-four-'+ph);
     }
     const check=(v)=>v?.map((n,k)=>t.pool?.[k]===0?null:(k===0?'아군 ':'적 ')+numberLabel(n)).filter(Boolean).join(' · ');
     const want='사기 흐름: '+(t.m0?'시작 '+check(t.m0)+' → ':'')+'끝 '+check(t.mor);
     if(!u.flow.startsWith(want)||t.pool?.[1]===0&&!u.flow.includes('적 겁 없음'))issue('flow-number-mismatch-'+ph);
    }
    if(isMain&&!u.flow)issue('flow-missing-'+ph);
    if(!outcomeWin&&((t.end==='time'&&!L.includes('시간 끝'))||(t.end==='retreat'&&!L.includes('후퇴'))||(t.end==='rout'&&!L.includes('패주'))||(t.end==='wipe'&&!L.includes('전멸'))))issue('ally-header-vs-end-'+t.end+'-'+ph);
    if(outcomeWin&&t.end==='time'&&!F.includes('후퇴'))issue('hold-enemy-header-not-withdraw-'+ph);
    if(outcomeWin&&t.end==='rout'){
     const want=([['fall','무너짐'],['left','후퇴'],['withdraw','후퇴'],['fled','패주'],['rout','패주']].find(x=>x[0]===t.how)||[])[1];if(want&&!F.includes(want))issue('enemy-header-vs-how-'+ph);
    }
   }else{
    tag('사기 끔 호환 기록');if(isMain&&u.flow||uiP.header.some(x=>/양쪽 사기|겁 없음/.test(x[0])))issue('legacy-new-morale-'+ph);
   }
   if(!lab||/승리/.test(lab)!==outcomeWin)issue('ending-banner-winner-'+ph);
   if(isMain&&reporterGood!==outcomeWin)issue('report-winner-vs-phase-'+ph+(r.final&&!r.final.raid?'-no-raid':''));
  }
 }
 }
}
fs.writeFileSync(output,JSON.stringify({nr,np,byGroup,meta,endings,phaseTypes,cases,observations,bstats,errors,missing,predictions},null,2));
console.log(JSON.stringify({nr,np,byGroup,completed:meta.length,missing:missing.length,errors:errors.length,bstats,predictions:predictions.length}));
}
if (!["sim","browser","audit"].includes(operation)) throw Error("Expected sim, browser or audit");
