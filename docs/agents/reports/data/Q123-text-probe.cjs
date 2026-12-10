#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url,out,savepath]=process.argv.slice(2),K='pixel-guild-save-v4';fs.mkdirSync(out,{recursive:true});
const bOpt={headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']};
async function one(b,width,mode,save){
 const touch=width===390,c=await b.newContext({viewport:{width,height:touch?844:900},isMobile:touch,hasTouch:touch}),p=await c.newPage(),x={width,mode,save:path.basename(save),checks:[],error:[],issues:[]};
 p.on('pageerror',e=>x.error.push(String(e)));p.setDefaultTimeout(4000);
 const M=p.locator('#modal .modal-body'), P=p.locator('#panel'), click=e=>touch?e.tap():e.click(), tab=k=>click(p.locator('.tab[data-tab="'+k+'"]'));
 async function safe(n,fn){try{const v=await fn();x.checks.push([n,v]);return v;}catch(e){x.issues.push([n,String(e).slice(0,230)]);}}
 async function shot(n){await p.screenshot({path:path.join(out,mode+'-'+width+'-'+n+'.jpg'),type:'jpeg',quality:67,timeout:4000});}
 await p.goto(url+(mode==='scout'?'/?scout=1':'/'),{waitUntil:'domcontentloaded'});
 await p.evaluate(([k,s])=>{localStorage.setItem(k,s);localStorage.setItem('pixel-guild-bgm','{"on":false}');},[K,fs.readFileSync(save,'utf8')]);await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>typeof Game==='object'&&Game.state);
 x.state=await p.evaluate(()=>[Game.state.day,Game.rank().name,Game.state.scoutRule,Stats.MOR.ON,typeof window.MOR_KNOBS]);
 for(let j=0;j<16&&await M.isVisible();j++){
  const a=M.getByRole('button',{name:/^(확인|닫기|계속하기|다음|결과 보기)/}).first();
  if(await a.count()&&await a.isEnabled())await click(a);else break;
  await p.waitForTimeout(50);
 }
 await safe('menu',async()=>{await click(p.getByRole('button',{name:'메뉴',exact:true}));const t=await M.innerText();await click(M.getByRole('button',{name:'닫기',exact:true}));return t;});
 for(const k of ['facilities','shop','recruit','factions','companies','contracts']){
  await safe(k,async()=>{
   await tab(k);const t=await P.innerText();
   const tt=await P.locator('[title]').evaluateAll(xs=>xs.map(x=>x.title).filter(a=>/편성 기준|전체 청구액|부상량|의욕 기본|영입 시험|아군 사기|영지 .*제패|몰림이란|큰 봉인|작전 후원|장악도|소문/.test(a)).slice(0,75));
   if(['facilities','recruit'].includes(k)&&mode==='scout'&&width===390)await shot(k);
   return {t:t.slice(0,15000),title:tt};
  });
 }
 await safe('squad-help',async()=>{const btn=P.getByRole('button',{name:'권장 인원 설명 보기'}).first();if(!await btn.count())return null;const raw=await btn.getAttribute('title');await click(btn);const tip=await p.locator('.tap-tip').first().innerText().catch(()=>null);if(tip)await click(P.locator('h2,h3').first()).catch(()=>{});return {raw,tip};});
 await safe('prepare-help',async()=>{const row=P.locator('button[data-fkey^="dispatch-"]:enabled').first();if(!await row.count())return null;await click(row);const text=await M.innerText();const a=M.getByRole('button',{name:'권장 인원 설명 보기'}).first();const title=await a.getAttribute('title').catch(()=>null);let tip;if(await a.count()){await click(a).catch(()=>{});tip=await p.locator('.tap-tip').first().innerText({timeout:1200}).catch(()=>null);}await shot('prepare');return {text,title,tip};});
 fs.writeFileSync(path.join(out,mode+'-'+width+'.json'),JSON.stringify(x,null,2));await c.close();console.log(JSON.stringify({mode,width,state:x.state,checks:x.checks.map(z=>z[0]),issues:x.issues,error:x.error}));
}
(async()=>{const b=await chromium.launch(bOpt);try{await Promise.all([one(b,390,'scout',path.join(savepath,'scout-23-D60.save')),one(b,1280,'basic',path.join(savepath,'basic-14-D60.save'))]);}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
