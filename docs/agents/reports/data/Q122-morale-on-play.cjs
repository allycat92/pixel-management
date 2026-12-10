#!/usr/bin/env node
'use strict';
const SINGLE_BATTLE_SKIP=['결과 보기 ▶▶','이 전투 건너뛰기 ▶▶'];
// Q122 read-only QA. See the accompanying report for browser, legacy and sim commands.
const f0=require('node:fs'),p0=require('node:path');
const build=p0.resolve(process.env.Q122_BUILD||'build'),output=p0.resolve(process.env.Q122_OUT||'q122-out');
f0.mkdirSync(output,{recursive:true});
if(process.argv[2]==='--fixtures'){
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const root=build;process.chdir(output);
const s=http.createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/inject'){r.writeHead(200,{'Content-Type':'text/html'});return r.end('<title>QA</title>');}const f=path.join(root,u==='/'?'/index.html':u);fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream'});r.end(e?'missing':b);});}).listen(0,'127.0.0.1');
const source=process.argv[3]?(()=>{const r=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));return r['pixel-guild-save-v4']||JSON.stringify(r);})():require('node:zlib').gunzipSync(Buffer.from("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",'base64')).toString('utf8');
const make=({name,on,roll})=>{
 const G=Game,s=G.state;
 s.resolve=roll?'roll':'battle';s.missions=[];s.pendingReports=[];s.reportSlot=null;s.over=null;s.ending=null;
 s.companies.forEach(x=>x.missionId=null);s.mercs.forEach(m=>{if(m.status==='quest')m.status='idle';delete m.missionId;});
 const c=G.ownCompanies()[0],m=G.availableMembers(c).slice(0,5), us=[{companyId:c.id,memberIds:m.map(x=>x.id)}];
 const qs=s.contracts.filter(q=>!q.final&&!q.capStory&&!q.boss&&!q.story&&!q.campaign);
 if(!qs.length)throw Error('no contract');
 const count=roll?Math.min(3,qs.length):1;const pending=[]; const tests=[];
 for(let n=0;n<count;n++){
   const initial=qs[n], code=roll?name+'-'+n:name;
   if(roll){s.missions=[];c.missionId=null;m.forEach(x=>{x.status='idle';delete x.missionId;});}
   G.dispatch(initial.id,us);const mi=s.missions.find(x=>x.contract.id===initial.id);if(!mi)throw Error('dispatch rejected '+initial.title);
   const sp=mi.spec;
   if(!roll&&!sp)throw Error('no frozen spec');
   if(!roll&&name!=='off'){
    const own=sp.groups.find(g=>g.kind==='own'), foe=sp.groups.find(g=>g.side===1);
    if(!own||!foe)throw Error('no sides');
    const stable={hp:5000000,atk:1,def:1000};const hit={tgt:'enemy',dmg:1,cd:0.65,range:100};
    if(name.startsWith('time')){
     sp.groups=[own,foe];sp.groups.forEach(g=>g.units.forEach(u=>{u.st={...stable};u.sk=[{...hit}];delete u.ult;u.p=[];}));
     if(name==='time-hold-fearless')foe.units.forEach(u=>{u.mon='해골 병사'; delete u.named;});sp.rule=name.startsWith('time-hold')?'hold':'field';sp.limit=90;
    }
    if(name==='fearless'){
     own.units.forEach(u=>{u.st={hp:2200,atk:1500,def:100};u.sk=[hit];u.p=[];delete u.ult;});
     foe.name='해골·슬라임';foe.units=['해골 병사','늪 슬라임','망령','해골 병사'].map((mon,i)=>({mon,arch:'grunt',st:{hp:i===0?900:220,atk:15,def:3},...(i===0?{boss:true,bigMon:true}:{})}));
     sp.groups=[own,foe];
    }
    if(['aide','low-rally','zero-rally','heir','member','only-recruit','only-support','led-support','led-survives','recruit-no-ghost','wipe'].includes(name)){
      const old=own.units[0], range=50;
      const S=(hp,atk,def)=>({hp,atk,def});
      const U=(name,role,hp,def=0)=>({cls:'warrior',named:name,...role,st:S(hp,1,def),sk:[{tgt:'enemy',dmg:1,cd:1,range}],p:[]});
      const captain=U(old.named||'하랄드',{leader:1},14);
      const aide=U('리코',{aide:1},1600,80);
      const other=U('마르코',name==='only-recruit'?{recruit:1}:{},1600,80);
      own.units=[captain,...(['aide','low-rally','zero-rally'].includes(name)?[aide]:name==='heir'?[{...aide,aide:0,named:'오스윈',p:[{name:'기사단 전법',succeed:true}]}]:[]),other];
      foe.units=[U('도적 감시병',{leader:1},3000,40),U('도적 정찰병',{},3000,40),U('도적 하수인',{},3000,40)];
      foe.units.forEach(u=>{u.st.atk=80;u.sk=[{tgt:'enemy',dmg:1,cd:.35,range}];});
      sp.groups=[own,foe];
      if(name==='recruit-no-ghost'||name==='led-support'){other.recruit=1;own.units=[captain,other];}
      if(name==='led-support'||name==='led-survives'){sp.groups.splice(1,0,{side:0,kind:'support',name:'마을 병사',units:[U('지원병1',{},200000,10000),U('지원병2',{},200000,10000),U('지원병3',{},200000,10000)]});foe.units[0]={...foe.units[0],boss:true,st:{hp:50000,atk:80,def:50}};}
      if(name==='led-survives'){own.units=[{...U('하랄드',{leader:1},200000,10000),cls:'archer',sk:[{tgt:'enemy',dmg:1,cd:1,range:300}]},U('대원1',{},5),U('대원2',{},5)];}
      if(name==='wipe')own.units=[captain];
      if(name==='only-support'){
        own.units=[captain];
        sp.groups.splice(1,0,{side:0,kind:'support',name:'마을 병사',units:[U('지원병1',{},1600,80),U('지원병2',{},1600,80)]});
      }
    }
    G.morPrep(sp); if(name==='low-rally')sp.mor.s[0]=27; if(name==='zero-rally')sp.mor.s[0]=1; if(name==='led-support')sp.mor.s[0]=26; if(name==='led-survives'){
      let found=null;
      for(const hp of [70,120,200,350,600,1200,3500,200000])for(let start=20;start<=66&&!found;start++){
       sp.mor.s[0]=start;sp.groups[1].units=Array.from({length:7},(_,i)=>({cls:'warrior',named:'지원병'+(i+1),st:{hp,atk:1,def:4},sk:[{tgt:'enemy',dmg:1,cd:1,range:50}],p:[]}));Game.morPrep(sp);sp.mor.s[0]=start;
       const r=Battle.begin(sp);let prior=false,escaped=false;
       while(!r.over){Battle.step(r);if(r.groups[0].routed&&r.groups[0].morder&&!r.groups[1].routed){prior=true;if(r.groups[0].units.some(u=>u.alive&&u.fled))escaped=true;}}
       if(prior&&r.mor.key.some(k=>k.l)&&r.groups[0].units.some(u=>u.alive))found={start,escaped,hp,units:sp.groups[1].units};
      }
      if(!found)throw Error('no survivorship support split found');
      sp.groups[1].units=found.units;Game.morPrep(sp);sp.mor.s[0]=found.start;
     } if(name==='recruit-no-ghost')sp.mor.s[0]=1; if(name==='member'||name==='only-recruit'||name==='only-support')sp.mor.s[0]=14; mi.est=G.forecast(sp);
   }
   // Directly process this frozen mission on the disposable copy. The actual game builds the report.
   s.missions=s.missions.filter(x=>x!==mi);
   const before={g:s.gold,rep:s.rep,m:s.mercs.map(m=>[m.id,m.morale])};
   G.resolveMission(mi);
   const r=s.pendingReports.find(x=>x.quest?.id===initial.id&&x.outcome);
   if(!r)throw Error('report missing '+code);
   const z=r.battle;
   const pre=z?.spec?Battle.begin(z.spec):null;
   let trace=null;
   if(pre){while(!pre.over)Battle.step(pre);
    trace={hash:Battle.record(pre).hash,events:pre.events.map(x=>[+x.t.toFixed(2),x.text,x.good??null]),log:Morale.fullLog(pre),pool:pre.mor?.pool,wd:Battle.record(pre).wd,
     state:{cap:Morale.caption(pre,null,0,false),winner:pre.winner,heads:pre.groups.map(g=>[g.name,g.morder,g.mfl,g.routed])}};}
   tests.push({code,before,after:{g:s.gold,rep:s.rep,m:s.mercs.map(m=>[m.id,m.morale])},title:r.quest.title,reward:r.quest.reward,out:r.outcome,gold:r.gold,rep:r.rep,rollSpec:!!r.mr,battle:z?{hash:z.hash,end:z.end,t:z.t,how:z.how,winner:z.winner,m0:z.m0,mor:z.mor,mkey:z.mkey,mlog:z.mlog,mr:z.mr,wd:z.wd}:null,notes:r.notes,members:r.members?.map(v=>[v.name,v.dm,v.id,v.dead]),trace});
   pending.push(r);s.pendingReports=[];
 }
 s.pendingReports=pending;G.save();G.emit(); return tests;
};
(async()=>{await new Promise(r=>s.once('listening',r));const url='http://127.0.0.1:'+s.address().port;const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{const cases=[['wipe',390,1,0],['led-survives',390,1,0],['heir',1280,1,0],['zero-rally',390,1,0],['led-support',390,1,0],['recruit-no-ghost',1280,1,0],['time-hold-fearless',1280,1,0],['time-field',390,1,0],['fearless',390,1,0],['aide',390,1,0],['low-rally',1280,1,0],['member',1280,1,0],['only-recruit',390,1,0],['only-support',1280,1,0]];
const filter=process.env.Q122_CASE?.split(',');await Promise.all(cases.filter(c=>!filter||filter.includes(c[0])).map(async ([name,width,on,roll])=>{
const p=await(await b.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390})).newPage();p.setDefaultTimeout(7000);p.setDefaultNavigationTimeout(15000);
const errors=[],shots=[];p.on('pageerror',e=>errors.push(String(e)));let fixture=[],fatal;
const M=p.locator('#modal .modal-body'), act=l=>width===390?l.tap():l.click();
try{
 await p.addInitScript(on=>{if(on)localStorage.setItem('pixel-guild-bgm','{"on":false}');window.qaCanvas=[]; const fill=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t,...a){if(/후퇴|무너짐|시간 끝/.test(String(t))) {qaCanvas.push([String(t),...a]);if(qaCanvas.length>1000)qaCanvas.shift();}return fill.call(this,t,...a);};let x=70279;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);},on);
 await p.goto(url+'/inject');await p.evaluate(raw=>localStorage.setItem('pixel-guild-save-v4',raw),source);await p.goto(url+'/');await p.waitForFunction(()=>typeof Game==='object'&&Game.state);
 if(name==='aide'){
  await act(p.getByRole('button',{name:'메뉴',exact:true}));
  const g=M.locator('.glossary').getByText(/전투 사기/).last();if(await g.count())await g.scrollIntoViewIfNeeded();
  shots.push({kind:'help',text:await M.innerText()});
  await p.screenshot({path:'help-glossary.jpg',type:'jpeg',quality:64,timeout:4500}).catch(()=>{});
  await act(M.getByRole('button',{name:'닫기',exact:true}));
 }
 if(name==='aide'||name==='time-hold-fearless')shots.push({kind:'semantics',facts:await p.evaluate(()=>{
   const unit=(named,extra={})=>({named,cls:'warrior',st:{hp:800,atk:1,def:100},sk:[{tgt:'enemy',dmg:1,range:100}],...extra}),g=(side,kind,units)=>({side,kind,name:kind,units});
   const b={seed:172,rule:'hold',limit:90,groups:[g(0,'own',[unit('노병',{leader:1}),unit('수습',{recruit:1})]),g(0,'support',Array.from({length:5},(_,i)=>unit('지원'+i))),g(1,'foe',[unit('뼈',{boss:true,leader:1,mon:'해골 병사'})])]};
   Game.morPrep(b);b.mor.s[0]=1;const t=Battle.begin(b),a=t.groups[0].units[0],e=t.groups[2].units[0];t.t=1;Morale.ult(t,a,'undying',{dur:4.5});const raised=t.mor.P[0];Morale.change(t,0,-9,'qa',false);const during=t.mor.P[0];t.t=5.51;Morale.change(t,0,-9,'qa',false);
   const alone=Morale.commander(t,1);t.groups[2].units[0].aide=1;const fearlessAide=Morale.commander(t,1);
   return {ultimate:Morale.ultText('veteran'),raised,during,after:t.mor.P[0],weight:[t.mor.Wown,t.mor.Wsup,Stats.MOR.AUX,t.units.map(u=>u.mw)],alone,fearlessAide};
 })});
 fixture=await p.evaluate(make,{name,on,roll});await p.waitForTimeout(650);
 let pictured=false;
 for(let i=0;i<18;i++){
  if(!await M.isVisible())break;
  let text=await M.innerText(),bs=(await M.locator('button:visible').allTextContents()).map(t=>t.trim());
  if(SINGLE_BATTLE_SKIP.some(x=>bs.includes(x))){
   await p.waitForFunction(()=>Battle.last()?.t>0.08,{},{timeout:6500}).catch(()=>{});const sp=M.getByRole('button',{name:/^속도 ×/}).first();for(let zz=0;zz<3&&await sp.isVisible()&&(await sp.innerText())!=='속도 ×4';zz++)await act(sp);const le=M.locator('.sym-legend > summary');if(await le.isVisible()){try{await act(le);shots.push({kind:'legend',text:await M.locator('.sym-legend').innerText({timeout:900}),tips:await M.locator('.sym-legend [title]').evaluateAll(a=>a.map(x=>x.title))});await act(le);}catch(e){shots.push({kind:'changed',text:String(e)});}}
   if(name!=='fearless'){
     const pattern=/^(aide|low-rally|zero-rally|heir)$/.test(name)?/지휘를 잇는다/:name.startsWith('led-')?/남은 병력 패주/:name.startsWith('time')?/시간 끝|제한 시간|후퇴/:/아군 후퇴|아군 패주|물러난다|물러났|달아났/;
     if(name.startsWith('time')) await p.waitForFunction(()=>Battle.last()?.over,{},{timeout:36000}).catch(()=>{});
     else await M.locator('.battle-ticker').getByText(pattern).last().waitFor({timeout:15000}).catch(()=>{});
     const ticker=await M.locator('.battle-ticker').innerText().catch(()=>null);
     await p.screenshot({path:name+'-battle-'+width+'.jpg',type:'jpeg',quality:72,timeout:4000}).catch(()=>{});
     shots.push({kind:'signal',ticker,state:await p.evaluate(()=>{const x=Battle.last();return x?{t:x.t,P:x.mor?.P,mkey:x.mor?.key,tag:x.groups.map(g=>[g.name,g.mtime,g.mfl,g.routed,g.units.map(u=>[u.named,u.fled,u.hp])]),paint:window.qaCanvas?.slice(-120),events:x.events.filter(e=>e.kind==='mor').map(e=>[e.t,e.text]),log:Morale.fullLog(x),floor:x.mor?.floors?.[0]?.map(v=>[v.v,v.until,v.by?.named]),caption:Morale.caption(x)}:null;})});
   }
   const b0=await p.evaluate(()=>{const st=Battle.last();return st?{t:st.t,P:st.mor?.P,pool:st.mor?.pool,seen:st.events.map(e=>e.text),caption:st.mor?Morale.caption(st):null}:null;});
   if(name==='fearless'&&!pictured){await p.screenshot({path:'fearless-battle-390.jpg',type:'jpeg',quality:78});pictured=true;}
   shots.push({kind:'live',text,b0,sz:await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth])});
  }else if(await M.locator('.report').count()){
   shots.push({kind:'report',text});
   if(!fs.existsSync(name+'-report-'+width+'.jpg')){await M.getByText(/사기 흐름/).first().scrollIntoViewIfNeeded().catch(()=>{});await p.screenshot({path:name+'-report-'+width+'.jpg',type:'jpeg',quality:78});}
  }else shots.push({kind:'other',text});
  const n=['모두 건너뛰기',...SINGLE_BATTLE_SKIP,'확인','다음 ▶','다음','계속하기','닫기'].find(x=>bs.includes(x));
  if(!n)break;const z=M.getByRole('button',{name:n,exact:true}).first();
  if(await z.isVisible())try{await act(z);}catch(e){if(await z.count())throw e;}
  await p.waitForTimeout(170);
 }
}catch(e){fatal=String(e);}
fs.writeFileSync('fixture-'+name+'-'+width+'.json',JSON.stringify({name,width,on,roll,tests:fixture,shots,errors,fatal},null,2));console.log(JSON.stringify({name,width,n:fixture.length,shots:shots.map(x=>[x.kind,String(x.text||x.ticker||"").slice(0,80)]),errors,fatal}));await p.context().close();
}));}finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

}else{
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const root=build,dest=output;
const server=http.createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/inject'){r.writeHead(200,{'Content-Type':'text/html'});return r.end('<title>QA</title>');}const f=path.join(root,u==='/'?'/index.html':u);fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream'});r.end(e?'missing':b);});}).listen(0,'127.0.0.1');
const legacy=process.argv[2]==='--legacy';const initial=legacy?{basic:process.argv[3]}:{};const only=legacy?'basic':process.argv[2];
const compact=r=>{const x=r.battle||{};return {d:r.day,title:r.quest?.title,type:r.quest?.type,boss:!!r.quest?.boss,enemy:r.quest?.enemy,outcome:r.outcome,gold:r.gold,rep:r.rep,members:r.members?.map(m=>[m.name,m.dm]),mr:x.mr,m0:x.m0,mor:x.mor,end:x.end,how:x.how,t:x.t,hash:x.hash,mlog:x.mlog,mkey:x.mkey,notes:r.notes};};
const state=()=>{const G=Game,s=G.state;return {day:s.day,g:s.gold,dm:Stats.MOR.ON,scout:s.scoutRule,override:typeof window.MOR_KNOBS,mode:G.battleMode(),days:s.stats,over:s.over,missions:s.missions.map(m=>[m.contract.title,m.returnDay,m.spec?.mr]),rank:G.rank().name};};
(async()=>{await new Promise(r=>server.once('listening',r));const url='http://127.0.0.1:'+server.address().port;const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{await Promise.all([['basic',390],['scout',1280]].filter(([w])=>!only||w===only).map(async ([w,width])=>{
 const touch=width===390,name=w+'-'+width,p=await(await b.newContext({viewport:{width,height:touch?844:900},isMobile:touch,hasTouch:touch})).newPage();p.setDefaultTimeout(5000);p.setDefaultNavigationTimeout(15000);
 const o={name,dispatch:[],states:[],live:[],reports:[],errors:[],issues:[],actual:[]};
 p.on('pageerror',e=>o.errors.push(String(e)));
 await p.addInitScript(seed=>{localStorage.setItem('pixel-guild-bgm','{"on":false}');let x=seed;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);},w==='basic'?11191:11192);
 const act=async l=>touch?l.tap():l.click(), M=p.locator('#modal .modal-body');
 const button=(n,r=p)=>r.getByRole('button',{name:n,exact:typeof n==='string'}).first(), tab=n=>act(p.locator('.tab[data-tab="'+n+'"]'));
 if(initial[w]){
  const f=JSON.parse(fs.readFileSync(initial[w],'utf8')), raw=f['pixel-guild-save-v4']||JSON.stringify(f);
  await p.goto(url+'/inject');await p.evaluate(raw=>{localStorage.setItem('pixel-guild-save-v4',raw);localStorage.setItem('pixel-guild-bgm','{"on":false}');},raw);
 }
 await p.goto(url+(w==='scout'?'/?scout=1':'/'));await p.waitForFunction(()=>typeof Game==='object'&&Game.state);
 await p.evaluate(()=>{
  const G=Game;
  window.QR=[];window.QTick=[];window.QIds=new WeakMap();window.QId=0;
  const orig=G.resolveMission;G.resolveMission=function(...a){const ret=orig.apply(this,a);for(const x of this.state.pendingReports)if(x.quest&&x.outcome&&!window.QR.includes(x))window.QR.push(x);return ret;};
  setInterval(()=>{const root=document.querySelector('.battle-ticker'),s=Battle.last();if(!root||!s)return;
    const text=root.innerText;const row=[s.spec?.seed??Game.state.reportSlot?.item?.battle?.spec?.seed??null,+s.t.toFixed(3),text,s.mor?.P?.slice(),Morale.caption(s),s.mor?.pool];
    const prev=QTick.at(-1);if(!prev||prev[0]!==row[0]||prev[2]!==row[2]||JSON.stringify(prev[3])!==JSON.stringify(row[3]))QTick.push(row);
  },35);
 });
 const watched=[],seenLive=new Set();
 const shot=async(name)=>{const f=path.resolve(dest,o.name+'-'+name+'.jpg');await p.screenshot({path:f,type:'jpeg',quality:67,timeout:3800}).catch(e=>o.issues.push(['shot',String(e)]));};
 const ack=async()=>{for(let i=0;i<24;i++){
  await p.waitForTimeout(95);if(!await M.isVisible())break;const text=await M.innerText(), ns=(await M.locator('button:visible').allTextContents()).map(x=>x.trim());
  if(/기호 설명/.test(text)&&SINGLE_BATTLE_SKIP.some(x=>ns.includes(x))){
   const liveId=await p.evaluate(()=>{const s=Battle.last();if(!s)return null;if(!QIds.has(s))QIds.set(s,++QId);return QIds.get(s);});
   if(liveId==null||seenLive.has(liveId)){await p.waitForTimeout(180);continue;}
   seenLive.add(liveId);
   const ev={text,completed:false,liveId};const cap=o.live.filter(v=>v.completed).length<(process.env.Q122_WATCH_CAP===undefined?15:Number(process.env.Q122_WATCH_CAP));
   if(o.live.length===0){await shot('live-initial');const legend=M.locator('.sym-legend > summary');if(await legend.count()){await act(legend);ev.legend=await M.locator('.sym-legend').innerText();await act(legend);}}
   if(cap){
     const sp=M.getByRole('button',{name:/^속도 ×/}).first();
     if(o.live.length!==0)for(let z=0;z<3&&await sp.isVisible()&&(await sp.innerText())!=='속도 ×4';z++)await act(sp);
     const start=await p.evaluate(()=>{const st=Battle.last();return {seed:st?.spec?.seed??Game.state.reportSlot?.item?.battle?.spec?.seed??null,heads:st?.groups.map(g=>[g.name,g.side,g.kind,g.units?.length,g.captain?.named,g.units.find(u=>u.aide)?.named]),pool:st?.mor?.pool};});
     ev.seed=start.seed;ev.start=start;let done;
     for(let j=0;j<190;j++){
       const st=await p.evaluate(()=>{const x=Battle.last();return x?{t:x.t,over:x.over,seed:x.spec?.seed??Game.state.reportSlot?.item?.battle?.spec?.seed??null,end:x.end,hash:x.over?Battle.record(x).hash:null,caption:Morale.caption(x),events:x.events.filter(e=>e.kind==='mor').slice(-8).map(e=>e.text),mor:x.mor?.P}:null;});
       if(!st)break;
       if(!watched.includes('successor')&&st.events.some(t=>/지휘를 잇는다.*3초/.test(t))&&await M.locator('.battle-ticker').count()){watched.push('successor');await shot('successor-'+o.live.length);}
       if(!watched.includes('fearless')&&start.pool?.[1]===0&&await M.locator('.battle-ticker').count()){watched.push('fearless');await shot('fearless-'+o.live.length);}
       if(st.over){done=st;break;}await p.waitForTimeout(180);
     }
     ev.completed=!!done;ev.finish=done||null;
     o.live.push(ev);if(ev.completed){await p.waitForTimeout(320);continue;}
   }else {o.live.push(ev);}
  }else if(/사기 흐름|\.report/.test(text)||await M.locator('.report').count()){
   const q=await p.evaluate(()=>Game.state.reportSlot?.item?.quest?.title||null);const tag=await p.evaluate(()=>{const r=Game.state.reportSlot?.item;return [r?.quest?.id,r?.battle?.spec?.seed,r?.battle?.end,r?.outcome,r?.battle?.how,r?.gold,r?.battle?.hash]});
   const k=['fail','disaster'].includes(tag[3])?'loss-'+tag[6]:text.includes('적 겁 없음')?'fearless-report':/패주/.test(text)?'rout-report':/지휘를 이은|후퇴/.test(text)?'withdraw-report':null;
   if(k&&!watched.includes(k)){watched.push(k);const v=M.getByText(/사기 흐름/).first();if(await v.count())await v.scrollIntoViewIfNeeded().catch(()=>{});await shot(k+'-'+o.reports.length);}
   o.reports.push({q,tag,text,heading:await M.locator('.report-banner').first().innerText().catch(()=>null),doc:await p.evaluate(()=>document.documentElement.scrollWidth)});
  }
  const n=['모두 건너뛰기',...SINGLE_BATTLE_SKIP,'확인','다음 ▶','다음','계속하기','닫기'].find(x=>ns.includes(x));
  if(!n){const z=ns.find(x=>/와 시작한다|과 시작한다/.test(x))||ns.find(x=>/맞이하기|받아들|수락|계속|다음|진행|좋다|도와|새 게임/.test(x))||ns.find(x=>x&&x!=='?'&&!/속도|그림 보기|취소|보지 않|메뉴/.test(x));if(z){await act(button(z,M));continue;}o.issues.push(['unopened',text.slice(0,180),ns]);break;}
  if(await button(n,M).isVisible()){try{await act(button(n,M));}catch(e){if(await button(n,M).count())throw e;}}
 }};
 const S=()=>p.evaluate(state);
 try{
  await ack();o.initial=await S();if((!legacy&&o.initial.day!==1)||o.initial.dm!==(process.env.Q122_OLD_SAVE?0:1)||o.initial.override!=='undefined'||(legacy&&(!o.initial.missions.length||o.initial.missions[0][2])))throw Error('unexpected initial state '+JSON.stringify(o.initial));
  await tab('companies');const row=p.locator('.mrow').first();if(await row.count()){
   await act(row);o.member=await M.innerText();const what=button('의욕 설명 보기',M);if(await what.count()){await act(what);o.moodTip=await p.locator('.tap-tip').innerText().catch(()=>null);if(await p.locator('.tap-tip').count())await act(what);}await act(button('닫기',M));}
  await act(button('메뉴'));o.help=(await M.innerText()).split('\n').filter(x=>/사기|의욕/.test(x));await act(button('닫기',M));
  for(let i=0;i<105;i++){
   const ss=await S();if(ss.over||ss.day>=Number(process.env.Q122_END_DAY||100))break;
   if(true){
    await tab('contracts');
    const possibilities=await p.evaluate(()=>{const G=Game,s=G.state,A=[];for(const c of s.contracts){
     const btn=document.querySelector('[data-fkey="dispatch-'+c.id+'"]');if(!btn||btn.disabled||c.final)continue;
     for(const co of G.ownCompanies()){if(co.missionId)continue;const us=[{companyId:co.id,memberIds:G.availableMembers(co).filter(m=>m.fatigue<80||m.hero===c.story?.hero&&m.hero).map(m=>m.id)}];if(!us[0].memberIds.length||G.storyHeroMissing(c,us))continue;
     try{const spec=G.muster(c,us),f=G.forecast(spec);A.push({cid:c.id,name:c.title,co:co.id,r:f.R,boss:!!c.boss,enemy:c.enemy,d:c.days,q:c.cat});}catch{}
     }}
     return A.sort((x,y)=>y.r-x.r).slice(0,32);
    });
    if(possibilities.length){
     let pick=possibilities[0];if(o.dispatch.length%6===4){const p0=possibilities.find(x=>x.boss||/해골|슬라임|보스/.test(x.enemy||''));if(p0)pick=p0;}
     if(ss.day>14&&o.dispatch.length%7===6){const p0=possibilities.find(x=>x.r<0.96&&x.r>0.55);if(p0)pick=p0;}
     const disp=p.locator('[data-fkey="dispatch-'+pick.cid+'"]');const card=disp.locator('xpath=ancestor::*[contains(@class,"quest-card")][1]');pick.card=await card.innerText();
     await act(disp);const group=M.locator('.pick[data-fkey="co-'+pick.co+'"]');
     if(await group.getAttribute('aria-checked')!=='true')await act(group.locator('.grow').first());
     const go=button('출격!',M);pick.prepare=await M.innerText();if(!o.dispatch.length)await shot('first-preparation');if(await go.isEnabled()){
      await act(go);const a=await S();if(a.missions.some(x=>x[0]===pick.name)){o.dispatch.push({...pick,day:ss.day,frozen:a.missions.find(x=>x[0]===pick.name)});if(process.env.Q122_OLD_SAVE)break;}
     }else await act(button('취소',M));
    }
   }
   await p.waitForTimeout(220);await act(p.locator('#next-day'));await ack();const a=await S();o.states.push(a);if(i%10===0){fs.writeFileSync(path.join(dest,name)+'-progress.json',JSON.stringify({o,a}));}if(i%10===0)console.log('progress',name,a.day,o.dispatch.length,o.live.filter(v=>v.completed).length);if(a.day<=ss.day){o.issues.push(['not advanced',a]);break;}
  }
  await tab('log');o.logs=(await p.locator('#panel').innerText()).split('\n').filter(x=>/의욕|사기/.test(x)).slice(0,25);
  const rs=await p.evaluate(()=>window.QR.map(r=>{const z=r.battle;if(!z?.spec)return {r};const s=Battle.begin(z.spec);while(!s.over)Battle.step(s);
    const o=s.groups.filter(g=>g.side===0&&!g.betray&&['own','ext'].includes(g.kind)), units=o.flatMap(g=>g.units.filter(u=>!u.summon&&!u.recruit)), left=units.filter(u=>u.alive&&u.hp>0);
    const down=o.map(g=>g.captain).filter(u=>u&&!u.alive&&u.downAt>=0),avg=left.length?left.reduce((a,u)=>a+u.hp/u.maxHp,0)/left.length:null;
    return {r,replay:{hash:Battle.record(s).hash,t:s.t,avg,live:left.length,down:down.map(u=>[u.named,u.downAt]),captains:o.map(g=>[g.name,g.captain?.named,g.units.find(u=>u.aide)?.named,g.heir?.named]),
       soon:down.some(u=>s.endT-u.downAt>=0&&s.endT-u.downAt<=3.001),unfair:avg>=.7&&down.some(u=>s.endT-u.downAt>=0&&s.endT-u.downAt<=3.001),
       end:s.end,pool:s.mor?.pool,men:units.length,events:s.events.filter(e=>e.kind==='mor').map(e=>[e.t,e.text,e.good]),log:Morale.fullLog(s),key:s.mor?.key,rally:s.mor?.rally}};
  }));o.actual=rs.map(({r,replay})=>({...compact(r),replay}));o.ticker=await p.evaluate(()=>window.QTick);o.last=await S();o.keep=await p.evaluate(()=>({...localStorage}));fs.writeFileSync(path.join(dest,name)+'-save.json',JSON.stringify(o.keep));delete o.keep;
 }catch(e){o.fatal=String(e);o.last=await S().catch(()=>null);}
 fs.writeFileSync(path.join(dest,name)+'.json',JSON.stringify(o,null,2));console.log(JSON.stringify({name,fatal:o.fatal,disp:o.dispatch.length,live:o.live.length,reps:o.reports.length,actual:o.actual.length,errors:o.errors,issues:o.issues,last:o.last}));await p.context().close();
}));}finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

}
