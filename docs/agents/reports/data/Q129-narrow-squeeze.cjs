#!/usr/bin/env node
'use strict';
const operation=process.argv.splice(2,1)[0];
if (operation==="fixtures") {
'use strict';
const fs=require('node:fs'),path=require('node:path');
const [root,out,kind,raw='3',variant='normal']=process.argv.slice(2),seed=+raw;
if(!root||!out||!['basic','scout'].includes(kind))throw Error('fixtures CHECKOUT OUTPUT basic|scout [seed=3]');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=path.resolve(root);
process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
if(kind==='scout')process.env.SIM_SCOUT_KNOBS='{"on":true}';
const {run}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
fs.mkdirSync(out,{recursive:true});const meta={kind,seed,checkpoints:[],peaks:[]};let latest,largest=0;
const w=(id,s)=>{fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(s));};
function maybeReturns(g){
 const q=g.state.pendingReports, n=q.filter(x=>x.quest&&x.battle).length, b=2*n+ +(q.some(x=>x.quest?.final&&x.battle))*6;
 if(n&&b>largest){largest=b;w(kind+'-returns',g.state);meta.peaks.push([g.state.day,n,q.some(x=>x.quest?.final&&x.battle)]);}
}
run(seed,variant==='returns'?499:299,'all',{resolve:'battle',shadow:false,scoutBot:'base',
 onStart(g,c){if(g.state.paceRule!==8||g.state.unitRule!==2||c.Stats.MOR.ON!==1||!!g.state.scoutRule!==(kind==='scout'))throw Error('flags');
 const save=g.save;if(variant==='returns')g.save=function(){const r=save.apply(this,arguments);maybeReturns(this);return r;};
},
 onDay(g){
  latest=g;
  if(variant!=='returns'&&[20,120,300].includes(g.state.day)){w(kind+'-D'+g.state.day,g.state);meta.checkpoints.push(g.state.day);}
 },
 onReport(r,g){if(g.state.reportSlot)return; const n=g.state.pendingReports.filter(q=>q.quest&&q.battle).length, b=2*n+ +(r.quest.final)*6; if(n&&b>largest){largest=b;w(kind+'-returns',g.state);meta.peaks.push([g.state.day,n,!!r.quest.final]);}}
});
if(variant!=='returns'&&latest.state.day===300&&!meta.checkpoints.includes(300)){w(kind+'-D300',latest.state);meta.checkpoints.push(300);}
if(variant!=='returns'&&meta.checkpoints.join()!=='20,120,300'||variant==='returns'&&!meta.peaks.length)throw Error('test seed did not reach all milestones '+JSON.stringify(meta));
fs.writeFileSync(path.join(out,kind+'-meta.json'),JSON.stringify(meta));console.log(JSON.stringify(meta));
} else if (operation==="scan") {
'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [base,fixtures,out,modeArg,widthArg]=process.argv.slice(2);
if(!base||!fixtures||!out)throw Error('scan URL FIXTURES OUT [cases_csv] [widths_csv]');
fs.mkdirSync(out,{recursive:true});const K='pixel-guild-save-v4';
// Bounds are real Range rectangles in the real game CSS. No game files or CSS altered.
function meter([scope,focus]){
 const blocks='p,li,h1,h2,h3,h4,dt,dd,td,th,div,label,summary,section,article';
 const cards='.row,.card,.company-head,.company-foot,.company-panel,.quest-card,.pick,.promo-card,.troop,.report-member,.ret-item,.scout-send-top,.staff-card,.cap-card,.facility,.panel-head,.modal-actions,.dialog-line,.kb-row,.hud-stat,.sym-legend-row,.battle-ticker,.battle-head,.modrow,.log-line';
 const excluded='button,.chip,.tag,.badge,.cutin,svg,canvas,.stat-token,.prog-val,.icon,.role-chip,.troop-sw,.troop-cnt,.modal-actions .btn,input,select,textarea,script,style,[aria-hidden=true]';
 const root=document.querySelector(scope);if(!root||!root.getClientRects().length)return {n:0,raw:[]};
 const records=new Map(), r=document.createRange(),round=x=>Math.round(x*10)/10;
 const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 const inner=e=>{const st=getComputedStyle(e);return Math.max(0,e.clientWidth-(parseFloat(st.paddingLeft)||0)-(parseFloat(st.paddingRight)||0))||e.getBoundingClientRect().width;};
 const code=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+[...e.classList].slice(0,3).map(x=>'.'+x).join('');
 document.querySelectorAll('[data-q129-hit]').forEach(e=>e.removeAttribute('data-q129-hit'));
 let chars=0;
 for(let t=walk.nextNode();t;t=walk.nextNode()){
   const s=t.nodeValue,p=t.parentElement;if(!s||!s.trim()||!p||p.closest(excluded))continue;
   let el=p.closest(blocks)||p;
   if(focus&&p.closest('.troop-base,.troop-extra'))el=p.closest('.troop-base,.troop-extra');
   if((p.tagName==='SPAN'||p.tagName==='SMALL')&&p.matches('.muted,.small,.grow,.mor-why,.mor-end')&&getComputedStyle(p).display!=='inline')el=p;
   if(!root.contains(el)||!p.getClientRects().length||getComputedStyle(p).visibility!=='visible')continue;
   r.selectNodeContents(t);
   const rect=Array.from(r.getClientRects()).filter(x=>x.width>0.1&&x.height>0.1);
   if(!rect.length)continue;
   if(!records.has(el))records.set(el,{el,t:[],rect:[]});
   const a=records.get(el);a.t.push(t);a.rect.push(...rect);chars+=s.trim().length;
 }
 function lines(rs){
  const rr=rs.slice().sort((a,b)=>a.y-b.y);
  const bands=[];
  for(const x of rr){const mid=x.top+x.height/2, b=bands.find(b=>Math.abs(mid-b.mid)<=Math.max(3,Math.min(x.height,b.h)*.33));
   if(b){b.left=Math.min(b.left,x.left);b.right=Math.max(b.right,x.right);}
   else bands.push({mid,h:x.height,left:x.left,right:x.right});
  }return bands;
 }
 const raw=[];const references=[];let count=0;
 for(const a of records.values()){
  const el=a.el,box=el.getBoundingClientRect(),owner=el.closest(cards)||el.parentElement, ow=owner&&root.contains(owner)?inner(owner):inner(root);
  const tx=a.t.map(x=>x.nodeValue).join(' ').trim().replace(/\s+/g,' '), length=Array.from(tx.replace(/\s/g,'')).length;
  if(!length||!ow)continue;
  const line=lines(a.rect), effective=inner(el), ratio=effective/ow, avg=length/line.length, st=getComputedStyle(el);
  count++;
  // A one-line short label is not expected to have six letters; raw marks cover
  // multi-line text and very squeezed 4+ line blocks. Intentional stacks triaged later.
  const flagged=line.length>=4&&ratio<.4||line.length>=2&&avg<6;
  const focusHit=!!focus&&el.matches(focus);if(!flagged&&!focusHit)continue;
  const mark=flagged?String(raw.length):('ref-'+references.length);
  el.dataset.q129Hit=mark;
  const from=el===owner?el:el.closest('.grow,.row,.mor-line,.company-head,.help-section')||el, siblings=from.parentElement?[...from.parentElement.children].filter(x=>x!==from&&x.getClientRects().length).map(e=>({tag:code(e),w:round(e.getBoundingClientRect().width),txt:e.textContent.trim().replace(/\s+/g,' ').slice(0,60)})):[];
  const rows=line.map(x=>({w:round(x.right-x.left)}));
  const perLine=line.map(()=>0);
  if(length<=400){
   for(const t of a.t){
    const value=t.nodeValue;let o=0;
    for(const ch of value){
      const x=o;o+=ch.length;if(/\s/.test(ch))continue;
      r.setStart(t,x);r.setEnd(t,o);const rr=r.getBoundingClientRect();const mid=rr.y+rr.height/2;
      const k=line.findIndex(b=>Math.abs(b.mid-mid)<=Math.max(3,Math.min(b.h,rr.height)*.33));if(k>=0)perLine[k]++;
    }
   }
  }
  const card=owner?.closest('[data-cap],[data-fac],[data-role],.ret-item')||owner;
  const entry={mark,sel:code(el),owner:owner?code(owner):null,card:card?.getAttribute('data-cap')||card?.getAttribute('data-fac')||card?.getAttribute('data-role')||null,
   txt:tx.slice(0,300),glyphs:length,px:round(effective),parent:round(ow),ratio:round(100*ratio),n:line.length,avg:round(avg),perLine,rows,clamp:st.webkitLineClamp,wrap:st.overflowWrap,
   siblings,layout:from.parentElement?code(from.parentElement):null, box:[round(box.x),round(box.y),round(box.width),round(box.height)],
   severity:(line.length>=4&&ratio<.4?5:0)+Math.min(6,line.length)+(avg<6?1:0)};
  if(flagged)raw.push(entry);if(focusHit)references.push(entry);
 }
 return {n:count,raw,references,width:document.documentElement.clientWidth,docW:document.documentElement.scrollWidth,scope,chars};
}
const skip=/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/;
async function scenario(b,label,width){
 const phone=width<=390,ctx=await b.newContext({viewport:{width,height:phone?880:1000},deviceScaleFactor:1,isMobile:phone,hasTouch:phone});
 const p=await ctx.newPage(), M=p.locator('#modal:not(.hidden) .modal-body'),audit={label,width,errors:[],http:[],steps:[],samples:[],shots:[]};
 const T=(tag)=>p.locator('.tab[data-tab="'+tag+'"]'), act=l=>phone?l.tap():l.click();
 const key=(sel,scope=M)=>scope.getByRole('button',{name:sel,exact:typeof sel==='string'}).first();
 const fallback=async(l)=>{if(await l.isVisible()&&await l.isEnabled()){await act(l);return true;}return false;};
 const failed=e=>String(e).slice(0,430);
 const flush=()=>fs.writeFileSync(path.join(out,width+'-'+label+'.json'),JSON.stringify(audit));
 let shotCount=0, kinds=new Map();
 p.setDefaultTimeout(2600);p.setDefaultNavigationTimeout(16000);
 p.on('pageerror',e=>audit.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!audit.http.some(x=>x[1]===r.url()))audit.http.push([r.status(),r.url()]);});
 const press=async(label,sel,scope=M)=>{try{const ok=await fallback(typeof sel==='string'||sel instanceof RegExp?key(sel,scope):sel);audit.steps.push([label,ok]);return ok;}catch(e){audit.steps.push([label,false,failed(e)]);return false;}};
 const go=async tag=>{try{await act(T(tag));await p.waitForTimeout(80);audit.steps.push(['tab:'+tag,(await T(tag).getAttribute('class')).includes('active')]);return true;}catch(e){audit.steps.push(['tab:'+tag,false,failed(e)]);return false;}};
 const measure=async tag=>{
   const scope=await M.isVisible()?'#modal:not(.hidden) .modal-body':tag==='hud'?'#app':'#panel';
   try{
    const sample=await p.evaluate(meter,[scope,process.env.Q129_REFERENCE||'']);sample.tag=tag;
    if(scope.startsWith('#modal'))sample.head=(await M.locator('h2,h3,.report-banner,.battle-head,.dialog-title,.notice-title,.gather-card h2').first().innerText({timeout:500}).catch(()=>''))||'';
    audit.samples.push(sample);flush();
    if(process.env.Q129_CSS_PROBE==='1'&&(/^(companies|transfer-1)$/.test(tag))&&width<=390){
      const css=tag==='companies'?'#panel .company-panel:not(.ext) .company-head {display:grid;grid-template-columns:32px minmax(0,1fr);gap:5px 10px;} #panel .company-panel:not(.ext) .company-head > .company-status {grid-column:2;align-items:flex-start;text-align:left;max-width:none;}'
        : '#modal .merc-detail .list .row:has(> .btns) > .grow {flex:1 1 calc(100% - 30px);} #modal .merc-detail .list .row:has(> .btns) > .btns {margin-inline-start:28px;}';
      const style=await p.addStyleTag({content:css});
      const trial=await p.evaluate(meter,[scope,process.env.Q129_REFERENCE||'']);trial.tag=tag+'-css-probe';audit.samples.push(trial);
      await style.evaluate(el=>el.remove());
      // Restore marker indices on the untouched layout for comparisons and screenshots.
      await p.evaluate(meter,[scope,process.env.Q129_REFERENCE||'']);
      flush();
    }
    if(process.env.Q129_SHOTS&&new RegExp(process.env.Q129_SHOTS).test(tag)&&shotCount<26){
      const wanted=process.env.Q129_SHOT_TEXT?new RegExp(process.env.Q129_SHOT_TEXT):null;
      const sorted=(wanted?[...sample.raw,...(sample.references||[])]:sample.raw).filter(x=>wanted?wanted.test(x.txt):x.n>=3&&x.glyphs>=14).sort((a,b)=>b.severity-a.severity);
      const shortlist=[];
      for(const r of sorted){
       const k=r.owner+'|'+r.sel+'|'+r.layout;if(shortlist.some(x=>x.k===k))continue;shortlist.push({k,r});if(shortlist.length>=2)break;
      }
      for(const {r} of (shortlist.length?shortlist:(process.env.Q129_SHOT_FALLBACK==='1'?[{r:null}]:[])))try{
        const l=r?p.locator('[data-q129-hit="'+r.mark+'"]').first():null;
        if(l&&await l.count())await l.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest'}));
        const f=width+'-'+label+'-'+tag.replace(/[^a-z0-9-]/gi,'-')+'-'+(shotCount++)+'.jpg';
        await p.screenshot({path:path.join(out,f),type:'jpeg',quality:71,timeout:3500});
        audit.shots.push({f,tag,row:r});flush();
      }catch(e){audit.steps.push(['shot:'+tag,failed(e)]);}
    }
   }catch(e){audit.steps.push(['measure:'+tag,failed(e)]);}
 };
 const close=async()=>{for(let i=0;i<5&&await M.isVisible();i++){if(!await press('close',/^(닫기|취소|뒤로|확인)$/))break;await p.waitForTimeout(100);}};
 const drain=async prefix=>{
   for(let i=0;i<22&&await M.isVisible();i++){
    const box=await M.evaluate(e=>({names:[...e.querySelectorAll('button')].filter(x=>x.getClientRects().length&&!x.disabled).map(x=>x.innerText.trim()),text:e.innerText.slice(0,250),c:e.firstElementChild?.className||''}));
    const s=await p.evaluate(()=>{const z=Game.state.reportSlot;return[z?.item?.quest?.id??null,z?.item?.special??null,z?.stage??null,z?.part??null];});
    const tag=box.c.includes('battle')||box.names.some(x=>skip.test(x))?'battle':box.c.includes('gather')?'gather':box.c.includes('returns')?'returns':box.c.includes('report')?'report':s[1]==='dialog'?'captain-dialog':s[1]||'notice';
    const special=await M.locator('.battle-title').first().innerText({timeout:350}).catch(()=>'');
    const sub=tag==='battle'&&special.startsWith('각개 전투')?'duel':tag==='battle'&&special.startsWith('토벌전')?'raid':tag;
    const ks=sub+(s[0]?'|q'+s[0]:'');const num=(kinds.get(ks)||0)+1;kinds.set(ks,num);
    if(num===1||num<=2&&sub==='duel'){
      await measure(prefix+'-'+sub+'-'+num);
      if(await M.locator('.sym-legend > summary').isVisible()){
       const l=M.locator('.sym-legend > summary');if(!await l.evaluate(e=>e.parentElement.open)){await act(l);await measure(prefix+'-legend');if(await l.isVisible()&&await l.evaluate(e=>e.parentElement.open))await act(l);}
      }
    }
    const label=box.names.find(x=>skip.test(x))||['토벌전 ▶','결과 보기','확인','닫기','다음 ▶','다음','계속하기','나중에 정하기'].find(x=>box.names.includes(x))||box.names.find(x=>/시작한다$/.test(x));
    if(!label)break;
    await press(prefix+':'+sub,label);await p.waitForTimeout(70);
   }
 };
 try{
   const file=path.join(fixtures,label+'.json');let source=label==='final'?null:fs.readFileSync(file,'utf8');
   if(source){const val=JSON.parse(source);source=val['pixel-guild-save-v4']||source;}
   await p.addInitScript(([k,raw])=>{
    if(!sessionStorage.getItem('q129-start')){if(raw)localStorage.setItem(k,raw);sessionStorage.setItem('q129-start','1');localStorage.setItem('pixel-guild-bgm','{"on":false}');localStorage.setItem('pixel-guild-battle-view','sym');}
   },[K,source]);
   await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
   await p.evaluate(()=>document.fonts.ready);
   audit.start=await p.evaluate(()=>({day:Game.state.day,scout:!!Game.state.scoutRule,missions:Game.state.missions.length,contractN:Game.state.contracts.length}));
   await drain('initial');
   if(label==='final'){
    if(await press('test tool','시험',p)&&await press('endgame preset','결전 직전 저장 불러오기')){
      await p.waitForTimeout(420);await press('preset confirm','확인');await p.waitForFunction(()=>Game.state.day>150);
    }
    if(await go('contracts')){
      const q=await p.evaluate(()=>Game.state.contracts.find(x=>x.final)?.id||null);
      const l=q?p.locator('[data-fkey="dispatch-'+q+'"]'):null;
      if(l&&await fallback(l)){
       await measure('final-dispatch');const first=M.locator('.pick[data-fkey^="co-"][aria-checked=false]:not([aria-disabled=true])').first();for(let i=0;i<4&&await first.isVisible();i++)await act(first);
       await measure('final-dispatch-selected');await press('final dispatch','출격!');await p.waitForTimeout(420);
       for(let i=0;i<12&&!await p.evaluate(()=>!!Game.state.over);i++){await drain('final-return');if(await M.isVisible())break;
         if(!await p.evaluate(()=>Game.state.missions.some(m=>m.contract.final)))break;
         await p.waitForTimeout(245);await press('advance final',p.locator('#next-day'));await p.waitForTimeout(180);
       }
       await drain('final-return');
      }
    }
   }else if(!label.endsWith('returns')){
    await measure('hud');
    for(const name of ['companies','contracts','map','factions','recruit','shop','facilities','history','log']){
     if(!await go(name))continue;
     await measure(name);
     if(name==='recruit'){
       const cap=p.locator('.cap-fold > summary').first();if(await cap.isVisible()&&!await cap.evaluate(e=>e.parentElement.open))await act(cap);
       await measure('captain-cards');
       const capBtn=p.locator('.cap-card button').filter({hasText:/상세|이야기|기술/}).first();if(await capBtn.isVisible()&&await fallback(capBtn)){await measure('captain-details');await close();}
       if(await press('staff description',p.locator('.staff-card button').filter({hasText:/정보|설명|자세히/}).first(),p)){await measure('staff-description');await close();}
     }
     if(name==='contracts'){
       const l=p.locator('button[data-fkey^="dispatch-"]:enabled').first();
       if(await l.isVisible()&&await fallback(l)){await measure('dispatch');await close();}
     }
     if(name==='companies'){
       const mercs=p.locator('.mrow[data-fkey^="merc-"]');
       const order=await mercs.evaluateAll(els=>els.map((e,i)=>[i,Number(e.dataset.fkey.slice(5))]).filter(([i,id])=>{let m=Game.state.mercs.find(x=>x.id===id);return m&&m.status!=='quest';}).sort((x,y)=>{const a=Game.state.mercs.find(m=>m.id===x[1]),b=Game.state.mercs.find(m=>m.id===y[1]);return (Game.isCaptain(a)||a.companyId==null)-(Game.isCaptain(b)||b.companyId==null);}).slice(0,3));
       for(const [j,[i,id]] of order.entries()){
        const l=mercs.nth(i);if(!await fallback(l))continue;
        await measure('merc-detail-'+j);
        if(await press('merc equipment','장비')){await measure('equipment-'+j);await press('back','뒤로');}
        if(await press('merc transfer','이동')){await measure('transfer-'+j);await close();await fallback(l);}
        if(j===0&&await press('promotion',/^(직업 계통|승급|최상급 승급)$/)){await measure('promotion');await press('back','뒤로');}
        await close();
       }
       if(await press('company create','용병단 창설',p)){await measure('company-create');await close();}
     }
     if(name==='map'){
       const ls=p.locator('#map-region');if(await ls.isVisible())await measure('map-open');
     }
     if(name==='factions'){
       const ls=p.locator('details > summary').filter({hasText:/작은 세력/}).first();if(await ls.isVisible()&&!await ls.evaluate(e=>e.parentElement.open)){await act(ls);await measure('factions-minor');}
     }
    }
    if(await press('menu','메뉴',p)){
     await measure('menu');const folds=M.locator('details > summary');
     for(let i=0;i<await folds.count();i++){
      const l=folds.nth(i);if(!await l.isVisible()||await l.evaluate(e=>e.parentElement.open))continue;try{await act(l);}catch{}
     }
     await measure('help');await close();
    }
    if(!await M.isVisible()&&!await p.evaluate(()=>Game.state.missions.length||Game.state.over)&&await go('contracts')){
      const l=p.locator('button[data-fkey^="dispatch-"]:enabled').first();
      if(await l.isVisible()&&await fallback(l)){
        const first=M.locator('.pick[data-fkey^="co-"][aria-checked=false]:not([aria-disabled=true])').first();
        if(!(await key('출격!').isEnabled())&&await first.isVisible())await act(first);
        await measure('dispatch-selected');if(!await press('sample mission dispatch','출격!'))await close();
      }
    }
    for(let i=0;i<5&&!await p.evaluate(()=>!!Game.state.over);i++){
      if(await M.isVisible())await drain('day');
      if(await M.isVisible()||!await press('turn',p.locator('#next-day')))break;
      await p.waitForTimeout(215);await drain('day');
    }
   }
   audit.end=await p.evaluate(()=>({day:Game.state.day,over:Game.state.over,missions:Game.state.missions.length}));
 }catch(e){audit.fatal=String(e?.stack||e);}
 finally{flush();await ctx.close();}
 console.log(JSON.stringify({label,width,samples:audit.samples.length,measured:audit.samples.reduce((n,x)=>n+x.n,0),flags:audit.samples.reduce((n,x)=>n+x.raw.length,0),shots:audit.shots.length,failed:audit.steps.filter(x=>x[1]===false&&x.length>2).length,errors:audit.errors,http:audit.http?.length,fatal:audit.fatal}));
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.QA_CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const cases=(modeArg||'basic-D20,scout-D20,basic-D120,scout-D120,basic-D300,scout-D300,basic-returns,scout-returns,final').split(',');
 const widths=(widthArg||'320,360,390,1280').split(',').map(Number);
 try{const jobs=widths.flatMap(w=>cases.map(l=>[l,w]));let j=0;await Promise.all(Array.from({length:Math.min(4,jobs.length)},async()=>{while(j<jobs.length)await scenario(browser,...jobs[j++]);}));}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
} else throw Error("Expected operation: fixtures or scan");
