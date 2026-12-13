#!/usr/bin/env node
'use strict';
/* Optional UI evidence runner for the matching official playtest build.
   node D54-term-screens.cjs URL OUT BASIC_THREE SCOUT_D60 [legacy|terms]
*/
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url,out,basic,scout,copy='legacy']=process.argv.slice(2),K='pixel-guild-save-v4',ID='#modal .modal-body';
if(!['legacy','terms'].includes(copy))throw Error('Expected legacy or terms copy contract');
const fresh=copy==='terms';
const words={
  trainee:fresh?'빈자리를 채운 수습':'직속 신병',
  support:fresh?'지원 부대':'지원군',
  wages:fresh?'지원 부대원과 빈자리를 채운 수습':'지원군·신병',
  expiry:fresh?'계약 만료 — 지금 맡은 의뢰만 마치고 떠납니다':'계약 만료 — 지금 임무만 마치고 떠납니다',
  disaster:fresh?'대실패로 끝나면':'대참사로 끝나면',
};
fs.mkdirSync(out,{recursive:true});
const opts={headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']};
async function run(b,which,file,width=1280){
 const c=await b.newContext({viewport:{width,height:width===390?844:1150},hasTouch:width===390,isMobile:width===390}),p=await c.newPage(),got={which,errors:[],data:[]};p.setDefaultTimeout(4500);
 p.on('pageerror',e=>got.errors.push(String(e)));
 const act=x=>width===390?x.tap():x.click(),M=p.locator(ID),Panel=p.locator('#panel');
 const txt=async(l)=>await l.innerText();
 const go=async(k)=>act(p.locator('.tab[data-tab="'+k+'"]'));
 async function shot(n,expected,locator=null){
  const full=await txt(p.locator('body'));
  const bits=expected.map(x=>[x,full.includes(x)]);
  if(bits.some(x=>!x[1])){got.data.push([n,'missing',bits,full.slice(-4500)]);return false;}
  const name=path.join(out,n+'.jpg');
  const z=locator||p;
  await z.screenshot({path:name,type:'jpeg',quality:70,timeout:5000});
  const size=fs.statSync(name).size;if(size>=490000)await z.screenshot({path:name,type:'jpeg',quality:54,timeout:5000});
  got.data.push([n,'matched',bits,fs.statSync(name).size]);return true;
 }
 try{
  const kind=which==='gloss'||which==='roll'?'scout':'basic';
  let s=JSON.parse(fs.readFileSync(file,'utf8'));if(s[K])s=JSON.parse(s[K]);
  if(which==='battle'){
    const m=s.missions.find(x=>x.contract.title==='무너진 마탑의 서고');
    if(!m)throw Error('expected real sortie');
    s.missions=[m];s.settings.battle=true;
  }
  if(which==='roll')s.resolve='roll'; // isolated save branch, not a source change
  if(which==='contract'){
   const id=s.missions.flatMap(m=>m.units).map(x=>x.companyId).find(id=>s.companies.find(c=>c.id===id&&!c.own));
   const company=s.companies.find(x=>x.id===id);
   if(!company)throw Error('expected contracted company on the current sortie');
   company.contractEnd=s.day;
  }
  await p.goto(url+(kind==='scout'?'/?scout=1':'/'),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
  await p.waitForTimeout(180);
  await p.evaluate(([k,x])=>{localStorage.setItem(k,x);localStorage.setItem('pixel-guild-bgm','{"on":false}');localStorage.setItem('pixel-guild-battle-view','sym');},[K,JSON.stringify(s)]);
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(d=>typeof Game!=='undefined'&&Game.state?.day===d,s.day);
  got.state=await p.evaluate(()=>[Game.state.day,Game.state.resolve,Stats.MOR.ON,Game.state.scoutRule||0]);
  if(await M.isVisible()){
   const x=M.getByRole('button',{name:/^(확인|닫기)$/}).first();if(await x.count())await act(x);
  }
  if(which==='battle'){
   await act(p.locator('#next-day'));
   await M.waitFor({state:'visible'});
   const sub=M.locator('details.sym-legend');
   for(let i=0;i<6;i++){
    const t=await txt(M);got.data.push(['observed scene',t.slice(0,650)]);
    if(t.includes('무너진 마탑의 서고')&&await sub.count()&&/수습/.test(t)){
     const nine=sub.locator('summary');if((await sub.getAttribute('open'))===null)await act(nine);
     await shot('battle-recruits', ['무너진 마탑의 서고','수습 1',words.trainee,words.support]);
     got.battle=await txt(M);break;
    }
    const skip=M.getByRole('button',{name:/^(결과 보기|이 전투 건너뛰기) ▶▶$/}).first();
    if(!await skip.count()){await p.waitForTimeout(80);continue;}
    await act(skip).catch(()=>{});await p.waitForTimeout(120);
   }
  }else if(which==='contract'){
   await go('companies');
   const label=Panel.getByText(words.expiry,{exact:false}).first();
   await label.scrollIntoViewIfNeeded();
   await shot('contract-mission', [words.expiry,'출격 중']);
   got.contract=await label.evaluate(e=>e.closest('.company-card,.card')?.innerText||e.parentElement.innerText);
  }else{
   await act(p.getByRole('button',{name:'메뉴',exact:true}));
   got.menu=await txt(M);
   if(which==='roll'){
    const sample=M.getByText(words.disaster,{exact:false}).first();await sample.scrollIntoViewIfNeeded();
    await shot('roll-disaster-help',[words.disaster,'일반 의뢰']);
   }else{
    const sample=M.locator('.glossary').getByText(/직속·외부 용병단·지원 부대/).first();await sample.scrollIntoViewIfNeeded();
    await shot('glossary-support',['직속·외부 용병단·지원 부대','용병단','명소의 원군']);
    const s2=M.locator('.glossary').getByText(/전투 사기\(0~100\)/).first();await s2.scrollIntoViewIfNeeded();
    await shot('glossary-mood',['전투 사기(0~100)','의욕(0~100)',words.wages]);
   }
  }
 }catch(e){got.failure=String(e?.stack||e);}
 finally{fs.writeFileSync(path.join(out,which+'.json'),JSON.stringify(got,null,2));await c.close();}
}
(async()=>{const b=await chromium.launch(opts);try{
 for(const [which,file] of [['battle',basic],['contract',basic],['gloss',scout],['roll',scout]])await run(b,which,file);
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
