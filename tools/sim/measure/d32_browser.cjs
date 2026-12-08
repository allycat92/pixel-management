'use strict';
// node tools/sim/measure/d32_browser.cjs <trial-build-URL> <D300-save.json> <final-report-save.json> <out.json>
// Playwright and Chromium must be installed. Optional CHROME_BIN path and D32_SPARTICUZ module path.
const fs=require('node:fs');
const {chromium}=require('playwright');
const [url,dayFile,raidFile,out]=process.argv.slice(2);
if(!url||!dayFile||!raidFile||!out)throw Error('usage: trial URL D300.json final-report-save.json out.json');
const origin=new URL(url).origin,saveKey='pixel-guild-save-v4';
const arg=(s)=>fs.readFileSync(s,'utf8');
const getSave=(s)=>{const q=JSON.parse(arg(s));return q.save||q;};
const raid=getSave(raidFile), slot=raid.reportSlot;
if(!slot?.item?.final?.raid)throw Error('final fixture must contain a native raid');
slot.stage='battle';slot.part=slot.item.final.duels.length+1;
const pageDay=getSave(dayFile);
if(pageDay.day!==300||pageDay.over)throw Error('expected active D300 save');
const blank='<!doctype html><meta charset="utf-8"><title>D32 benchmark baseline</title>';
function observer(){
 const data=window.__d32={tasks:[],raf:[],start:null};
 if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
  new PerformanceObserver(list=>{for(const t of list.getEntries())data.tasks.push([t.startTime,t.duration]);}).observe({type:'longtask',buffered:true});
 }
 let prev;
 requestAnimationFrame(function tick(t){if(prev!==undefined)data.raf.push([t,t-prev]);prev=t;requestAnimationFrame(tick);});
}
async function reset(p){return p.evaluate(()=>{const d=window.__d32;d.start=performance.now();d.tasks.length=0;d.raf.length=0;return d.start;});}
async function read(p,end){
 await p.waitForTimeout(150);
 return p.evaluate(end=>{
  const d=window.__d32;
  end=end??performance.now();
  const a=d.tasks.filter(([t,ms])=>t<end&&t+ms>=d.start).map(x=>x[1]);
  const raf=d.raf.filter(([t,ms])=>t<=end&&t-ms>=d.start).map(x=>x[1]).sort((a,b)=>a-b);
  return {ms:end-d.start,longTasks:a.length,longMax:a.length?Math.max(...a):0,longSum:a.reduce((x,y)=>x+y,0),
   rafFrames:raf.length,rafP95:raf.length?raf[Math.floor(.95*(raf.length-1))]:null,rafMax:raf.at(-1)??null,rafGaps50:raf.filter(i=>i>=50).length};
 },end??null);
}
async function run(){
 let launch={headless:true};
 if(process.env.D32_SPARTICUZ){
  const sp=(await import(process.env.D32_SPARTICUZ)).default;launch={...launch,executablePath:await sp.executablePath(),args:sp.args};
 }else if(process.env.CHROME_BIN)launch.executablePath=process.env.CHROME_BIN;
 const browser=await chromium.launch(launch),result={browser:browser.version(),sourceFinalHash:slot.item.final.raid.hash};
 const ctx=()=>browser.newContext({viewport:{width:1280,height:900}});
 const open=async save=>{
  const c=await ctx();await c.addInitScript(observer);
  await c.addInitScript(({s,origin,saveKey})=>{if(location.origin!==origin)return;localStorage.setItem(saveKey,JSON.stringify(s));
   localStorage.setItem('pixel-guild-battle-view','sym');localStorage.setItem('pixel-guild-bgm','{"on":false,"vol":0.4}');},{s:save,origin,saveKey});
  const p=await c.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof Game!=='undefined'&&!!Game.state&&!!document.querySelector('#next-day'),null,{timeout:40000});
  return {c,p,errors};
 };
 const closeDialogs=async p=>{
  const modal=p.locator('#modal:not(.hidden)');
  for(let i=0;i<35&&await modal.count();i++){
   const s=modal.getByRole('button').filter({hasText:/^(모두 건너뛰기|결과 보기(?: ▶▶)?|확인|다음(?: ▶)?|계속(?: ▶)?|닫기|건너뛰기)$/}).first();
   if(!await s.count()){
    const a=[...await modal.getByRole('button').allTextContents()];
    throw Error('unhandled modal '+a.join('|'));
   }
   await s.click({timeout:5000});
  }
  if(await modal.count())throw Error('report backlog exceeds 35');
 };
 const basel=async ms=>{
  const c=await ctx();await c.addInitScript(observer);const p=await c.newPage();
  await p.goto('data:text/html,'+encodeURIComponent(blank));await p.waitForTimeout(350);
  await reset(p);await p.waitForTimeout(ms);const r=await read(p);await c.close();return r;
 };
 try{
  const ctl=await open(pageDay), p=ctl.p;
  result.dayRows=[];
  for(let i=0;i<10;i++){
   try{
    await closeDialogs(p);const before=await p.evaluate(()=>Game.state.day);
    await reset(p);
    await p.locator('#next-day').click({timeout:10000});
    await p.waitForFunction(before=>Game.state.day===before+1,before,{timeout:12000});
    const end=await p.evaluate(()=>performance.now());
    result.dayRows.push({from:before,to:before+1,...await read(p,end)});
   }catch(e){result.dayError=String(e);break;}
  }
  result.dayErrors=ctl.errors;
  result.browserSave=await p.evaluate(()=>{
   const set=Storage.prototype.setItem;
   let now=0, writes=0, v=0;
   Storage.prototype.setItem=function(k,x){const t=performance.now();try{return set.call(this,k,x);}finally{now+=performance.now()-t;writes++;v=x.length;}};
   try{const start=performance.now();const ok=Game.save();return {ok,ms:performance.now()-start,storageMs:now,writes,units16:v};}
   finally{Storage.prototype.setItem=set;}
  });
  await ctl.c.close();
  result.raid={};
  for(const speed of [1,4]){
   const {c,p,errors}=await open(raid);
   try{
    const b=p.getByRole('button',{name:/^속도 ×/}).first();
    await b.waitFor({timeout:30000});
    if(speed===4){await b.click();await b.click();}
    const speedShown=await b.innerText();
    if(speedShown!==`속도 ×${speed}`)throw Error('wrong speed '+speedShown);
    await reset(p);
    await p.waitForFunction(()=>Game.state.reportSlot?.stage==='report'&&document.querySelector('#modal .report-banner'),null,{timeout:240000});
    const end=await p.evaluate(()=>performance.now());
    result.raid[speed]={speed:speedShown,...await read(p,end),errors};
   }catch(e){result.raid[speed]={error:String(e),errors};}
   finally{await c.close();}
  }
  result.blank={};
  const daysMs=result.dayRows.reduce((a,x)=>a+x.ms,0);
  for(const [label,ms] of [['tenDayCalls',daysMs],['raid1',result.raid[1]?.ms],['raid4',result.raid[4]?.ms]]){
   if(ms>0)result.blank[label]=await basel(ms);
  }
 }finally{
  await browser.close();fs.writeFileSync(out,JSON.stringify(result,null,2));
 }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
