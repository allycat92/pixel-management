'use strict';
// Compare physical coordinates with the same displayed map and viewport.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [base,input,out='out/map-probe']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const raw=JSON.parse(fs.readFileSync(input,'utf8'));
const storage={...raw,origins:raw.origins.map(x=>({...x,origin:new URL(base).origin}))};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
 for(const width of [390,1280]){
  const mobile=width===390,ctx=await b.newContext({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,storageState:storage});
  const p=await ctx.newPage();await p.addInitScript(()=>{
   window.q77MapEvent=[];
   for(const t of ['pointerdown','touchstart','touchend','click','mousemove'])document.addEventListener(t,e=>{
    if(!e.target.matches?.('canvas.world-map'))return;
    const r=e.target.getBoundingClientRect(),v=e.changedTouches?.[0]||e;
    if(e.clientX==null&&v.clientX==null)return;
    q77MapEvent.push({t,x:v.clientX,y:v.clientY,mapX:(v.clientX-r.left)/r.width*e.target.width,mapY:(v.clientY-r.top)/r.height*e.target.height,
      rect:[r.left,r.top,r.width,r.height],pointer:e.pointerType||null});
   },true);
  });
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel').children.length);
  const click=l=>mobile?l.tap():l.click();
  await click(p.locator('[data-tab=map]'));
  const can=p.locator('.world-map'),select=p.locator('#map-region');
  const close=async()=>{const all=p.getByRole('button',{name:'전체 지도',exact:true});await click(all);
   await can.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
   await wait(230);
  };
  const route=await p.evaluate(()=>Object.fromEntries(['royal','valen'].map(k=>[k,[...PROVINCES[k].pos,PROVINCES[k].name]])));
  for(const key of ['valen','royal']){
   let found=false;
   for(const offset of [[0,0],[2,2],[-2,2],[0,-4],[5,0],[-5,0]]){
    await close();
    const orig=await select.inputValue();
    const point=await can.evaluate((e,[pos,d])=>{const r=e.getBoundingClientRect();
      return [r.left+r.width*(pos[0]+d[0])/e.width,r.top+r.height*(pos[1]+d[1])/e.height];},[route[key],offset]);
    const [x,y]=point;
    assert(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.matches('canvas.world-map'),point));
    await p.evaluate(()=>q77MapEvent.length=0);
    let title=null;
    if(mobile)await p.touchscreen.tap(x,y);
    else{await p.mouse.move(x,y);await wait(600);title=await can.getAttribute('title');await p.mouse.click(x,y);}
    await wait(200);
    const after=await select.inputValue(),event=await p.evaluate(()=>q77MapEvent.slice(-9));
    const rec={width,key,name:route[key][2],offset,orig,after,title,canvasTitle:await can.getAttribute('title'),event};
    fs.appendFileSync(`${out}/map-probes.jsonl`,JSON.stringify(rec)+'\n');
    if(after===key&&orig!==key){found=true;break;}
    if(after!==orig&&after!==key)continue;
   }
   if(found){await p.screenshot({path:`${out}/selected-${key}-${width}.jpg`,type:'jpeg',quality:70});}
  }
  await select.selectOption('valen');
  assert.equal(await select.inputValue(),'valen');
  const selected=await p.locator('#panel').innerText();
  assert.match(selected,/발렌 공작령/);
  await p.screenshot({path:`${out}/select-fallback-${width}.jpg`,type:'jpeg',quality:70});
  fs.appendFileSync(`${out}/map-controls.jsonl`,JSON.stringify({width,selected:await select.inputValue(),panel:selected})+'\n');
  await ctx.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
