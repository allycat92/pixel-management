#!/usr/bin/env node
'use strict';
// BASE is a served output of tools/playtest/build.sh. FIXTURES contains the named Q112/Q117 saves and reports.
// Usage: node Q121-perf-recheck.cjs PRE POST FIXTURES OUTPUT [390|1280|both] [basic|scout|both] [repeats=5]
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [pre,post,src,out,ww='both',aa='both',repeats='5']=process.argv.slice(2);
const pins={pre:'2d64b124c8cafef9d4f0d5167f3745f9e1a2c834',post:'18c8fc38e8fe62d8c195939d59fdcb2ae0c5be7e'},key='pixel-guild-save-v4',rates=[390,1280].filter(w=>ww==='both'||+ww===w);
const M='#modal .modal-body';
if(!pre||!post||!src||!out)throw Error('usage: PRE POST FIXTURES OUTPUT [width] [arm] [repeats]');
fs.mkdirSync(path.join(out,'profiles'),{recursive:true});
const pp=(t,v)=>fs.writeFileSync(path.join(out,t),JSON.stringify(v));
const sleep=t=>new Promise(r=>setTimeout(r,t));
const sourceName=(u)=>u.replace(/^https?:\/\/[^/]+\//,'').replace(/\?.*$/,'');
const round=x=>Math.round(x*100)/100;
function cpuSummary(P,tags){
 const nodes=new Map(P.nodes.map(x=>[x.id,x])),parents=new Map();for(const n of P.nodes)for(const c of n.children||[])parents.set(c,n.id);
 const view=n=>{const f=n?.callFrame||{};return {fn:f.functionName||'(anonymous)',src:sourceName(f.url||'')+((f.lineNumber??-1)>=0?':'+(f.lineNumber+1):'')};};
 const sums=new Map(), paths=new Map(), edit={idle:0,program:0,gc:0,runner:0,other:0};let used=0, sampled=0;
 const add=(m,k,n)=>m.set(k,(m.get(k)||0)+n), tm=new Map();
 let elapsed=0;
 for(let i=0;i<(P.samples||[]).length;i++){
   const id=P.samples[i],dt=Math.max(0,P.timeDeltas?.[i]||0)/1000;if(!dt)continue;elapsed+=dt;
   sampled++;
   const v=view(nodes.get(id)),name=v.fn;
   if(name==='(idle)'){edit.idle+=dt;continue;}
   if(name==='(program)'){edit.program+=dt;continue;}
   if(name==='(garbage collector)'){edit.gc+=dt;continue;}
   if(/^(__q118|__playwright|__pw|evaluate)/.test(name)||/utilityScript|^VM\d+/.test(v.src)){edit.runner+=dt;continue;}
   const raw=[];let n=id;while(n!=null){raw.push(view(nodes.get(n)));n=parents.get(n);}
   const rf=raw.reverse().filter(v=>/(^|\/)js\//.test(v.src));
   if(!rf.length){edit.other+=dt;continue;}
   used+=dt;
   const k=name+(v.src?' @ '+v.src:' [native] ← '+rf.at(-1).fn+' @ '+rf.at(-1).src);
   add(sums,k,dt);const lines=rf.map(k=>k.fn+' @ '+k.src);
   if(!/(^|\/)js\//.test(v.src))lines.push(k);
   const w=lines.length>7?[...lines.slice(0,2),'…',...lines.slice(-5)]:lines;
   add(paths,w.join(' → '),dt);
   const lead=rf[0].fn+' @ '+rf[0].src;add(tm,lead,dt);
 }
 return {used:round(used),sampled,elapsed:round(elapsed),classes:Object.fromEntries(Object.entries(edit).map(([k,v])=>[k,round(v)])),
  self:[...sums].sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,round(v)]),
  lanes:[...paths].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>[k,round(v)]),
  origins:[...tm].sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,round(v)])};
}
const files={
 basic:{d100:'basic-24-100.save',d160:'basic-24-160.save',d300:'basic-24-300.save',pay:'basic-24-294.save',three:'basic-three.save',report:'basic-24-100.report'},
 scout:{d100:'scout-2-100.save',d160:'scout-23-160.save',d300:'scout-2-300.save',pay:'scout-2-294.save',three:'scout-three.save',report:'scout-2-300.report'}
};
const read=(a,k)=>fs.readFileSync(path.join(src,files[a][k]),'utf8');
function delta(a,b,k,ms=false){return round(((b[k]??0)-(a[k]??0))*(ms?1000:1));}
async function measureArm(b,w,arm,side){
 const base=({pre,post})[side],pin=pins[side];
 const mobile=w===390, c=await b.newContext({viewport:{width:w,height:mobile?844:900},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
 const p=await c.newPage(),cdp=await c.newCDPSession(p);p.setDefaultTimeout(12000);
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:mobile?4:1});
 await cdp.send('Performance.enable',{timeDomain:'timeTicks'});await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:100});
 const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
 const d={pin,w,arm,rate:mobile?4:1,sampling:100,ua:null,results:{},errors:[],http:[],failed:[],fixtures:{}};
 const name=`${side}-${arm}-${w}`,file=`${name}.json`,filter=process.env.Q118_ONLY?.split(',')||null;
 const shot=(k)=>pp(file,d);const click=(l,a)=>mobile?l.tap(a):l.click(a);
 p.on('pageerror',e=>d.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400){const k=sourceName(r.url())+':'+r.status();if(!d.http.includes(k))d.http.push(k);}});
 await p.addInitScript(()=>{
   window.MOR_KNOBS={ON:0};
   try{localStorage.setItem('pixel-guild-bgm','{"on":false}');}catch{}
   window.__q118Long=[];try{new PerformanceObserver(l=>window.__q118Long.push(...l.getEntries().map(o=>[o.startTime,o.duration]))).observe({type:'longtask',buffered:false});}catch{}
   const watch=function __q118Event(e){
     const q=window.__q118;
     if(!q||q.t0!=null||e.type!==q.event||!e.target.closest(q.sel))return;
     q.t0=performance.now();
     requestAnimationFrame(()=>requestAnimationFrame(()=>{q.t1=performance.now();}));
   };
   document.addEventListener('click',watch,true);document.addEventListener('input',watch,true);
 });
 const current=()=>p.evaluate(()=>({day:Game.state.day,returns:Game.state.missions.filter(m=>m.returnDay===Game.state.day+1).map(m=>m.id),pay:(Game.state.day+1)%7===1,rank:Game.rank().name,pace:Game.state.paceRule||0,scout:Game.state.scoutRule||0,mor:Stats.MOR.ON,over:Game.state.over||null,mode:Game.state.resolve,log:Game.state.log.length,inventory:Game.state.inventory.length}));
 const reset=async(k,t,desc={})=>{
   const raw=read(arm,k);
   await p.evaluate(([key,raw,t])=>{
    const s=Game.state;s.pendingReports=[];s.reportSlot=null;Battle.stop();UI.closeModal();
    localStorage.setItem(key,raw);localStorage.setItem('pixel-guild-battle-view','sym');
    if(!Game.load())throw Error('fixture load failed');
    // Test harness RNG seed per same save and sample; never modify its calendar or missions.
    let x=118000+Game.state.day;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
    UI.setTab(t);window.scrollTo(0,0);
   },[key,raw,t]);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const z=await current();d.fixtures[k]=z;if(z.over||z.mode!=='battle'||z.mor!==0||z.scout!==+(arm==='scout'))throw Error('bad fixture '+JSON.stringify(z));
   for(const [k,v] of Object.entries(desc))if(k==='minReturns'?z.returns.length<v:k==='noReturns'?z.returns.length!==0:z[k]!==v)throw Error('fixture not matching '+JSON.stringify([desc,z]));
 };
 const locate=s=>p.locator(s).first();
 const act=async({sel,event='click',pos})=>{
  const target=locate(sel);await target.scrollIntoViewIfNeeded();await p.evaluate(({sel,event})=>{window.__q118={sel,event};}, {sel,event});
  if(pos)await click(target,{position:pos});
  else if(event==='input')await target.press('a');
  else await click(target);
  await p.waitForFunction(()=>window.__q118?.t1!=null,{}, {timeout:15000});
  return await p.evaluate(()=>({t0:window.__q118.t0,t1:window.__q118.t1,visibleTab:document.querySelector('.tab.active')?.dataset.tab,modal:!!document.querySelector('#modal .modal-actions')&&getComputedStyle(document.querySelector('#modal')).display!=='none',day:Game.state.day}));
 };
 const capture=async(k,i,fn)=>{
  await p.evaluate(()=>{window.__q118Long=[];window.__q118=null;});
  const before=await metrics(), dom0=await p.evaluate(()=>document.getElementsByTagName('*').length);
  await cdp.send('Profiler.start');let v,profile;
  try{v=await fn();}finally{profile=(await cdp.send('Profiler.stop')).profile;}
  const after=await metrics();
  await p.waitForTimeout(55);
  const extra=await p.evaluate(([a,b])=>({long:window.__q118Long.filter(([start,dt])=>dt>50&&start<b&&start+dt>a),dom:document.getElementsByTagName('*').length}),[v.t0,v.t1]);
  const cpu=cpuSummary(profile), ppfile=`profiles/${name}-${k}-${i+1}.cpuprofile`;pp(ppfile,profile);
  const q={i,ms:round(v.t1-v.t0),long:extra.long.length,longMs:round(extra.long.reduce((n,x)=>n+x[1],0)),
    layout:delta(before,after,'LayoutDuration',true),style:delta(before,after,'RecalcStyleDuration',true),script:delta(before,after,'ScriptDuration',true),
    layoutCount:delta(before,after,'LayoutCount'),styleCount:delta(before,after,'RecalcStyleCount'),dom0,dom:extra.dom,domMetric:after.Nodes,cpu,window:v,raw:ppfile,bytes:fs.statSync(path.join(out,ppfile)).size};
  (d.results[k]||=[]).push(q);shot(k);
 };
 async function one(k,i){
   if(k==='next3'){await reset('three','companies',{pay:false,minReturns:3});return capture(k,i,async()=>{const v=await act({sel:'#next-day'});if(v.day!==d.fixtures.three.day+1)throw Error('next3 did not advance');return v;});}
   if(k==='next0'){await reset('d300','companies',{noReturns:true,pay:false});return capture(k,i,async()=>{const v=await act({sel:'#next-day'});if(v.day!==301)throw Error('next0 did not advance');return v;});}
   if(k==='payday'){await reset('pay','companies',{pay:true,noReturns:true});return capture(k,i,async()=>{const v=await act({sel:'#next-day'});if(v.day!==295)throw Error('payday did not advance');return v;});}
   if(k==='map'){
     await p.evaluate(()=>{WorldMap.zoomOut();WorldMap.selected='royal';});await reset('d160','map');
     const {pos,k0}=await p.evaluate(()=>{const c=document.querySelector('.world-map'),p=PROVINCES.hornhill.pos;
       return {k0:WorldMap.selected,pos:{x:Math.round(p[0]*c.clientWidth/c.width),y:Math.round(p[1]*c.clientHeight/c.height)}};});
     return capture(k,i,async()=>{const v=await act({sel:'.world-map',pos}),actual=await p.evaluate(()=>({name:WorldMap.selected,zoom:WorldMap.zoomed,value:document.querySelector('#map-region').value}));
       if(actual.name===k0||!actual.zoom||actual.value!==actual.name)throw Error('map click missed '+JSON.stringify([pos,k0,actual]));return {...v,actual};});
   }
   if(k==='shop'||k==='log'||k==='companies'){
     await reset(k==='companies'?'d160':'d300','contracts');
     return capture(k,i,()=>act({sel:`.tab[data-tab="${k}"]`}));
   }
   if(k==='search'){
     await reset('d300','log');const inp=locate('#log-search');await inp.fill('');await inp.focus();
     return capture(k,i,async()=>{const v=await act({sel:'#log-search',event:'input'});return {...v,matches:await p.locator('.log-count').innerText()};});
   }
   if(k==='merc'){
     await reset('d160','companies');const cl=locate('button[data-fkey^="merc-"],[role="button"][data-fkey^="merc-"]');
     if(!await cl.count())throw Error('no company detail control');const val=await cl.getAttribute('data-fkey');
     return capture(k,i,async()=>{const v=await act({sel:`[data-fkey="${val}"]`});if(!v.modal)throw Error('detail did not open');return v;});
   }
   if(k==='battle'){
     await reset(arm==='basic'?'d100':'d300','companies');
     const saved=JSON.parse(read(arm,'report'));
     const info=await p.evaluate(r=>{const s=Game.state;s.settings.battle=true;s.reportSlot=null;s.pendingReports=[r];UI.render();
       return {title:r.quest.title,t:r.battle.t,hash:r.battle.hash,ver:r.battle.ver,units:r.battle.spec.groups.reduce((n,g)=>n+g.units.length,0)};},saved);
     if(await locate('.ret-watch').isVisible())await click(locate('.ret-watch'));
     await locate('.battle-stage.sym canvas.sym').waitFor({state:'visible',timeout:9000});
     const speed=await p.locator('#modal button').filter({hasText:'속도 ×1'}).first().isVisible();if(!speed)throw Error('battle speed is not x1');
     return capture(k,i,async()=>{
       const v=await p.evaluate(()=>new Promise(resolve=>{
         const frames=[];let t0=performance.now(),prev=t0,lost=0;
         function __q118Frames(t){const live=!!document.querySelector('.battle-stage.sym canvas.sym');if(!live)lost++;
          frames.push(t-prev);prev=t;if(t-t0>=10000)resolve({t0,t1:t,frames,lost});else requestAnimationFrame(__q118Frames);}
         requestAnimationFrame(__q118Frames);
       }));if(v.lost)throw Error('battle ended early '+JSON.stringify([info,v.lost]));return {...v,info};
     });
   }
   throw Error('unknown '+k);
 }
 try{
   await p.goto(base+'/index.html'+(arm==='scout'?'?scout=1':''),{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state&&document.querySelector('#day')?.innerText,{}, {timeout:20000});
   const fresh=await current();
   if(fresh.scout!==+(arm==='scout')||fresh.pace!==8||!await p.getByRole('button',{name:'시험',exact:true}).count())throw Error('not playtest build');
   d.ua=await p.evaluate(()=>navigator.userAgent);d.fresh=fresh;
   await p.evaluate(()=>document.fonts.ready.then(()=>true));
   // Warm once outside sampling so image decoding/map preprocessing is not confused with repeat-click cost.
   await reset('d160','map');await p.waitForTimeout(420);await reset('d300','shop');await p.waitForTimeout(160);
   return {p,d,shot,name,async measure(k,i){
     await p.bringToFront();
     try {await one(k,i);console.log(name,k,i+1,d.results[k].at(-1).ms);}
     catch(e){d.failed.push({k,i,error:String(e?.stack||e)});shot(k);console.log(name,k,i+1,'FAIL',String(e).slice(0,310));}
     finally{if(k==='battle')await p.evaluate(()=>Battle.stop()).catch(()=>{});}
   },async close(){shot('final');await c.close();}};
 }catch(e){shot('failed');await c.close();throw e;}
}
(async()=>{const opts={headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']};if(process.env.CHROMIUM_EXECUTABLE)opts.executablePath=process.env.CHROMIUM_EXECUTABLE;
 const b=await chromium.launch(opts);
 try{
 const order=['next3','next0','payday','map','shop','log','search','companies','merc','battle'].filter(k=>!process.env.Q118_ONLY||process.env.Q118_ONLY.split(',').includes(k));
 for(const w of rates)for(const a of ['basic','scout'].filter(x=>aa==='both'||aa===x)){
  const before=await measureArm(b,w,a,'pre'),after=await measureArm(b,w,a,'post');
  try{for(const k of order)for(let i=0;i<+repeats;i++){
   const run=i%2?[after,before]:[before,after];
   for(const d of run)await d.measure(k,i);
  }}finally{await before.close();await after.close();}
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
