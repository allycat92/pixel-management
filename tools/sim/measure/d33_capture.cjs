'use strict';
// node tools/sim/measure/d33_capture.cjs <trial URL> <fixture> <out-prefix> raid|day|large|blank sym|art 1|4 [blank-ms]
const fs=require('node:fs'),path=require('node:path'),{performance}=require('node:perf_hooks');
const {chromium}=require('playwright');
const [url,file,prefix,kind,view='sym',speedArg='1',blankArg='17000']=process.argv.slice(2);
const speed=Number(speedArg),blankFor=Number(blankArg);
if(!url||!prefix||!['raid','day','large','blank'].includes(kind)||!['sym','art'].includes(view)||![1,4].includes(speed))throw Error('bad arguments');
const target=new URL(url),blank=new URL('/d33-blank.html',target);
const f=kind==='blank'?null:JSON.parse(fs.readFileSync(file,'utf8')),save=f?.save||f,slot=save?.reportSlot;
if(kind==='raid'){
 if(!slot?.item?.final?.raid)throw Error('fixture has no native raid');
 slot.stage='battle';slot.part=slot.item.final.duels.length+1;
}
if(kind==='large'&&!slot?.item?.battle)throw Error('no native battle report');
if(kind==='day'&&save?.day!==300)throw Error('day fixture is not D300');
const hash=kind==='raid'?slot.item.final.raid.hash:kind==='large'?slot.item.battle.hash:null;
const categories=['toplevel','devtools.timeline','disabled-by-default-devtools.timeline','blink.user_timing','v8','disabled-by-default-devtools.timeline.stack','cc','disabled-by-default-devtools.timeline.frame'];
const status=(...x)=>console.log(new Date().toISOString(),...x);
function init({speed,kind,onTick,canvasProbe}){
 const d=window.d33={tasks:[],raf:[],marks:{},ticker:[],view:null,speed:null,canvas:[],canvasCalls:{}};
 const mark=(label)=>{if(d.marks[label]!==undefined)return;const t=performance.mark('D33|'+label).startTime;d.marks[label]=t;};
 window.d33mark=mark;mark('origin');
 if(canvasProbe&&typeof CanvasRenderingContext2D!=='undefined'){
  const proto=CanvasRenderingContext2D.prototype;
  for(const k of ['getImageData','drawImage','putImageData']){
   const native=proto[k];
   proto[k]=function(...args){
    const t=performance.now();
    try{return Reflect.apply(native,this,args);}
    finally{
     const ms=performance.now()-t,q=d.canvasCalls[k]??=[0,0];q[0]++;q[1]+=ms;
     if(ms>=12)d.canvas.push({method:k,t,ms,w:this.canvas.width,h:this.canvas.height,
       stack:String(new Error().stack).split('\n').slice(2,8).map(x=>x.trim())});
    }
   };
  }
 }
 if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
  new PerformanceObserver(list=>{for(const x of list.getEntries())d.tasks.push({t:x.startTime,ms:x.duration,name:x.name,attribution:x.attribution.map(k=>k.containerType)});}).observe({type:'longtask',buffered:true});
 }
 let last,printed=-1;
 requestAnimationFrame(function frame(t){
  const el=document.querySelector('#modal .battle-stage');
  if(last!==undefined)d.raf.push([t,t-last,el?1:0]);
  last=t;
  if(el){
   mark('firstRAF');
   const b=typeof Battle!=='undefined'?Battle.last():null;
   if(b?.tick>0){mark('firstTick');if(onTick&&Math.floor(b.t)!==printed){printed=Math.floor(b.t);d.ticker.push([t,b.t,b.tick]);}}
  }
  requestAnimationFrame(frame);
 });
 document.addEventListener('DOMContentLoaded',()=>{
  mark('dom');
  const ob=new MutationObserver(()=>{
   const el=document.querySelector('#modal:not(.hidden) .battle-stage');
   if(el&&d.marks.canvas===undefined){
    mark('canvas');d.view=el.classList.contains('sym')?'sym':'art';
    const b=[...document.querySelectorAll('#modal .modal-actions button')].find(e=>e.textContent.startsWith('속도'));
    if(b&&speed===4&&b.textContent==='속도 ×1'){b.click();b.click();}
    d.speed=b?.textContent||null;
   }
   if(d.marks.canvas!==undefined&&document.querySelector('#modal:not(.hidden) .report-banner'))mark('report');
  });
  ob.observe(document.body,{subtree:true,childList:true});
 },{once:true});
}
async function saveTrace(c,stream,p){
 const fd=fs.openSync(p+'.tmp','w');
 try{for(;;){const r=await c.send('IO.read',{handle:stream,size:1024*1024});fs.writeSync(fd,r.base64Encoded?Buffer.from(r.data,'base64'):r.data);if(r.eof)break;}}
 finally{fs.closeSync(fd);await c.send('IO.close',{handle:stream});}
 fs.renameSync(p+'.tmp',p);
}
async function main(){
 fs.mkdirSync(path.dirname(prefix),{recursive:true});
 let launch={headless:true};
 if(process.env.D33_SPARTICUZ){const sp=(await import(process.env.D33_SPARTICUZ)).default;launch={...launch,executablePath:await sp.executablePath(),args:sp.args};}
 else if(process.env.CHROME_BIN)launch.executablePath=process.env.CHROME_BIN;
 const b=await chromium.launch(launch);
 const c=await b.newContext({viewport:{width:1280,height:900}}), page=await c.newPage(), errors=[];
 const host=[];let old=performance.now();const ping=setInterval(()=>{const t=performance.now();host.push([t-old]);old=t;},50);
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(init,{speed,kind,onTick:kind!=='blank',canvasProbe:process.env.D33_CANVAS_PROBE==='1'});
 await page.goto(blank.href,{waitUntil:'domcontentloaded'});
 if(save)await page.evaluate(({save,view})=>{
  localStorage.setItem('pixel-guild-save-v4',JSON.stringify(save));
  localStorage.setItem('pixel-guild-battle-view',view);
  localStorage.setItem('pixel-guild-bgm','{"on":false,"vol":0.4}');
 },{save,view});
 const tr=await b.newBrowserCDPSession(), cp=await c.newCDPSession(page);
 await cp.send('Profiler.enable');
 await cp.send('Profiler.setSamplingInterval',{interval:1000});
 await tr.send('Tracing.start',{categories:categories.join(','),transferMode:'ReturnAsStream'});
 await cp.send('Profiler.start');
 let complete=false,observed=null,samples=null,bad=null;
 try{
  if(kind==='blank'){
   await page.reload({waitUntil:'domcontentloaded'});
   await page.evaluate(()=>d33mark('probeStart'));
   await page.waitForTimeout(blankFor);
  }else{
   await page.goto(target.href,{waitUntil:'domcontentloaded',timeout:90000});
   if(kind==='day'){
    const modal=page.locator('#modal:not(.hidden)'), clicks=[];
    const dismiss=async()=>{
     for(let n=0;n<45&&await modal.count();n++){
      const btn=modal.getByRole('button').filter({hasText:/^(모두 건너뛰기|결과 보기(?: ▶▶)?|확인|다음(?: ▶)?|계속(?: ▶)?|닫기|건너뛰기)$/}).first();
      if(!await btn.count())throw Error('unexpected modal controls '+(await modal.getByRole('button').allTextContents()).join(' | '));
      await btn.click({timeout:10000});
     }
     if(await modal.count())throw Error('report backlog');
    };
    await page.waitForFunction(()=>typeof Game!=='undefined'&&Game.state&&document.querySelector('#next-day'),null,{timeout:60000});
    await dismiss();
    await page.evaluate(()=>d33mark('probeStart'));
    for(let i=0;i<10;i++){
     const from=await page.evaluate(()=>{d33mark('dayStart'+Game.state.day);return Game.state.day;});
     await page.locator('#next-day').click({timeout:12000});
     await page.waitForFunction(d=>Game.state.day===d+1,from,{timeout:20000});
     await page.evaluate((d)=>d33mark('dayEnd'+d),from+1);
     clicks.push(from+1);
     await dismiss();
    }
    status('days',clicks.join(','));
   }else{
    await page.waitForFunction(()=>window.d33?.marks.canvas!==undefined,null,{timeout:60000});
    await page.waitForFunction(()=>window.d33?.marks.report!==undefined,null,{timeout:240000});
    const found=await page.evaluate(()=>{
     const st=Battle.last();return st?.over?Battle.record(st).hash:null;
    });
    if(found!==hash)throw Error('record hash '+found+' != '+hash);
    const seen=await page.evaluate(()=>[window.d33.view,window.d33.speed]);
    if(seen[0]!==view||seen[1]!==`속도 ×${speed}`)throw Error('wrong view/speed '+seen.join(' '));
   }
  }
  await page.evaluate(()=>d33mark('probeEnd'));
  await page.waitForTimeout(250);
  complete=true;
 }catch(e){bad=String(e);status(bad);}
 finally{
  clearInterval(ping);
  try{observed=await page.evaluate(()=>window.d33);}catch(e){status(String(e));}
  try{samples=(await cp.send('Profiler.stop')).profile;fs.writeFileSync(prefix+'.cpu.json',JSON.stringify(samples));}catch(e){status(String(e));}
  try{
   const done=new Promise(resolve=>tr.once('Tracing.tracingComplete',resolve));await tr.send('Tracing.end');
   const state=await done;if(state.stream)await saveTrace(tr,state.stream,prefix+'.trace.json');
  }catch(e){status(String(e));}
  fs.writeFileSync(prefix+'.json',JSON.stringify({kind,view,speed,hash,complete,bad,version:b.version(),errors,observed,host:host.flat()},null,2));
  await b.close();
 }
 if(!complete)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
