#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process'),crypto=require('node:crypto');
const ARG=process.argv.slice(2), key='pixel-guild-save-v4';
const PIN={on:'f0a1a0a89175f49d83132d88756719168cc9d033',off:'f0a1a0a89175f49d83132d88756719168cc9d033',old:'18c8fc38e8fe62d8c195939d59fdcb2ae0c5be7e'};
const targets=['basic','scout'], modes=['on','off','old'],sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function snapPS(){return cp.execFileSync('ps',['-eo','pid,ppid,comm'],{encoding:'utf8'}).trim().split('\n').filter(l=>/PID|chrome|chromium|node|MainThread|python|bash|sh\b/.test(l));}
const round=n=>Math.round(n*100)/100;
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
function cpuProfile(p){
 const n=new Map(p.nodes.map(x=>[x.id,x])), pa=new Map();for(const x of p.nodes)for(const k of x.children||[])pa.set(k,x.id);
 const named=new Map(),kind={run:0,step:0,morale:0,resolution:0,record:0,render:0,emblem:0,save:0,gc:0},inc={run:0,step:0,morale:0,resolveMission:0},used=0;
 const totals={used:0,elapsed:0};const fn=x=>x?.callFrame?.functionName||'(anonymous)';
 const src=x=>x?.callFrame?.url||'';
 const isBattle=x=>/\/js\/battle\.js(?:\?|$)/.test(src(x));
 const isMor=x=>/\/js\/morale\.js(?:\?|$)/.test(src(x));
 for(let i=0;i<(p.samples||[]).length;i++){
  const id=p.samples[i],dt=Math.max(0,p.timeDeltas?.[i]||0)/1000;if(!dt)continue;totals.elapsed+=dt;
  const z=n.get(id),f=fn(z),x=src(z),a=[];let t=id;while(t!=null){a.push(n.get(t));t=pa.get(t);}
  if(a.some(v=>isBattle(v)&&fn(v)==='run'))inc.run+=dt;
  if(a.some(v=>isBattle(v)&&fn(v)==='step'))inc.step+=dt;
  if(a.some(isMor))inc.morale+=dt;
  if(a.some(v=>fn(v)==='resolveMission'&&/\/js\/contract\.js/.test(src(v))))inc.resolveMission+=dt;
  if(isBattle(z)&&f==='run')kind.run+=dt;
  if(isBattle(z)&&f==='step')kind.step+=dt;
  if(isBattle(z)&&f==='record')kind.record+=dt;
  if(isMor(z))kind.morale+=dt;
  if(f==='(garbage collector)')kind.gc+=dt;
  if(f==='resolveMission'&&x.includes('/js/contract.js'))kind.resolution+=dt;
  if(f==='render'&&x.includes('/js/'))kind.render+=dt;
  if(f==='save'&&x.includes('/js/'))kind.save+=dt;
  const app=a.find(r=>/\/js\//.test(src(r)));
  if(!app||/utilityScript|^(?!$)VM[0-9]/.test(x)||/^__q124/.test(f))continue;
  totals.used+=dt;
  const address=y=>src(y).split('/js/').at(-1).split('?')[0]+':'+((y?.callFrame?.lineNumber??-1)+1);
  const order=/\/js\//.test(x)?f+' @ '+address(z):f+' [native] ← '+fn(app)+' @ '+address(app);
  named.set(order,(named.get(order)||0)+dt);
  if(/emblemCanvas|BattleSym/.test(order))kind.emblem+=dt;
 }
 return {used:round(totals.used),elapsed:round(totals.elapsed),self:Object.fromEntries(Object.entries(kind).map(([k,v])=>[k,round(v)])),inclusive:Object.fromEntries(Object.entries(inc).map(([k,v])=>[k,round(v)])),top:[...named].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>[k,round(v)])};
}
async function browser(){
 const {chromium}=require('playwright');
 const [_,cur,prev,fixtures,out,num='10',W='both',A='both']=ARG;if(!out)throw Error('browser CURRENT_URL OLD_URL FIXTURE_DIR OUT [N]');
 fs.mkdirSync(path.join(out,'profiles'),{recursive:true});
 fs.writeFileSync(path.join(out,'processes-before.json'),JSON.stringify(snapPS()));
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio','--disable-gpu']});
 const save=(name,d)=>fs.writeFileSync(path.join(out,name),JSON.stringify(d));
 try{for(const width of [390,1280].filter(k=>W==='both'||+W===k))for(const arm of targets.filter(k=>A==='both'||A===k)){
  const raw=fs.readFileSync(path.join(fixtures,arm+'-three.save'),'utf8'), input=JSON.parse(raw), targetDay=input.day+1;
  const mobile=width===390,ctx=await b.newContext({viewport:{width,height:mobile?844:900},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1}),p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);
  p.setDefaultTimeout(12000);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:mobile?4:1});await cdp.send('Performance.enable',{timeDomain:'timeTicks'});await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:100});
  const result={width,arm,day:input.day,fixtureHash:sha(raw),fixed:input.missions.filter(m=>m.returnDay===targetDay).map(m=>[m.id,m.contract.title,m.spec.seed,m.spec.mr??null]),samples:[],errors:[],http:[],fail:[], N:+num,rate:mobile?4:1};
  p.on('pageerror',e=>result.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)result.http.push([r.status(),r.url()]);});
  await p.addInitScript(()=>{
   if(new URLSearchParams(location.search).get('q124')==='off')window.MOR_KNOBS={ON:0};
   try{localStorage.setItem('pixel-guild-bgm','{"on":false}');}catch{}
   window.__q124Long=[];try{new PerformanceObserver(l=>__q124Long.push(...l.getEntries().map(x=>[x.startTime,x.duration]))).observe({type:'longtask',buffered:false});}catch{}
   document.addEventListener('click',function __q124Frame(e){
    const q=window.__q124;if(!q||q.t0!=null||!e.target.closest('#next-day'))return;
    q.t0=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>{q.t1=performance.now();}));
   },true);
  });
  const install=()=>p.evaluate(()=>{
   const G=Game,q=window;
   function __q124Hook(obj,prop,label){
    const orig=obj?.[prop];if(typeof orig!=='function')return;
    obj[prop]=function __q124Wrapped(...a){
     const m=q.__q124;if(!m?.armed)return orig.apply(this,a);
     const t=performance.now(),parent=m.stack.at(-1)??null,id=++m.seq;m.stack.push(id);
     let v;
     try{v=orig.apply(this,a);return v;}
     finally{
      const end=performance.now();m.stack.pop();
      m.spans.push({id,parent,label,t,end,d:end-t});
      if(label==='Battle.run'&&a[0]&&v){m.runs.push({seed:a[0].seed,mr:a[0].mr??0,hash:v.hash,end:v.end,t:v.t,when:t,inside:m.stack.some(k=>m.missionIds.has(k)),ref:a[0]});}
      if(label==='resolveMission')m.missionIds.add(id);
     }
    };
   }
   __q124Hook(G,'nextDay','nextDay');__q124Hook(G,'dayRun','dayRun');__q124Hook(G,'resolveMission','resolveMission');__q124Hook(G,'battleResolve','battleResolve');
   __q124Hook(G,'save','save');__q124Hook(G,'emit','emit');__q124Hook(UI,'render','render');__q124Hook(Battle,'run','Battle.run');
  });
  const values=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(z=>[z.name,z.value]));
  const reset=async(mode)=>{
    const info=await p.evaluate(([k,source])=>{
      window.__q124=null;
      const s=Game.state;s.pendingReports=[];s.reportSlot=null;Battle.stop();UI.closeModal();
      localStorage.setItem(k,source);localStorage.setItem('pixel-guild-battle-view','sym');
      if(!Game.load())throw Error('fixture load failed');
      let x=118000+Game.state.day;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
      UI.setTab('companies');window.scrollTo(0,0);
      return {day:Game.state.day,mor:Stats.MOR.ON,n:Game.state.missions.filter(m=>m.returnDay===Game.state.day+1).length,scout:Game.state.scoutRule||0,over:Game.state.over,mode:Game.state.resolve};
    },[key,raw]);
    if(info.mor!==+(mode==='on')||info.n!==3||info.day!==input.day||info.scout!==+(arm==='scout')||info.over||info.mode!=='battle')throw Error('input drift '+JSON.stringify(info));
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  };
  let last=null;
  for(let i=0;i<+num;i++){
   const order=[0,1,2].map(j=>modes[(i+j)%3]);if(i%2===1)order.reverse();
   for(const mode of order){
    try{
     if(mode!==last){
      const url=(mode==='old'?prev:cur)+'/index.html?'+(arm==='scout'?'scout=1&':'')+'q124='+mode;
      await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
      await p.evaluate(()=>document.fonts.ready.then(()=>true));await p.waitForTimeout(150);await install();last=mode;
     }
     await reset(mode);
     if(await p.locator('#modal').isVisible()){await p.waitForTimeout(160);await reset(mode);}
     if(await p.locator('#modal').isVisible())throw Error('pre-measure modal '+(await p.locator('#modal .modal-body').innerText()).slice(0,140));
     const before=await values();
     await p.evaluate(()=>{window.__q124Long=[];window.__q124={armed:true,t0:null,t1:null,seq:0,stack:[],spans:[],runs:[],missionIds:new Set()};});
     await cdp.send('Profiler.start');let P;
     try{
      const x=p.locator('#next-day');if(mobile)await x.tap();else await x.click();
      await p.waitForFunction(()=>__q124?.t1!=null,{},{timeout:15000});
     }finally{P=(await cdp.send('Profiler.stop')).profile;}
     const after=await values();await p.waitForTimeout(65);
     const e=await p.evaluate(()=>{
      const x=__q124;x.armed=false;
      const ids=new Map(x.spans.map(s=>[s.id,s]));
      const within=(child,which)=>{let id=child.parent;while(id!=null){const z=ids.get(id);if(z?.label===which)return true;id=z?.parent??null;}return false;};
      const bucket={judgment:0,settlementExclusive:0,saveIn:0,renderIn:0,runIn:0,resolve:0,saveOut:0,renderOut:0,nextDay:0,dayRun:0,runOut:0,resolveN:0};
      for(const s of x.spans){
       if(s.label==='resolveMission'){bucket.resolveN++;bucket.resolve+=s.d;}
       if(s.label==='battleResolve'&&within(s,'resolveMission'))bucket.judgment+=s.d;
       if(s.label==='Battle.run')bucket[within(s,'resolveMission')?'runIn':'runOut']+=s.d;
       if(s.label==='save'&&!within(s,'battleResolve')&&!within(s,'emit')&&!within(s,'render'))bucket[within(s,'resolveMission')?'saveIn':'saveOut']+=s.d;
       if((s.label==='emit'||s.label==='render')&&!within(s,'battleResolve')&&!within(s,'emit')&&!within(s,'render'))bucket[within(s,'resolveMission')?'renderIn':'renderOut']+=s.d;
       if(s.label==='nextDay'||s.label==='dayRun')bucket[s.label]+=s.d;
      }
      bucket.settlementExclusive=Math.max(0,bucket.resolve-bucket.judgment-bucket.saveIn-bucket.renderIn);
      const rr=x.runs.map(({ref,...r})=>r), specs=x.runs.slice(0,bucket.resolveN).map(z=>z.ref);
      const L=__q124Long.filter(z=>z[0]<x.t1&&z[0]+z[1]>x.t0);
      return {day:Game.state.day,ms:x.t1-x.t0,L,bucket,t0:x.t0,t1:x.t1,rr,specs,spans:x.spans};
     });
     if(e.day!==targetDay||e.bucket.resolveN!==3||e.rr.length<3||e.rr.slice(0,3).some((r,j)=>r.seed!==result.fixed[j][2]||r.mr!==+(mode==='on')))throw Error('day/run drift '+JSON.stringify({day:e.day,bucket:e.bucket,r:e.rr,fixed:result.fixed}));
     const {specs,...info}=e;
     if(width===1280&&mode!=='old'&&!fs.existsSync(path.join(out,arm+'-'+mode+'-spec.json')))save(arm+'-'+mode+'-spec.json',{pin:PIN[mode],arm,mode,specs,expected:e.rr.slice(0,3).map(z=>z.hash)});
     const name=arm+'-'+width+'-'+mode+'-'+(i+1);save('profiles/'+name+'.cpuprofile',P);
     const m=(k)=>round(((after[k]??0)-(before[k]??0))*1000);
     const row={i,mode,pin:PIN[mode],...info,profile:cpuProfile(P),layout:m('LayoutDuration'),style:m('RecalcStyleDuration'),script:m('ScriptDuration'),task:m('TaskDuration')};
     result.samples.push(row);console.log(name,round(row.ms),round(row.bucket.resolve),row.profile.self);
    }catch(e){result.fail.push({i,mode,msg:String(e?.stack||e)});console.log(arm,width,mode,'FAIL',String(e).slice(0,260));last=null;}
    save(arm+'-'+width+'.json',result);
   }
  }
  await ctx.close();
 }}finally{await b.close();save('processes-after-browser.json',snapPS());}
}
async function nodeOnly(){
 const [_,root,out,no='1000']=ARG,N=+no;
 const {performance}=require('node:perf_hooks'),{makeScript}=require(path.join(path.resolve(root),'tools/sim/bot.js'));
 const M=Object.create(Math),c={localStorage:{setItem(){},getItem(){return null;},removeItem(){}},console,Math:M};vm.createContext(c);
 makeScript(['battle.js']).runInContext(c);
 const procs=snapPS();if(procs.some(x=>/chrom(e|ium)/.test(x)))throw Error('Chrome present before node stage');
 fs.writeFileSync(path.join(out,'processes-before-node.json'),JSON.stringify(procs));
 const rows=[];
 for(const arm of targets){
  const read=m=>JSON.parse(fs.readFileSync(path.join(out,arm+'-'+m+'-spec.json'),'utf8'));
  const A=read('on'),B=read('off');
  c.data=JSON.stringify({on:A.specs,off:B.specs,e:{on:A.expected,off:B.expected}});
  c.N=N;c.perf=performance;c.out=[];
  const p=new vm.Script(`(()=>{
   const q=JSON.parse(data);
   for(let i=0;i<3;i++){
    const vals={on:[],off:[]}, stamps={on:[],off:[]}, expected={on:q.e.on[i],off:q.e.off[i]};
    const before=JSON.stringify([q.on[i],q.off[i]]);
    for(const m of ['on','off']){
     Stats.MOR.ON=+(m==='on');for(let j=0;j<15;j++){const r=Battle.run(q[m][i]);if(r.hash!==expected[m])throw Error('warm hash '+i+' '+m+' '+r.hash+' '+expected[m]);}
    }
    for(let j=0;j<N;j++){
     const seq=j%2?['off','on']:['on','off'];
     for(const m of seq){
      Stats.MOR.ON=+(m==='on');const a=perf.now();const r=Battle.run(q[m][i]);const b=perf.now();
      if(r.hash!==expected[m])throw Error('hash changed '+i+' '+m+' '+j);
      vals[m].push(b-a);stamps[m].push(r.t);
     }
    }
    if(before!==JSON.stringify([q.on[i],q.off[i]]))throw Error('input mutated');
    out.push({i,seed:q.on[i].seed,vals,expected,t:{on:stamps.on[0],off:stamps.off[0]}});
   }
  })()`);
  p.runInContext(c);rows.push({arm,r:c.out});console.log('node 1000',arm,c.out.map(x=>[x.seed,round(mean(x.vals.off)),round(mean(x.vals.on))]));
  fs.writeFileSync(path.join(out,'node-partial.json'),JSON.stringify(rows));
 }
 fs.writeFileSync(path.join(out,'node.json'),JSON.stringify({N,rows}));
}
(ARG[0]==='browser'?browser():nodeOnly()).catch(e=>{console.error(e?.stack||e);process.exitCode=1;});
