'use strict';
const fs=require('node:fs'),{chromium}=require('playwright');
const seed=+(process.env.Q84_SEED||74001);
function logger(out){
 fs.mkdirSync(out,{recursive:true});
 return (file,row)=>fs.appendFileSync(out+'/'+file+'.jsonl',JSON.stringify(row)+'\n');
}
async function start(base,out,w=390,storage){
 const log=logger(out),mobile=w<500;
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 if(storage?.origins) storage={...storage,origins:storage.origins.map(o=>({...o,origin:new URL(base).origin}))};
 else if(storage) storage={cookies:[],origins:[{origin:new URL(base).origin,localStorage:[{name:'pixel-guild-save-v4',value:JSON.stringify(storage.save||storage)}]}]};
 const ctx=await b.newContext({viewport:{width:w,height:w===360?780:mobile?844:900},isMobile:mobile,hasTouch:mobile,storageState:storage});
 await ctx.addInitScript(()=>{
   window.addEventListener('click',e=>{
     if(!Array.isArray(window.q84Events))return;
     const g=e.target.closest?.('button,summary,[role=button]');
     const row={type:'click-window',label:g?.innerText?.trim().slice(0,95),cls:g?.className,x:e.clientX,y:e.clientY,pointer:e.pointerType,prevented:false};
     window.q84Events.push(row);setTimeout(()=>{row.prevented=e.defaultPrevented;},0);
   },true);
 });
 await ctx.addInitScript(seed=>{let a=seed;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};},seed);
 const p=await ctx.newPage(), cdp=await ctx.newCDPSession(p);
 p.setDefaultTimeout(8000);
 p.on('pageerror',e=>log('errors',{message:e.message}));p.on('response',r=>{if(r.status()>=400)log('errors',{http:r.status(),path:new URL(r.url()).pathname});});
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.locator('#next-day').waitFor({state:'attached'});
 const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 const snap=()=>p.evaluate(()=>{
  const m=document.querySelector('#modal:not(.hidden)'),panel=document.querySelector('#panel'),mtext=m?.querySelector('.modal-body')?.innerText||'',t=document.querySelector('[role=tooltip]');
  const a=document.querySelector('.topbar'),v=s=>s?.textContent?.trim()||'';
  const date=a?.innerText.match(/(\d+)일차 \(/)?.[1];
  const rect=t?.getBoundingClientRect();
  return {day:+(date||1),tab:document.querySelector('[data-tab].active')?.dataset.tab||panel?.querySelector('h2')?.textContent||null,head:mtext.split('\n')[0]||null,modal:!!m, tip:t&&!t.hidden&&rect.width?{text:v(t),box:[rect.x,rect.y,rect.width,rect.height],clipped:rect.x<0||rect.y<0||rect.right>innerWidth+1||rect.bottom>innerHeight+1}:null,pressed:[...document.querySelectorAll('#modal:not(.hidden) [data-fkey^=co-][aria-checked=true]')].map(x=>x.dataset.fkey),wide:document.documentElement.scrollWidth-innerWidth,hud:a?.innerText?.split('\n').slice(0,10)||[],hscroll:scrollY};
 });
 const info=async(l,position)=>l.evaluate((e,p)=>{
  const r=e.getBoundingClientRect(),x=r.left+(p?p.x:r.width/2),y=r.top+(p?p.y:r.height/2),h=document.elementFromPoint(x,y);
  return {key:e.dataset.fkey||e.id||e.getAttribute('role'),name:(e.innerText||e.getAttribute('aria-label')||e.textContent||'').trim().replace(/\s+/g,' ').slice(0,185),title:e.title,w:Math.round(r.width),h:Math.round(r.height),x,y,checked:e.getAttribute('aria-checked')||e.getAttribute('aria-expanded')||e.getAttribute('aria-pressed'),hit:h?{tag:h.tagName,cls:h.className?.baseVal||h.className,title:h.title||h.closest('[title]')?.title||null,text:h.innerText?.trim().slice(0,100),inside:e.contains(h)}:null};
 },position||null);
 function check(expected,before,after,m){
  if(!expected)return true;
  if(typeof expected==='function')return expected(before,after,m);
  if(expected==='open')return after.modal&&!before.modal;
  if(expected==='close')return !after.modal;
  if(expected==='tip')return !!after.tip&&!after.tip.clipped;
  if(expected==='no-tip')return !after.tip;
  if(expected==='next-day')return after.day>before.day;
  if(expected==='toggle')return before.pressed.join(',')!==after.pressed.join(',')&&!after.tip;
  if(expected==='select')return after.pressed.length>0&&!after.tip;
  if(expected==='tab')return !!after.tab&&!after.modal;
  if(expected==='change')return before.head!==after.head||before.modal!==after.modal||before.pressed.join(',')!==after.pressed.join(',')||!!after.tip||before.tab!==after.tab;
  return true;
 }
 const touch=async(x,y,type='tap')=>{
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  if(type==='hold')await p.waitForTimeout(650);
  if(type==='swipe')for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-12*i}]});await p.waitForTimeout(14);}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 };
 const ready=async l=>await l.count()>0&&await l.first().isVisible()&&await l.first().isEnabled();
 async function act(l,expect,why,opts={}){
  l=l.first();const selector=String(l);
  const before=await snap();
  try{
   await l.scrollIntoViewIfNeeded();
   const meta=await info(l,opts.position);
   if(opts.kind==='hold'||opts.kind==='swipe'||opts.coordinate) {if(mobile)await touch(meta.x,meta.y,opts.kind);else await p.mouse.click(meta.x,meta.y);}
   else if(mobile)await l.tap({position:opts.position,timeout:8000});
   else await l.click({position:opts.position,timeout:8000});
   if(opts.delay)await p.waitForTimeout(opts.delay);
   const after=await snap(), pass=check(expect,before,after,meta);
   const row={day:before.day,input:opts.kind||(mobile?'tap':'mouse'),selector,why,expected:typeof expect==='function'?why:expect,actual:{...after,changed:before.head!==after.head||before.tab!==after.tab||before.modal!==after.modal,hit:meta.hit},target:meta,pass,before:{head:before.head,day:before.day,tab:before.tab,pressed:before.pressed,tip:before.tip}};
   log('actions',row);if(!pass)log('mismatch',row);if(after.wide>1||after.tip?.clipped)log('overflow',row);
   return {before,after,pass,meta};
  }catch(e){log('harness',{day:before.day,why,selector,error:String(e).slice(0,450)});throw e;}
 }
 const shot=async n=>p.screenshot({path:out+'/'+n+'.jpg',type:'jpeg',quality:72,timeout:9000});
 return {b,ctx,p,modal,body,snap,act,ready,shot,log,info,touch};
}
module.exports={start};
