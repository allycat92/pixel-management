'use strict';
// Supply a disposable save with a pending battle. Use PLAYWRIGHT and CHROMIUM
// overrides if Chromium and Playwright are not on the Node default path.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const [input,base='http://127.0.0.1:8799/']=process.argv.slice(2);
const save=JSON.parse(fs.readFileSync(input,'utf8'));
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const cases=process.env.D5_STRESS==='1'?[[390,4,'art'],[390,4,'skip']]:[[1280,1,'art'],[390,2,'art'],[1280,4,'art'],[390,4,'art'],[390,4,'symbol'],[390,4,'skip']];
  let baseline;
  for(const [width,speed,view] of cases){
   const p=await b.newPage({viewport:{width,height:820}}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.clock.install();
   await p.addInitScript(data=>{
    if(!sessionStorage.d5){localStorage.setItem('pixel-guild-save-v4',JSON.stringify(data));sessionStorage.d5='1';}
    window.d5={shown:[],report:null};
    window.addEventListener('DOMContentLoaded',()=>{
     new MutationObserver(list=>{
      for(const m of list)if(m.target instanceof Element&&m.target.classList.contains('cutin')&&m.addedNodes.length){
       const el=m.target,t=performance.now(),name=el.querySelector('.cutin-name'),skill=el.querySelector('.cutin-skill');
       if(name&&skill)d5.shown.push({title:name.textContent,skill:skill.textContent,t,ultimate:el.classList.contains('ult'),merged:el.classList.contains('merged'),display:getComputedStyle(el).display,nowrap:getComputedStyle(name).whiteSpace,clipped:name.scrollWidth>name.clientWidth});
      }
      if(d5.report===null&&document.querySelector('.report-members'))d5.report=performance.now();
     }).observe(document.body,{subtree:true,childList:true});
    });
   },save);
   await p.goto(base,{waitUntil:'domcontentloaded'});
   await p.locator('.battle-head').waitFor({timeout:15000}).catch(async e=>{console.error(errors,await p.evaluate(()=>({text:document.body.innerText.slice(-2500),stage:typeof Game!=='undefined'?Game.state?.reportSlot?.stage:null})));throw e;});
   for(const s of [1,2])if(speed>s)await p.getByRole('button',{name:'속도 ×'+s,exact:true}).click();
   if(view==='symbol')await p.getByRole('button',{name:'기호 보기',exact:true}).click();
   if(view==='skip'){
    await p.clock.runFor(500);
    const button=p.getByRole('button',{name:/결과 보기/});assert(await button.isVisible());
    await button.evaluate(el=>{d5.skip=performance.now();el.click();d5.skipReturn=performance.now();});
   }else for(let i=0;i<14&&!(await p.locator('.report-members').isVisible());i++)await p.clock.runFor(5000);
   assert(await p.locator('.report-members').isVisible(),view);
   const v=await p.evaluate(()=>{
    const r=Game.state.reportSlot.item,s=Battle.last();
    return {id:r.quest.id,result:r.outcome,hash:r.battle?.hash,record:Battle.record(s).hash,
    requests:s.cutins.filter(x=>x.ult).map(x=>[x.name,x.skill,+x.t.toFixed(2)]),battleLog:r.battle?.ults??null,...d5};
   });
   assert.deepEqual(errors,[]);
   if(view!=='skip'){assert.equal(v.hash,v.record);baseline??=v.hash;assert.equal(v.hash,baseline);}
   if(view==='skip'){assert.equal(v.hash,baseline);assert(v.report-v.skip<250,JSON.stringify({skip:v.skip,return:v.skipReturn,report:v.report}));}
   console.log(JSON.stringify({width,speed,view,...v}));
   await p.close();
  }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
