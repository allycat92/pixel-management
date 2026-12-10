#!/usr/bin/env node
'use strict';
// node Q125-browser.cjs URL FIXTURE_DIRECTORY RESULT_DIRECTORY [workers=4] [match-regex]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{chromium}=require('playwright');
const [url,src,out,n0='4',pattern]=process.argv.slice(2),n=+n0,filter=pattern?new RegExp(pattern):null;
if(!url||!src||!out||!n)throw Error('URL FIXTURES OUT WORKERS [MATCH]');
fs.mkdirSync(out,{recursive:true});
const K='pixel-guild-save-v4',sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const keys=['companies','contracts','map','factions','recruit','shop','facilities','history','log'];
const refs=()=>fs.readdirSync(src).filter(x=>x.endsWith('.json')&&!x.endsWith('-meta.json')&&(!filter||filter.test(x))).sort();
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const sigState=(s)=>{
 const m=(s.mercs||[]).filter(Boolean),cs=s.companies||[],mis=s.missions||[];
 return {day:s.day,world:s.world??null,gold:s.gold,resolve:s.resolve,over:s.over||null,marker:s.capRumor,
  pace:s.paceRule??null,unit:s.unitRule??null,scout:s.scoutRule??null,grace:s.graceUntil??null,
  m:m.map(x=>[x.id,x.hero||null,x.captain||null,x.level,x.status,x.missionId??null,x.morale??null,x.companyId??null,Object.values(x.equip||{}).map(i=>i?.id||null)]),
  caps:Object.entries(s.captains||{}).sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v])=>[k,v.status,v.ch??null,v.id??null,v.trial?.day??null]),
  co:cs.map(x=>[x.id,x.missionId??null,x.contractEnd??null,x.paysLeft??null]),
  mi:mis.map(x=>[x.id,x.contract?.title??null,x.contract?.id??null,x.returnDay??null,x.rseed??null,!!x.spec?.bm,!!(x.spec?.mr||x.spec?.mor),x.units?.map(u=>[u.companyId,u.memberIds||[]])||[]]),
  odd:(s.missionOdd||[]).map(x=>[x.day,x.why,x.mission?.id??null,x.mission?.contract?.title??null]),
  capOdd:s.capOdd??null, rep:s.rep, pending:s.pendingReports?.length??null, slot:s.reportSlot?.item?.special||s.reportSlot?.item?.quest?.id||null };
};
const sigSource=sigState.toString();
const read=async p=>p.evaluate(s=>({state:(0,eval)(s)(Game.state),rejected:Game.rejectedSave,saveErr:Game.saveErr,dayBroken:Game.dayBroken}),sigSource);
function inspect(z){
 const unique=(xs)=>xs.length===new Set(xs).size;
 const ids=z.m.map(x=>x[0]),mis=new Set(z.mi.map(x=>x[0])),eq=z.m.flatMap(x=>x[9]).filter(Boolean);
 return {dupMerc:!unique(ids),dupEq:!unique(eq),dupCo:!unique(z.co.map(x=>x[0])),dupMissions:mis.size!==z.mi.length,
  awayWithoutMission:z.m.filter(x=>x[4]==='quest'&&!mis.has(x[5])).map(x=>x[0]),
  missingMood:z.m.filter(x=>!Number.isFinite(x[6])).map(x=>x[0]),badGold:!Number.isFinite(z.gold),negativeGold:z.gold<0};
}
async function screenshot(p,stem){
 const f=path.join(out,stem+'.jpg');await p.screenshot({path:f,type:'jpeg',quality:68,timeout:8000}).catch(()=>{});
 if(fs.existsSync(f)&&fs.statSync(f).size>=500000)fs.unlinkSync(f);
}
const action=(p,type,arg)=>p.evaluate(([type,arg])=>{
 const S=Game.state, modal=document.getElementById('modal'), open=modal&&!modal.classList.contains('hidden');
 const text=x=>(x.innerText||x.textContent||'').trim(), visible=x=>x&&x.getClientRects().length&&!x.disabled&&x.getAttribute('aria-disabled')!=='true';
 const btns=open?[...modal.querySelectorAll('.modal-body button')].filter(visible):[];
 const data={open,day:S.day,over:S.over||null,ss:S.reportSlot?.stage,what:S.reportSlot?.item?.quest?.title||S.reportSlot?.item?.special||null,buttons:btns.map(text)};
 if(type==='open'){
  if(!open||S.over)return data;
  const prefer=['결과 보기 ▶▶','결과 보기','토벌전 ▶','확인','다음 ▶','다음','계속하기','닫기'];
  let b=prefer.map(t=>btns.find(x=>text(x)===t)).find(Boolean);
  b??=btns.find(x=>/^(맞이하기|시험을 받|받아들|좋다|도와|수락|계속|시작한다|알겠다)/.test(text(x)));
  b??=btns.find(x=>text(x)&&!/^(새 게임|취소|아니오|뒤로|그림 보기|기호 보기|속도|다시 보기|전부|기술|전환점|요약|닫기 전|◀|지도에서)/.test(text(x))&&!x.classList.contains('tip-q'));
  if(b){data.clicked=text(b);b.click();}return data;
 }
 if(open)return data;
 if(type==='tab'){const b=document.querySelector('.tab[data-tab="'+arg+'"]');if(visible(b)){b.click();const x=document.querySelector('#panel');data.tab=arg;data.render=x?.innerText?.trim().length||0; const h=x?.querySelector('h2,h3');data.h=h?.textContent||'';data.bad=(x?.innerText||'').split('\n').filter(l=>/\b(?:NaN|undefined|Infinity)\b/.test(l)).slice(0,6);}}
 if(type==='next'){const b=document.querySelector('#next-day');if(visible(b)){b.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));data.after=S.day;}}
 if(type==='dispatch'){
  document.querySelector('.tab[data-tab="contracts"]')?.click();
  const all=[...document.querySelectorAll('#panel [data-fkey^="dispatch-"]')].filter(visible), c=all.find(b=>!b.closest('.quest-card')?.innerText?.includes('최종 결전'));
  if(c){c.click();data.clicked=text(c);let yes=[...document.querySelectorAll('#modal button')].find(b=>visible(b)&&text(b)==='출격!');
  if(!yes){const pick=[...document.querySelectorAll('#modal .pick[data-fkey^="co-"]')].find(x=>visible(x)&&x.getAttribute('aria-checked')!=='true');pick?.querySelector('.grow')?.click();yes=[...document.querySelectorAll('#modal button')].find(b=>visible(b)&&text(b)==='출격!');}
  if(yes){data.sent=true;yes.click();}else{const no=[...document.querySelectorAll('#modal button')].find(b=>visible(b)&&/^(취소|닫기)$/.test(text(b)));if(no)no.click();}}
 }
 return data;
},[type,arg]);
async function drain(p,d,stage){
 for(let i=0;i<55;i++){
  const x=await action(p,'open');
  if(!x.open||x.over)return x;
  if(x.clicked){d.modals.push([stage,x.day,x.what,x.clicked]);if(x.ss==='battle')await wait(40);continue;}
  await wait(80);
  if(i>15&&!x.buttons.length)throw Error('sticky modal without action '+JSON.stringify(x));
  if(i>20)throw Error('unhandled modal '+JSON.stringify(x));
 }
 throw Error('too many modal actions '+stage);
}
async function test(browser,file){
 const raw=fs.readFileSync(path.join(src,file),'utf8'),old=JSON.parse(raw),stem=file.slice(0,-5),rn=path.join(out,stem+'.json');
 if(fs.existsSync(rn)){
  const old=JSON.parse(fs.readFileSync(rn));
  if(!/Target crashed|Page crashed|browser has been closed/i.test(old.failure||''))return;
  if(process.env.Q125_RETRY_CRASH!=='1')return;
  fs.renameSync(rn,rn+'.retry-'+Date.now());
 }
 const d={file,hash:sha(raw),old:sigState(old),js:[],http:[],tab:[],modals:[],days:[],reload:[],rejected:null,anomalies:[]};
 const c=await browser.newContext({viewport:{width:1080,height:820},deviceScaleFactor:1});const p=await c.newPage();
 p.on('pageerror',e=>d.js.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Q115'))d.js.push(m.text());});p.on('response',r=>{if(r.status()>=400&&!d.http.some(x=>x[1]===r.url()))d.http.push([r.status(),r.url()]);});
 await c.addInitScript(([k,v,seed])=>{
  if(!sessionStorage.q125){
   localStorage.setItem(k,v);sessionStorage.q125='1';
   localStorage.setItem('pixel-guild-bgm','{"on":false}');
   localStorage.setItem('pixel-guild-battle-view','sym');
  }
  let x=(seed+Math.imul(+(sessionStorage.q125R||0),0x23829))>>>0;sessionStorage.q125R=String(+(sessionStorage.q125R||0)+1);
  Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
 },[K,raw,+(stem.match(/-s(\d+)-/)||[])[1]||1]);
 const render=()=>p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state&&document.querySelector('#panel'),{},{timeout:11000});
 const tabs=async phase=>{for(const k of keys){const v=await action(p,'tab',k);d.tab.push([phase,k,v.tab||null,v.render||0,v.h||null,v.bad||[]]);if(v.open||!v.tab||!v.render)d.anomalies.push(['tab-not-rendered',phase,k]);}};
 try{
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:19000});await render();
  const open=await read(p);d.loaded=open.state;d.rejected=open.rejected||null;
  if(d.rejected||d.loaded.day!==old.day){
   d.backupExact=await p.evaluate(([k,raw])=>[k+'-backup',k+'-backup-2',k].map(x=>localStorage.getItem(x)===raw),[K,raw]);
   d.rejectExpected=old.world!==2&&d.rejected?.reason==='oldWorld'&&d.backupExact.some(Boolean);
   if(!d.rejectExpected)await screenshot(p,stem+'-reject');return;
  }
  d.oddInitial=d.loaded.odd.slice(d.old.odd.length);
  d.initialInvariant=inspect(d.loaded);
  if(d.oddInitial.length||d.initialInvariant.awayWithoutMission.length)await screenshot(p,stem+'-load');
  await drain(p,d,'load');await tabs('open');
  async function reload(mark){
   const q=await read(p), snapshot=await p.evaluate(k=>localStorage.getItem(k),K);
   await p.reload({waitUntil:'domcontentloaded',timeout:19000});await render();
   const w=await read(p),u=await p.evaluate(k=>localStorage.getItem(k),K);
   const diff=Object.keys(q.state).filter(k=>JSON.stringify(q.state[k])!==JSON.stringify(w.state[k]));
   // Report presentation may move pending -> slot; report content is checked along the UI path above/below.
   d.reload.push({mark,day:q.state.day,byte:snapshot===u,diff,saveErr:q.saveErr||w.saveErr||null,rejected:w.rejected});
   if(diff.some(k=>!['pending','slot'].includes(k))||w.rejected)await screenshot(p,stem+'-reload-'+mark);
  }
  await reload('open');
  for(let j=0;j<30;j++){
   const z=await drain(p,d,'day');if(z.over){d.terminal=[z.day,z.over];break;}
   if(j%5===2) {
     const v=await action(p,'dispatch');if(v.sent)d.dispatch=(d.dispatch||0)+1;
     await drain(p,d,'dispatch');
   }
   const before=await read(p), click=await action(p,'next');
   if(click.after===undefined){d.anomalies.push(['next-disabled',before.state.day,click]);break;}
   const check=await read(p);
   const next=check.state.day;
   d.days.push([before.state.day,next,check.state.gold,check.state.mi.length,check.state.odd.length]);
   if(next!==before.state.day+1){d.anomalies.push(['next-day',before.state.day,next,check.dayBroken||null]);await screenshot(p,stem+'-day');break;}
   const z2=await drain(p,d,'settle');
   const inv=inspect((await read(p)).state);
   if(inv.badGold||inv.dupMerc||inv.dupCo||inv.dupMissions||inv.awayWithoutMission.length||inv.missingMood.length)d.anomalies.push(['state',next,inv]);
   if(z2.over){d.terminal=[next,z2.over];break;}
   if(process.env.Q125_EXTRA_RELOAD==='1'&&(j===9||j===19))await reload('d'+next);
  }
  if(!d.terminal){await drain(p,d,'final');if(process.env.Q125_EXTRA_RELOAD==='1')await tabs('close');}
  await reload('close');d.final=(await read(p)).state;
 }catch(e){d.failure=String(e?.stack||e);await screenshot(p,stem+'-error');}
 finally{fs.writeFileSync(rn,JSON.stringify(d));await c.close();console.log(stem,d.rejectExpected?'old world OK':d.failure?'ERR':d.days.length+'d',d.js.length,d.anomalies.length);}
}
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
 let jobs=refs();try{await Promise.all(Array.from({length:n},async()=>{while(jobs.length)await test(b,jobs.shift());}));}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
