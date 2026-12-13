#!/usr/bin/env node
'use strict';
// node Q127-keyboard-a11y.cjs URL OUT [desktop|mobile|final|story] [optional native save]
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url,out,mode='desktop',fixture]=process.argv.slice(2),K='pixel-guild-save-v4';
const width=mode.startsWith('mobile')?390:1280,isMobile=width===390,pin='d70cf9418ed27c483845720b2be721eb2746316a';
fs.mkdirSync(out,{recursive:true});
const sleep=(n)=>new Promise(r=>setTimeout(r,n));
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
try{
 const c=await b.newContext({viewport:{width,height:isMobile?844:934},hasTouch:isMobile,isMobile});const p=await c.newPage();
 const d={mode,width,pin,events:[],issues:[],days:[],log:[],audits:{},errors:[],http:[],traps:[],focus:[],keys:0,goals:{}};
 const json=()=>fs.writeFileSync(path.join(out,mode+'.json'),JSON.stringify(d,null,2));
 const trace=(e,x)=>{d.events.push([e,x]);json();};
 p.on('pageerror',e=>d.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!d.http.some(x=>x[1]===r.url()))d.http.push([r.status(),r.url()]);});
 await c.addInitScript(([k,raw])=>{
  localStorage.setItem('pixel-guild-bgm','{"on":false}');localStorage.setItem('pixel-guild-battle-view','sym');
  if(raw&&!sessionStorage.q127seed){localStorage.setItem(k,raw);sessionStorage.q127seed='1';}
  if(!sessionStorage.q127rng)sessionStorage.q127rng=246147;
  let v=+sessionStorage.q127rng;Math.random=()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;sessionStorage.q127rng=String(v);return v/4294967296};
  window.q127inputs=[];document.addEventListener('pointerdown',e=>window.q127inputs.push([e.pointerType,e.isTrusted]),true);
 },[K,fixture?fs.readFileSync(fixture,'utf8'):null]);
 const cd=await c.newCDPSession(p);await cd.send('Accessibility.enable');
 const M='#modal:not(.hidden) .modal-body',P='#panel';
 const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
 const state=()=>p.evaluate(()=>{
  const g=Game,s=g.state;return{day:s.day,gold:s.gold,over:s.over,rank:g.rank().name,rep:s.rep,
   pace:s.paceRule,scout:s.scoutRule,flags:[s.chosenStarter||null,s.stats?.completed||0],m:s.mercs.map(x=>[x.id,x.name,x.status,x.companyId??null,x.injury||0,Object.values(x.equip||{}).map(y=>y?.id||null)]),
   r:(s.recruits||[]).map(x=>[x.id,x.name]),missions:s.missions.map(x=>[x.id,x.contract?.title,x.returnDay]),pending:s.pendingReports.length,
   caps:Object.entries(s.captains||{}).filter(([k,x])=>x.status==='pursuing'||x.rumor!=null||x.tAt!=null).map(([k,x])=>[k,x.status,x.loc||null,x.rumor??null,x.tAt??null])};
 });
 const press=async k=>{d.keys++;await p.keyboard.press(k);};
 const active=()=>p.evaluate(()=>{
  const x=document.activeElement, r=x?.getBoundingClientRect(), cs=x?getComputedStyle(x):null, mb=document.querySelector('#modal:not(.hidden) .modal-body');
  const hit=x&&r?.width&&r?.height?document.elementFromPoint(Math.max(0,Math.min(innerWidth-1,r.x+r.width/2)),Math.max(0,Math.min(innerHeight-1,r.y+r.height/2))):null;
  return {tag:x?.tagName||null,id:x?.id||null,f:x?.dataset?.fkey||null,t:(x?.getAttribute('aria-label')||x?.textContent||'').trim().slice(0,128),
   focusVisible:!!x?.matches(':focus-visible'),outline:cs&&[cs.outlineStyle,cs.outlineWidth,cs.outlineColor],r:r&&[r.x,r.y,r.width,r.height],inModal:!!(mb&&mb.contains(x)),cover:!!hit&&!(hit===x||x.contains(hit)),hit:hit?.className?.toString().slice(0,80)||null,tab:x?.dataset.tab||null};
 });
 async function shot(name){const f=path.join(out,mode+'-'+width+'-'+name+'.jpg');await p.screenshot({path:f,type:'jpeg',quality:70,timeout:8500}).catch(()=>{});if(fs.existsSync(f)&&fs.statSync(f).size>=500000){await p.screenshot({path:f,type:'jpeg',quality:51,timeout:8500}).catch(()=>{});if(fs.statSync(f).size>=500000)fs.unlinkSync(f);}}
 // AX names come from Chromium's computed accessibility tree, not DOM text. ariaSnapshot is saved as additional Playwright evidence.
 async function audit(key,scope=null){
  if(d.audits[key])return;
  const has=await p.locator(M).count()>0;
  const sc=scope||(has?M:'body');
  const tree=await cd.send('Accessibility.getFullAXTree');const ax=tree.nodes.filter(x=>!x.ignored);
  const root=has?ax.find(x=>x.role?.value==='dialog'):ax.find(x=>x.role?.value==='RootWebArea');
  const ids=new Set();if(root){const by=new Map(ax.map(x=>[x.nodeId,x]));const visit=x=>{if(!x||ids.has(x.nodeId))return;ids.add(x.nodeId);for(const id of x.childIds||[])visit(by.get(id));};visit(root);}
  // Some Chrome nodes have ignored grouping parents; walk ancestry as a second way of keeping the dialog subset.
  const byAll=new Map(tree.nodes.map(x=>[x.nodeId,x]));
  const inScope=x=>{if(!has)return true;if(!root)return false;for(let y=x; y; y=byAll.get(y.parentId)){if(y.nodeId===root.nodeId)return true;}return ids.has(x.nodeId);};
  const R=/^(button|link|checkbox|radio|tab|textbox|searchbox|combobox|slider|spinbutton|switch|menuitem|option|treeitem|listbox|DisclosureTriangle)$/i;
  const props=x=>Object.fromEntries((x.properties||[]).filter(t=>['pressed','checked','disabled','selected','expanded','focused','focusable','live','atomic','level','hasPopup','current','controls','description'].includes(t.name)).map(t=>[t.name,t.value?.value??t.value?.relatedNodes?.map(x=>x.idref)]));
  const zn=ax.filter(x=>inScope(x)&&R.test(x.role?.value||'')).map(x=>({r:x.role.value,n:typeof x.name?.value==='string'?x.name.value:'',d:x.description?.value||null,v:props(x),id:x.backendDOMNodeId??null}));
  const blanks=zn.filter(q=>!norm(q.n));const sam={};for(const z of zn){const k=z.r+'|'+norm(z.n);if(!sam[k])sam[k]=[];sam[k].push(z);}
  const dup=Object.fromEntries(Object.entries(sam).filter(([k,v])=>v.length>1).map(([k,v])=>[k,{n:v.length,desc:[...new Set(v.map(x=>x.d||''))],disabled:v.filter(x=>x.v.disabled).length}]));
  const apps=ax.filter(x=>inScope(x)&&['heading','dialog','navigation','main','table','grid','list','listitem','row','columnheader','status','alert','log','img'].includes(x.role?.value)).map(x=>[x.role.value,x.name?.value||'',props(x)]);
  const imageControls=await p.locator(sc).evaluate(node=>[...node.querySelectorAll('button, [role=button], [role=checkbox], a[href], input,select')].filter(x=>x.getClientRects().length&&!(x.innerText||'').trim()).slice(0,40).map(x=>[x.tagName,x.id,x.className?.toString().slice(0,110),x.getAttribute('aria-label'),x.title,x.type,x.getAttribute('aria-pressed'),x.getAttribute('aria-expanded')]));
  const dom=await p.evaluate(()=>{
   const f=document.activeElement,m=document.querySelector('#modal:not(.hidden) .modal-body'),t=document.querySelector('#toast'),ticker=document.querySelector('#ticker'), act=document.querySelector('.tab.active');
   return {pane:document.querySelector('#panel h2')?.textContent,modal:m&&[m.getAttribute('aria-labelledby'),m.getAttribute('aria-label'),m.getAttribute('aria-modal')],
    active:act&&[act.dataset.tab,act.getAttribute('aria-selected'),act.getAttribute('aria-pressed'),act.getAttribute('aria-current')],
    toast:t&&[t.getAttribute('role'),t.getAttribute('aria-live'),t.classList.contains('show'),t.textContent],
    ticker:ticker&&[ticker.getAttribute('role'),ticker.getAttribute('aria-live')],focus:f&&[f.tagName,f.id,f.getAttribute('data-fkey')]};
  });
  const yt=await p.locator(sc).ariaSnapshot().catch(e=>'ariaSnapshot error '+e.message);
  fs.writeFileSync(path.join(out,mode+'-'+key+'.ax.yaml'),yt);
  d.audits[key]={n:zn.length,blanks,dup,dom,imageControls,apps,selectedControls:zn.filter(z=>/(전투|배속|그림|기호|기술|표시|머리|증축|조건|필터|닫기|확인|다음|영지 찾기|정산)/.test(z.n)).slice(0,50)};
  json();
 }
 // Desktop input below uses page.keyboard only; query/evaluate reads focus and data, never focuses or activates directly.
 async function reach(sel,opts={}){
  const info=()=>p.evaluate(({sel,scope})=>{
   const mb=document.querySelector('#modal:not(.hidden) .modal-body'),base=scope?document.querySelector(scope):mb||document;
   const target=base&&[...base.querySelectorAll(sel)].find(x=>x.getClientRects().length&&!x.disabled&&x.getAttribute('aria-disabled')!=='true');
   if(!target)return{found:false,modal:!!mb};
   if(document.activeElement===target)return{found:true,yes:true};
   const lis=[...base.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex],[contenteditable=true]')].filter(x=>x.getClientRects().length&&!x.disabled&&x.tabIndex>=0&&x.getAttribute('aria-disabled')!=='true');
   const a=lis.indexOf(document.activeElement),b=lis.indexOf(target);
   return {found:true,a,b,n:lis.length,text:(target.getAttribute('aria-label')||target.textContent||'').trim().slice(0,140),modal:!!mb};
  },{sel,scope:opts.scope||null});
  const q=await info();if(!q.found)return{ok:false,why:'missing'};
  if(q.yes)return{ok:true,steps:0,active:await active()};
  const reverse=opts.direction==='back'||opts.direction===undefined&&q.a>=0&&q.b>=0&&(q.a-q.b+q.n)%q.n+((q.modal)?0:1)<(q.b-q.a+q.n)%q.n;
  for(let i=0;i<Math.min(opts.limit||110,(q.n||100)+10);i++){
   await press(reverse?'Shift+Tab':'Tab');
   const r=await info();if(r.yes)return{ok:true,steps:i+1,active:await active()};if(!r.found)return{ok:false,why:'lost target'};
  }
  return{ok:false,why:'not reachable',q,active:await active()};
 }
 async function bySelector(sel,opts={}){
  if(isMobile){const x=p.locator(sel).filter({visible:true}).first();if(!await x.count()||!await x.isEnabled())return{ok:false,why:'missing'};await x.tap({timeout:6500});return{ok:true};}
  const f=await reach(sel,opts);if(!f.ok)return f;
  await press(opts.key||'Enter');if(opts.settle)await sleep(opts.settle);
  return f;
 }
 const mark=async (selector,index=0)=>p.evaluate(([sel,index])=>{
  const x=[...document.querySelectorAll(sel)].filter(x=>x.getClientRects().length&&!x.disabled&&x.getAttribute('aria-disabled')!=='true')[index];
  if(!x)return null;return x.getAttribute('data-fkey')||null;
 },[selector,index]);
 async function getTextTarget(re,scope=null,choice=0){
  return p.evaluate(([re,flags,scope,choice])=>{
   const box=(scope&&document.querySelector(scope))||document.querySelector('#modal:not(.hidden) .modal-body')||document;
   const all=[...box.querySelectorAll('button,a[href],summary,[role=button]')];
   const r=new RegExp(re,flags);
   const x=all.filter(e=>e.getClientRects().length&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&r.test((e.innerText||e.textContent||'').replace(/\s+/g,' ').trim()))[choice];
   if(!x)return null;
   if(x.id)return '#'+CSS.escape(x.id);
   if(x.dataset.fkey)return '[data-fkey="'+CSS.escape(x.dataset.fkey)+'"]';
   const parts=[];for(let n=x;n&&n!==document.body;n=n.parentElement){const p=n.parentElement;if(!p)break;parts.unshift(n.tagName.toLowerCase()+':nth-child('+(1+[...p.children].indexOf(n))+')');if(n.id){parts[0]='#'+CSS.escape(n.id);break;}}
   return (parts[0]?.startsWith('#')?'':'body > ')+parts.join(' > ');
  },[re.source,re.flags,scope,choice]);
 }
 const byText=async (r,o={})=>{const s=await getTextTarget(r,o.scope,o.choice||0);return s?bySelector(s,o):{ok:false,why:'no matching name',r:r.source};};
 const tab=async k=>bySelector('.tab[data-tab="'+k+'"]',{key:'Enter'});
 const gameLogs=async()=>p.evaluate(()=>Game.state.log.slice(0,10).map(x=>[x.day,x.text||x.msg]));
 async function focusProbe(label){
  if(isMobile||!await p.locator(M).count())return;
  const start=await active();d.focus.push([label,'opened',start]);
  if(!start.inModal)d.issues.push(['focus outside opened modal',label,start]);
  const controls=await p.locator(M).evaluate(x=>[...x.querySelectorAll('button, a[href], input, select,textarea,summary,[tabindex]')].filter(t=>t.tabIndex>=0&&t.getClientRects().length&&!t.disabled).length);
  // Two wrap-through directions: Enter/Space is deliberately not used while measuring the trap.
  let leak=0,notVisible=0;const seq=[];
  for(let j=0;j<Math.min(controls+2,16);j++){
   await press('Tab');const z=await active();
   seq.push([z.f||z.id||z.t,z.inModal,z.focusVisible,z.outline,z.cover]);if(!z.inModal)leak++;if(!z.focusVisible)notVisible++;
  }
  await press('Shift+Tab');const last=await active();if(!last.inModal)leak++;
  d.traps.push({label,controls,leak,notVisible,seq,last});if(leak)d.issues.push(['tab escaped modal',label,leak]);
 }
 const modalRead=()=>p.evaluate(()=>{
  const m=document.querySelector('#modal:not(.hidden) .modal-body'),sl=Game.state.reportSlot;if(!m)return null;
  const n=m.getAttribute('aria-labelledby'),h=(n&&document.getElementById(n)?.textContent)||m.getAttribute('aria-label')||null;
  return{head:h,text:m.innerText.slice(0,800),key:sl?.item?.special||sl?.item?.quest?.title||null,stage:sl?.stage||null,part:sl?.part??sl?.finalPart??null,buttons:[...m.querySelectorAll('button')].filter(x=>x.getClientRects().length&&!x.disabled).map(x=>x.innerText.trim()),day:Game.state.day,over:Game.state.over,sticky:document.querySelector('#modal').dataset.sticky==='1'};
 });
 async function drain(tag){
  for(let j=0;j<60;j++){
   const m=await modalRead();if(!m)return;
   if(m.over&&['ending','destroyed','bankrupt'].includes(m.key)&&!m.buttons.some(x=>/^(확인|다음 ▶|결과 보기)/.test(x)))return;
   const one=m.buttons.find(x=>/^(결과 보기|이 전투 건너뛰기) ▶▶$/.test(x)), any=m.buttons.find(x=>x==='모두 건너뛰기'), gather=m.text.startsWith('토벌대 집결');
   const t=m.key==='starter'?'starter':one?(m.key?.includes('최종 결전')?'final-symbol-battle':'symbol-battle'):gather?'gather':m.key==='dialog'?'story-dialog':m.key==='news'?'news':m.key==='grace'?'grace':m.key==='ending'?'ending':m.head?.includes('귀환 보고')?'combined-return':m.stage==='report'||m.key?.includes('의뢰')?'return-report':'notice';
   if(!d.audits[t]){
    await audit(t);
    if(['starter','symbol-battle','final-symbol-battle','return-report','story-dialog','gather'].includes(t)){await focusProbe(t);if(!isMobile)await shot(t);}
   }
   if(m.key==='starter'){
    const key=await byText(/시작한다$/, {scope:M,key:'Space'});trace('starter-selected',key);if(!key.ok)throw Error('start captain not reachable');d.goals.starter=await state();continue;
   }
   if(one){
    if(!d.goals.battle){d.goals.battle=m;const speed=await byText(/^속도 ×1$/, {scope:M,key:'Space'});trace('keyboard-battle-speed',speed);}
    if(!d.goals.glyph&&await p.locator(M+' .battle').count()){const beforeLegend=await p.locator(M+' .sym-legend').getAttribute('open').catch(()=>null);
      const gl=await bySelector(M+' .sym-legend > summary',{scope:M,key:'Space'});
      if(gl.ok){const afterLegend=await p.locator(M+' .sym-legend').getAttribute('open').catch(()=>null);d.goals.glyph={beforeOpen:beforeLegend!=null,afterOpen:afterLegend!=null,key:'Space',focus:await active()};await audit('symbol-legend-changed');}
      else {d.goals.glyphAttempt=gl;d.issues.push(['native summary omitted by dialog tab loop','battle legend',gl]);}}
    const chosen=(mode==='final'||mode==='mobile-final')?one:(any||one);
    const q=await byText(new RegExp('^'+chosen.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'$'),{scope:M,key:'Enter'}); if(!q.ok)throw Error('battle action unreachable '+JSON.stringify(q));
    d.goals.skip=true; if(!d.goals['first-return-day'])d.goals['first-return-day']=m.day; await sleep(85);continue;
   }
   if(gather){
    d.goals.gather=m.day;const q=await byText(/^(토벌전 ▶|결과 보기)$/, {scope:M});if(!q.ok)throw Error('gather action');continue;
   }
   if(m.key==='payleave'||m.key==='grace'||m.text.includes('정산'))d.goals.payModal=m.day;
   if(m.key==='dialog'&&/소문|영입|찾아/.test(m.text)){d.goals.storyModal=m.day; await audit('captain-story');}
   if(m.stage==='report'||/귀환 보고|성공|대성공|실패|완수/.test(m.head||'')||t==='combined-return'){d.goals.return=m.day; if(m.key?.includes('최종 결전')){d.goals.finalReport=m.day;await audit('final-report');}}
   let exact=['결과 보기','토벌전 ▶','확인','다음 ▶','다음','계속하기','닫기','나중에 정하기'].find(x=>m.buttons.includes(x));
   exact??=m.buttons.find(x=>/맞이하기|시험을 받|받아들인다|수락|더 듣/.test(x));
   if(!exact&&!m.sticky){if(!isMobile){await press('Escape');continue;}exact=m.buttons.find(x=>x.includes('취소'));}
   exact??=m.buttons.find(x=>x&&!/^(새 게임|취소|아니오|뒤로|그림 보기|기호 보기|속도|다시 보기|전투 보기|지도에서)/.test(x));
   if(!exact)return;
   const rr=await byText(new RegExp('^'+exact.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'$'),{scope:M});
   if(!rr.ok){d.issues.push(['unreachable report action',tag,m,rr]);throw Error('unreachable report '+exact);}
   if(m.key==='dialog'&&/영입|소문/.test(m.text))trace('captain-story-button',{m,rr});
   await sleep(35);
  }
  throw Error('modal loop');
 }
 async function useTab(k){
  const f=await tab(k);
  if(!f.ok){d.issues.push(['tab unreachable',k,f]);return false;}
  return true;
 }
 async function turn(){
  const s=await state();if(s.over)return false;
  let n=await bySelector('#next-day',{key:'Enter'});
  if(n.ok){let a=await state();if(a.day===s.day&&!a.over){await sleep(365);n=await bySelector('#next-day',{key:'Enter'});a=await state();d.focus.push(['next-retry',s.day,n]);}
   if(a.day!==s.day+1&&!a.over){d.issues.push(['next day blocked',s.day,n,await active()]);return false;}
   if(a.day>s.day+1)d.issues.push(['two days on one keyboard action',s.day,a.day]);
   d.days.push([s.day,a.day,a.gold,a.missions.length]);if(a.day%7===1&&!d.goals.pay)d.goals.pay=[a.day,await gameLogs()];return true;
  }
  d.issues.push(['next day button unreachable',s.day,n]);return false;
 }
 async function boardAndDispatch(finalOnly=false,first=false){
  if(!await useTab('contracts'))return false;
  const probe=await p.evaluate(finalOnly=>{
   const g=Game,s=g.state,buttons=[...document.querySelectorAll('#panel button[data-fkey^="dispatch-"],#panel button[data-fkey^="kings-"]')].filter(x=>!x.disabled);
   const a=g.ownCompanies().filter(c=>!c.missionId).map(c=>[c,g.availableMembers(c).filter(m=>m.fatigue<80)]);
   if(!a.some(x=>x[1].length))return null;
   const rr=buttons.map(b=>{
    const id=Number(b.dataset.fkey.split('-').at(-1)),q=s.contracts.find(c=>c.id===id);
    if(!q||finalOnly&&!q.final||!finalOnly&&(q.final||q.boss||q.story||q.campaign?.twCap))return null;
    const best=a.filter(x=>x[1].length).sort((x,y)=>y[1].length-x[1].length)[0];
    return {id,key:b.dataset.fkey,q:q.title,final:!!q.final,score:best[1].length/q.size*8-q.days*2-q.level*1.6+(q.capStory?16:0),need:q.size,pick:best[0].id};
   }).filter(Boolean).sort((x,y)=>y.score-x.score);
   return rr[0]||null;
  },finalOnly);
  if(!probe)return false;
  const before=(await state()).missions.length,open=await bySelector('[data-fkey="'+probe.key+'"]');
  if(!open.ok){d.issues.push(['contract opener not reachable',probe,open]);return false;}
  await audit(finalOnly?'final-dispatch':first?'first-dispatch':'dispatch');
  if(first||finalOnly){await focusProbe(finalOnly?'final-dispatch':'first-dispatch');if(!isMobile)await shot(finalOnly?'final-dispatch':'first-dispatch');}
  const pick=M+' .pick[data-fkey="co-'+probe.pick+'"]';
  let tests=0;
  if(await p.locator(pick).count()&&await p.locator(pick).getAttribute('aria-checked')!=='true'){
   let z;
   const roving=!isMobile&&await p.locator(pick).getAttribute('role')==='radio'&&await p.locator(pick).getAttribute('tabindex')==='-1';
   if(roving){
    z=await reach(M+' .pick[role=radio][tabindex="0"]');
    if(z.ok){const from=await active(),dest='co-'+probe.pick;for(let i=0;i<8;i++){if((await active()).f===dest)break;await press('ArrowRight');}const to=await active();d.goals.radioArrows=[from.f,to.f,dest];if(to.f!==dest)await press('Space');}
   }else z=await bySelector(pick,{key:'Space'});
   if(!z.ok&&first)d.issues.push(['company choice unreachable',z]);
   // First ordinary dispatch uses the real radio's arrows, then returns to the chosen control.
   if(first&&!isMobile&&z.ok){
    const bef=await active();await press('ArrowRight');const aft=await active();d.focus.push(['company arrow',bef,aft]);
    if(aft.f&&bef.f!==aft.f){await press('ArrowLeft');}
   }
  }
  if(finalOnly){
   for(const key of await p.locator(M+' .pick[data-fkey^="co-"]').evaluateAll(all=>all.filter(x=>x.getAttribute('aria-disabled')!=='true').map(x=>x.dataset.fkey))){
    if(tests++>=4)break;
    const l=M+' [data-fkey="'+key+'"]';if(await p.locator(l).getAttribute('aria-checked')!=='true')await bySelector(l,{key:'Space'});
   }
  }
  const ok=await byText(/^출격!$/, {scope:M,key:'Enter'});
  const after=await state(),okWrite=after.missions.length>before;
  if(!ok.ok||!okWrite){
   d.issues.push(['dispatch unverified',safeguard(finalOnly),probe,ok,await modalRead()]);
   if(await p.locator(M).count()){if(!isMobile)await press('Escape');else await byText(/^취소$/, {scope:M});}
   return false;
  }
  if(first)d.goals.firstDispatch=[probe,after.missions];if(finalOnly)d.goals.finalDispatch=[probe,after.missions];
  if(probe.q&&/영입 의뢰/.test(probe.q))d.goals.storyDispatch=[after.day,probe.q];
  return true;
 }
 function safeguard(x){return x?'final':'ordinary';}
 async function inspectTabs(){
  for(const k of ['companies','contracts','map','factions','recruit','shop','facilities','history','log']){
   if(await useTab(k))await audit('tab-'+k);
  }
  if(await bySelector('#menu-btn').then(x=>x.ok)){
   await audit('menu');await focusProbe('menu');
   if(!isMobile){await press('Escape');d.focus.push(['menu escape',await active(),await modalRead()]);}else await byText(/^닫기$/,{scope:M});
  }
 }
 async function management(name){
  await drain('management');
  if(name==='upgrade'){
   if(!await useTab('facilities'))return false;
   const b=await state(),z=await p.evaluate(()=>Object.entries(Game.state.facilities).find(([k,lv])=>lv<FACILITIES[k].max&&Game.state.gold>=Game.facilityCost(k))?.[0]||null);
   if(!z)return false;
   const levels=()=>p.evaluate(()=>({...Game.state.facilities}));const before=await levels();
   const r=await bySelector('.facility[data-fac="'+z+'"] button[title*="증축"]');const after=await levels(),a=await state();
   await audit('facilities-after-upgrade');trace('upgrade',{r,z,b:b.gold,a:a.gold,before,after});
   if(r.ok&&after[z]===before[z]+1){d.goals.upgrade=[b.day,z,b.gold,a.gold];return true;}return false;
  }
  if(name==='hire'){
   if(!await useTab('recruit'))return false;
   const b=await state();
   let rr=await byText(/\d[\d,]* 신병$/, {scope:P});
   if(!rr.ok)rr=await byText(/\d[\d,]* (영입|고용)$/, {scope:P});
   const a=await state();trace('hire',{b:b.m.length,a:a.m.length,rr});
   if(rr.ok&&a.m.length>b.m.length){
     d.goals.hire=[b.day,b.gold,a.gold,b.m.length,a.m.length];await audit('hire-reserve-nudge');return true;
   }
   return false;
  }
  if(name==='buy'){
   if(!await useTab('shop'))return false;
   const r=p.locator('#panel .item-row').filter({has:p.locator('.tier-text-0,.tier-text-1,.tier-text-2,.tier-text-3,.tier-text-4,.tier-text-5')});
   const items=await r.count();if(!items)return false;
   const before=await p.evaluate(()=>[...Game.state.inventory.map(x=>x.id)]);
   const sel='#panel .item-row:not(:first-child)'; // selection by named genuine equipment offer, not the healing-herb item
   const cand=await p.evaluate(()=>[...document.querySelectorAll('#panel .item-row')].find(x=>x.querySelector('.item-name')?.textContent!=='치료 약초'&&[...x.querySelectorAll('button')].some(b=>!b.disabled&&b.textContent.includes('구입')))?.querySelector('.item-name')?.textContent);
   if(!cand)return false;
   const target=await p.evaluate(n=>{
    const rows=[...document.querySelectorAll('#panel .item-row')];
    const item=rows.find(x=>x.querySelector('.item-name')?.textContent===n&&[...x.querySelectorAll('button')].some(b=>!b.disabled&&b.textContent.includes('구입')));
    if(!item)return null;const p=item.parentElement;return '#panel > :nth-child('+(1+[...p.parentElement.children].indexOf(p))+') > :nth-child('+(1+[...p.children].indexOf(item))+') button';
   },cand);
   const b=await state(),x=target?await bySelector(target):{ok:false};const after=await p.evaluate(()=>Game.state.inventory.map(i=>[i.id,i.name,i.slot]));
   const found=after.find(x=>!before.includes(x[0]));trace('purchase',{x,cand,b:b.gold,after:found||null});
   if(x.ok&&found){d.goals.buy=[b.day,found];return true;}return false;
  }
  if(name==='equip'){
   if(!await useTab('companies'))return false;
   const pick=await p.evaluate(()=>{
    const s=Game.state;const item=s.inventory[0];if(!item)return null;
    const m=s.mercs.find(x=>x.status!=='quest'&&x.companyId!=null&&!x.equip[item.slot]&&document.querySelector('[data-fkey="merc-'+x.id+'"]'))||s.mercs.find(x=>x.status!=='quest'&&document.querySelector('[data-fkey="merc-'+x.id+'"]'));
    return m?[m.id,item.id,item.name,item.slot]:null;
   });
   if(!pick)return false;
   const z=await bySelector('[data-fkey="merc-'+pick[0]+'"]');if(!z.ok)return false;
   await audit('merc-detail');await focusProbe('merc-detail');
   const eq=await byText(/^장비$/, {scope:M});if(!eq.ok){await drain('merc detail');return false;}
   await audit('equip');await focusProbe('equip');
   const r=await byText(/^장착$/, {scope:M,key:'Enter'}),v=await p.evaluate(id=>Object.values(Game.state.mercs.find(x=>x.id===id).equip).map(i=>i?.id||0),pick[0]);trace('equip',{r,pick,v});
   if(r.ok&&v.some(i=>i===pick[1]))d.goals.equip=[(await state()).day,pick,v];
   if(!isMobile){await press('Escape');d.focus.push(['equip escape',await active(),await modalRead()]);}
   else await byText(/^뒤로$/,{scope:M});
   return !!d.goals.equip;
  }
 }
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:22000});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
 d.start=await state();trace('start',d.start);
 if(mode==='desktop'){
  const beginning=await modalRead();if(beginning){await audit('starter');await focusProbe('starter');await press('Escape');d.focus.push(['starter sticky escape',await active(),(await modalRead())?.sticky]);await shot('starter');}
  await drain('start');
  const first=await bySelector('#first-contract',{key:'Enter'});if(!first.ok){await sleep(365);const r=await bySelector('#first-contract');trace('first-contract retry',r);}else trace('first contract link',first);
  await boardAndDispatch(false,true);await inspectTabs();
  for(let i=0;i<68;i++){
   await drain('loop');const s=await state();if(s.over||s.day>=60)break;
   // Management milestones after the first natural mission; resources and mercs are solely from keyboard play.
   if(s.day>=4&&!d.goals.upgrade&&s.gold>=480)await management('upgrade');
   if(s.day>=5&&!d.goals.hire&&s.gold>=300)await management('hire');
   if(s.day>=8&&!d.goals.buy&&s.gold>=300)await management('buy');
   if(d.goals.buy&&!d.goals.equip)await management('equip');
   await drain('management followup');
   if(s.day>=12&&!d.goals.payHint){if(await useTab('companies')){
      const q=await bySelector('.hud-stat > .tip-q[aria-label^="정산 예정"]',{key:'Space'});if(q.ok){await audit('settlement-tip');const prev=await active();await press('Escape');d.focus.push(['tip escape',prev,await active()]);d.goals.payHint=true;}
   }}
   if(s.missions.length<2)await boardAndDispatch();
   if(!await turn())break;
   if(i%5===0)trace('progress',await state());
  }
  await drain('D60');
 }else if(mode==='final'){
  await drain('start');
  // The official tester loads the game's late-state preset through the same keyboard interaction.
  const test=await byText(/^시험$/);trace('playtest tool',test);
  if(test.ok){await audit('playtest-tools');const r=await byText(/결전 직전 저장 불러오기/,{scope:M});trace('load official endgame preset',r);if(r.ok){await audit('playtest-confirm');await sleep(380);const y=await byText(/^확인$/,{scope:M});trace('confirm official endgame preset',y);if(y.ok){await p.waitForFunction(()=>Game.state.day>150,{},{timeout:9000});await audit('preset-toast');}}}
  await drain('preset');for(let i=0;i<4;i++){if(await boardAndDispatch(true))break;await drain('wait free companies');if(!await turn())break;await drain('post wait');}
  if(d.goals.finalDispatch)for(let i=0;i<9;i++){await drain('final battle');if((await state()).over)break;const m=(await state()).missions;if(!m.some(x=>/최종 결전/.test(x[1]||'')))break;if(!await turn())break;}
  await drain('final done');
 }else if(mode.startsWith('story')){
  await drain('story fixture');
  if(await useTab('recruit')){
   const a=await bySelector('.cap-fold summary',{key:'Space'});trace('captain roster expanded',a);await audit('captain-roster');
   const z=await byText(/조건에 맞는 의뢰 보기/,{scope:P});trace('captain trial link',z);if(z.ok)await audit('captain-trial-filter');
  }
  for(let i=0;i<7;i++){await drain('captain followup');if((await state()).over)break;await boardAndDispatch();if(!await turn())break;}
  await drain('story done');
 }else if(mode==='trap-proof'){
  const starter=await modalRead();if(starter){await audit('starter');await focusProbe('starter');
   const forms=[M+' .starter-help > summary',M+' .starter-skills > summary'];
   for(const sel of forms){const z=await reach(sel,{direction:'forward',limit:22});d.issues.push(['native summary omitted by dialog tab loop','starter',sel,z]);}
   await shot('starter-summary-proof');
  }
  await drain('trap starter');
  await boardAndDispatch(false,true);
  for(let i=0;i<6&&!d.goals.battle;i++){await drain('trap battle wait');if(!await turn())break;}
  await drain('trap battle');
 }else if(mode==='probe'){
  await drain('probe');
  await useTab('map');await audit('map-before-keys');
  const sub=await reach('#map-region');if(sub.ok){
   const a=await p.locator('#map-region').inputValue();await press('ArrowDown');
   await sleep(90);const b=await p.locator('#map-region').inputValue();
   d.goals.mapKeyboard=[a,b,await active()];await audit('map-after-keys');
  }
  await useTab('log');const inp=await reach('#log-search');
  if(inp.ok){await press('KeyA');await audit('log-input-key');await press('Backspace');}
  await useTab('companies');
  const hint=await bySelector('.hud-stat > .tip-q[aria-label^="정산 예정"]',{key:'Space'});
  if(hint.ok){await audit('tip-open');d.goals.hintFocus=await active();await press('Escape');d.goals.tipEsc=await active();}
  if(fixture){
   for(let i=0;i<3&&!d.goals.battle;i++){if(!await turn())break;await drain('probe battle');}
  }
 }else if(mode==='mobile-final'){
  await drain('mobile final start');
  for(let i=0;i<6&&!d.goals.finalReport;i++){if((await state()).over||!await turn())break;await drain('mobile final soon');}
  await drain('mobile final done');
 }else{
  await drain('mobile fixture');await inspectTabs();
  if(await p.locator(M).count())await drain('mobile menu');
  await boardAndDispatch(false,true);
  for(let i=0;i<8;i++){await drain('mobile settle');if((await state()).over)break;if(!await turn())break;}
  await drain('mobile done');
 }
 d.end=await state();d.inputs=await p.evaluate(()=>window.q127inputs);d.log=await gameLogs();json();
 console.log(JSON.stringify({mode,end:d.end.day,goals:Object.keys(d.goals),audits:Object.keys(d.audits),issues:d.issues.length,keys:d.keys,inputs:d.inputs.length,errors:d.errors.length}));
 await c.close();
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
