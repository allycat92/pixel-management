'use strict';
/* Q74 complementary visual smoke. Launch the official playtest build and pass its root URL. */
const assert=require('node:assert/strict'), fs=require('node:fs');
const {chromium}=require('playwright');
const URL_ROOT=process.argv[2]||'http://127.0.0.1:8740/';
const OUT=process.argv[3]||'out/visual';
fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const bl={headless:true,args:['--disable-gpu']};
 if(process.env.Q74_SPARTICUZ){
  const sp=(await import(process.env.Q74_SPARTICUZ)).default;
  bl.executablePath=await sp.executablePath();
  bl.args=[...sp.args.filter(a=>!/^--(use-(?:gl|angle)|in-process-gpu|enable-unsafe-swiftshader|ignore-gpu-blocklist)/.test(a)), '--disable-gpu'];
 }else if(process.env.CHROME_BIN)bl.executablePath=process.env.CHROME_BIN;
 const b=await chromium.launch(bl);
 try {
  for(const width of [390,1280]){
   const p=await b.newPage({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390});
   p.setDefaultTimeout(8000);const errs=[];
   p.on('pageerror',e=>errs.push(String(e)));
   await p.addInitScript(()=>{let a=74001;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};});
   await p.goto(URL_ROOT+(width===1280?'?scout=1':''));
   const modal=p.locator('#modal:not(.hidden)');
   const shot=async key=>p.screenshot({path:`${OUT}/${width}-${key}.jpg`,type:'jpeg',quality:75,timeout:8000});
   await modal.getByRole('button',{name:/바렌과 시작한다/}).click();
   await p.locator('#scene').waitFor({state:'visible'});
   await p.waitForTimeout(500);
   await shot('guild-hall');
   await p.locator('[data-tab=contracts]').click();
   await p.locator('[data-fkey="dispatch-12"]').click();
   const radio=modal.locator('[data-fkey^=co-]:not([aria-disabled=true])').first();
   if(await radio.getAttribute('aria-checked')!=='true')await radio.click();
   await modal.getByRole('button',{name:'출격!',exact:true}).click();
   console.log(width,'dispatched');
   await p.locator('#next-day').click();
   await modal.getByRole('button',{name:/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/}).click();
   console.log(width,'report');
   const one=modal.locator('.report-member canvas.portrait').first();
   await one.waitFor({state:'visible'});
   await one.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
   const read=await p.evaluate(()=>[...document.querySelectorAll('#scene,#modal canvas.portrait')].map(c=>{
    // Readback here is deliberate for visual smoke only, outside Q74 timed runs.
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let a=0,hash=2166136261,count=0;
    for(let i=0;i<d.length;i+=4){a+=d[i+3]>0;count++;for(let j=0;j<4;j++)hash=Math.imul(hash^d[i+j],16777619);}
    return {id:c.id,cls:c.className,w:c.width,h:c.height,opaque:a,pixels:count,hash:hash>>>0};
   }));
   assert.ok(read[0].id==='scene'&&read[0].opaque>0&&read.length>1&&read.slice(1).every(a=>a.opaque>0));
   // Capture after scroll: some Chromium variants do not submit a new composited frame on static report open.
   await p.mouse.move(width-5, Math.floor(width/5));
   await shot('result-portraits');
   console.log(JSON.stringify({width,read,errs}));
   assert.deepEqual(errs,[]);
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
