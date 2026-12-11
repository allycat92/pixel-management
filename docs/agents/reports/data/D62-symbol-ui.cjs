'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [url,out,input]=process.argv.slice(2);if(!url||!out||!input)throw Error('URL OUT OFFICIAL-basic-1.json');
const sample=JSON.parse(fs.readFileSync(input)).ui;assert.ok(sample?.battle?.spec);fs.mkdirSync(out,{recursive:true});
const want=JSON.parse(fs.readFileSync(input)).rows.find(r=>r.cast&&r.stageSeed===sample.battle.spec.seed).key;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const data=[];
 try{
  for(const width of [390,1280]){
   const ctx=await b.newContext({viewport:{width,height:940}}),p=await ctx.newPage();
   const errors=[];p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.d62Labels=[];const orig=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(t,x,y,maxWidth){
     if(this.canvas.matches('canvas.battle-canvas.sym')&&String(t).includes('궁극기'))window.d62Labels.push({t:String(t),x,y,w:this.measureText(t).width,align:this.textAlign});
     return arguments.length===4?orig.call(this,t,x,y,maxWidth):orig.call(this,t,x,y);
    };
   });
   await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state&&typeof BattleSym!=='undefined');
   const before=await p.evaluate((r)=>{
    Game.chooseStarter('blademaster'); Game.state.reportSlot=null;Game.state.pendingReports=[];UI.closeModal();
    BattleSym.save(true);const proof=Battle.run(r.battle.spec);
    if(proof.hash!==r.battle.hash||proof.ver!==r.battle.ver)throw Error('replay hash mismatch');
    UI.openModal(Battle.play(r,()=>{}),true);
    return {hash:proof.hash,stageSeed:r.battle.spec.seed,report:r.quest.title,win:proof.winner,t:proof.t};
   },sample);
   await p.locator('.battle-stage.sym canvas.battle-canvas.sym').waitFor({state:'visible',timeout:12000});
   await p.waitForFunction(k=>{
    const s=Battle.last(), c=document.querySelector('.battle-stage.sym .cutin.ult.play');
    return s&&s.ultLog.some(e=>e.key===k&&e.u.side===0)&&s.fx.some(f=>f.kind==='ult'&&f.t>.08&&f.t<.40)&&c&&Number(getComputedStyle(c).opacity)>.25&&d62Labels.some(q=>q.t.includes('궁극기'));
   },want,{timeout:30000,polling:'raf'});
   const observed=await p.evaluate(k=>{
    const c=document.querySelector('.battle-stage.sym .cutin.ult.play'),f=Battle.last().fx.find(f=>f.kind==='ult');
    const a=Battle.last().ultLog.find(e=>e.key===k&&e.u.side===0);
    const stage=document.querySelector('.battle-stage.sym'),r=stage.getBoundingClientRect(),cr=c.getBoundingClientRect();
    const cap=document.querySelector('.battle-stage.sym canvas.battle-canvas.sym');
    return {actor:a.u.named,k:a.key,t:a.t,portrait:c.querySelector('img,.cutin-pic')?.className||null,cutinTextHidden:getComputedStyle(c.querySelector('.cutin-text')).display==='none',visibleLabel:d62Labels.at(-1),cutClass:c.className,ring:{name:f.name,by:f.by,fxT:f.t},ticker:document.querySelector('.battle-ticker').innerText,
     canvas:{w:cap.width,h:cap.height},frameFits:cr.left>=r.left-1&&cr.right<=r.right+1, speed:[...document.querySelectorAll('.battle button')].find(b=>b.textContent.startsWith('속도')).textContent};
   },want);
   await p.screenshot({path:path.join(out,'ultimate-'+width+'.jpg'),type:'jpeg',quality:78});
   data.push({width,before,observed,errors});
   await ctx.close();
  }
 }finally{await b.close();}
 fs.writeFileSync(path.join(out,'ui.json'),JSON.stringify(data,null,2));
 console.log(JSON.stringify(data));
 assert.ok(data.length===2&&data.every(x=>!x.errors.length&&x.observed.visibleLabel.t.includes('궁극기')&&x.observed.visibleLabel.t.includes(x.observed.ring.name)&&x.observed.speed==='속도 ×1'));
})().catch(e=>{console.error(e);process.exit(1)});
