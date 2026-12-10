#!/usr/bin/env node
'use strict';
// node Q125-gear-focus.cjs URL FROZEN_NATIVE_JSON OUTPUT
const fs=require('node:fs'),p=require('node:path'),{chromium}=require('playwright');
const [url,file,out]=process.argv.slice(2),K='pixel-guild-save-v4';
const raw=fs.readFileSync(file,'utf8'),old=JSON.parse(raw),m=old.mercs.find(x=>x.status==='quest'&&x.companyId&&!x.hero),mt=(old.missions||[]).find(x=>x.id===m?.missionId);
if(!mt||mt.returnDay>old.day+10)throw Error('need normal return within 10 days');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-gpu']});
 try{
  const c=await b.newContext({viewport:{width:1180,height:930}}),q=await c.newPage();
  await c.addInitScript(([k,raw])=>{if(!sessionStorage.q125){localStorage.setItem(k,raw);sessionStorage.q125='1';}localStorage.setItem('pixel-guild-bgm','{"on":false}');},[K,raw]);
  const errors=[];q.on('pageerror',e=>errors.push(String(e)));
  await q.goto(url,{waitUntil:'domcontentloaded'});await q.waitForFunction(()=>typeof Game!=='undefined'&&Game.state?.day);
  const diag=async()=>{
   const v=await q.evaluate(id=>{
    const d=document.getElementById('modal'), t=document.querySelector('.tab[data-tab="companies"]');t.click();
    const u=document.querySelector('[data-fkey="merc-'+id+'"]');
    let source='DOM card';if(u&&u.getClientRects().length)u.click();else{source='UI detail opener';UI.openMerc(id);}
    const mm=Game.state.mercs.find(x=>x.id===id);
    return {source,day:Game.state.day,status:mm?.status,id,modal:d.querySelector('.modal-body')?.innerText.slice(0,2500),gear:!![...d.querySelectorAll('button')].find(x=>x.innerText.trim()==='장비')};
   },m.id);return v;
  };
  const before=await diag();if(before.gear||before.status!=='quest')throw Error(JSON.stringify(before));
  await q.screenshot({path:p.join(out,'gear-locked.jpg'),quality:70});
  await q.locator('#modal .modal-body').getByRole('button',{name:'닫기',exact:true}).click();
  const last=mt.returnDay+2;
  async function clear(){
   const loc=q.locator('#modal .modal-body');
   for(let i=0;i<22;i++){
    if(!await loc.isVisible())return;
    const btn=loc.getByRole('button',{name:/^(결과 보기|닫기|확인|계속|다음|토벌전)/}).first();
    if(!await btn.count())throw Error(await loc.innerText());await btn.click({timeout:3500});await q.waitForTimeout(45);
   }throw Error('report loop');
  }
  for(let j=old.day;j<last;j++){
   const status=await q.evaluate(id=>Game.state.mercs.find(x=>x.id===id)?.status,m.id);
   if(status!=='quest')break;
   await q.locator('#next-day').click({timeout:4000});await clear();
  }
  const after=await diag();if(!after.gear||after.status==='quest'||errors.length)throw Error(JSON.stringify({after,errors}));
  await q.screenshot({path:p.join(out,'gear-returned.jpg'),quality:70});
  fs.writeFileSync(p.join(out,'gear-check.json'),JSON.stringify({before,after,errors,source:p.basename(file),mission:mt.contract.title},null,2));
  console.log(JSON.stringify({before,after,errors}));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
