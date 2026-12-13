'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [base,dir,out]=process.argv.slice(2),K='pixel-guild-save-v4';
if(!base||!dir||!out)throw Error('Q130-terms-screen.cjs URL FIXTURES OUT');
fs.mkdirSync(out,{recursive:true});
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
const read=n=>{const x=JSON.parse(fs.readFileSync(path.join(dir,n+'.json'),'utf8'));return x[K]?JSON.parse(x[K]):x;};
async function go(b,width){
 const mobile=width<500,ctx=await b.newContext({viewport:{width,height:mobile?860:1050},hasTouch:mobile,isMobile:mobile});
 const p=await ctx.newPage(), M=p.locator('#modal:not(.hidden) .modal-body'), P=p.locator('#panel'), o={width,checks:[],shots:[],errors:[],http:[],unreached:[]};
 p.setDefaultTimeout(3700);p.on('pageerror',e=>o.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)o.http.push([r.status(),new URL(r.url()).pathname]);});
 const act=x=>mobile?x.tap():x.click(), get=(n,root=M)=>root.getByRole('button',{name:n,exact:typeof n==='string'}).first();
 const wait=()=>p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
 const show=async(k,src,mut=null,arg=null)=>{
   let s=read(src);await p.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[K,s]);await p.reload({waitUntil:'domcontentloaded'});await wait();
   if(mut)await p.evaluate(([f,a])=>{(0,eval)(f)(Game,Game.state,a);Game.emit();},[mut.toString(),arg]);
   await p.waitForTimeout(120);await p.evaluate(()=>document.fonts.ready);
 };
 const tab=async n=>{await act(p.locator('.tab[data-tab='+n+']'));await p.waitForTimeout(60);};
 const test=(id,ok,evidence)=>o.checks.push({id,ok:!!ok,evidence});
 const fail=(id,e)=>o.unreached.push([id,String(e?.message||e).slice(0,650)]);
 const scope=async()=>await M.isVisible()?'#modal:not(.hidden) .modal-body':'#panel';
 const save=()=>fs.writeFileSync(path.join(out,width+'.json'),JSON.stringify(o,null,2));
 const shot=async(id,loc=null)=>{
  const box=await p.evaluate(meter,[await scope(),'.small,.report-end,.battle-danger,.sym-legend-diff,.cap-status,.ext-upkeep,.grace-note,.clash-line']);
  o.shots.push({id,meter:box});
  if(width!==320&&width!==1280)return;
  try{
   if(loc&&await loc.isVisible())await loc.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));
   await p.screenshot({path:path.join(out,width+'-'+id+'.jpg'),type:'jpeg',quality:72,timeout:4000});
  }catch(e){fail('screenshot:'+id,e);}
 };
 const optional=async(id,fn)=>{try{await fn();}catch(e){fail(id,e);}save();};
 const clear=async()=>{for(let i=0;i<9&&await M.isVisible();i++){
  const a=get(/^(닫기|취소|확인|이 전투 건너뛰기 ▶▶|결과 보기 ▶▶|계속하기|다음 ▶|토벌전 ▶)$/);
  if(!await a.isVisible())break;await act(a).catch(()=>{});await p.waitForTimeout(75);
 }};
 try{
 await p.goto(base,{waitUntil:'domcontentloaded'});await wait();
 await p.evaluate(()=>{localStorage.setItem('pixel-guild-bgm','{"on":false}');localStorage.setItem('pixel-guild-battle-view','sym');});
 for(const mode of ['battle','roll'])await optional('help-'+mode,async()=>{
   await show('help','scout',(g,s,mode)=>{s.resolve=mode;s.reportSlot=null;s.pendingReports=[];},mode);
   await act(get('메뉴',p));const t=await M.innerText();
   const grab=(p)=>t.split('\n').find(x=>p.test(x))||null;
   test(25,/맡은 의뢰만 마치고 돌아와 떠납니다/.test(t),grab(/맡은 의뢰만/));
   if(mode==='roll')test(18,/대실패로 끝나면 일반 의뢰에서도 단원이 전사할 수 있습니다\(기본 30%\)/.test(t),grab(/기본 30%/));
   else {
    test(4,/지원 부대원과 빈자리를 채운 수습은 한 명을 단원의 절반으로 셈/.test(t),grab(/지원 부대원과/));
    test(5,/지휘할 사람 없는 지원 부대만 남으면 「패주」/.test(t),grab(/지휘할 사람 없는/));
    test(29,/아래 특수 전투가 아니면 전사하지 않습니다/.test(t),grab(/특수 전투가 아니면/));
    test(34,/대장 미룬 주급/.test(t),grab(/대장 미룬 주급/));
    test('29-engine',await p.evaluate(()=>!Game.specialBattle({campaign:{}})&&Game.specialBattle({boss:true})&&Game.specialBattle({final:true})),'전역 공략 일반 vs. 지역 보스·결전 engine');
   }
   await shot('help-'+mode,M.getByText(mode==='roll'?/대실패로 끝나면/:/지원 부대원과 빈자리를/).first());await clear();
 });
 for(const expired of [false,true])await optional('contract-'+expired,async()=>{
   await show('contract','basic',(g,s,expired)=>{s.reportSlot=null;s.pendingReports=[];const ids=new Set(s.missions.flatMap(m=>m.units).map(x=>x.companyId));const c=s.companies.find(c=>!c.own&&ids.has(c.id));if(!c)throw Error('no in-flight external');c.contractEnd=s.day+(expired?0:5);},expired);
   await tab('companies');
   const loc=P.locator('.ext-upkeep').filter({hasText:expired?/계약 만료 —/ : /그때 출격 중이면 맡은 의뢰/}).first();
   const t=await loc.innerText();test(expired?19:20,expired?t.includes('지금 맡은 의뢰만 마치고 떠납니다'):t.includes('맡은 의뢰만 마치고 떠남'),t);
   await shot('contract-'+expired,loc);
 });
 await optional('recruit rank and clash',async()=>{
  await show('recruit','scout',(g,s)=>{
    s.reportSlot=null;s.pendingReports=[];s.rep=1;const c=g.ownCompanies().flatMap(c=>[g.captainOf(c)]).find(Boolean);c.trait='brave';c.trait2=undefined;
    const sc=g.scoutState();sc.rankHi=6;if(sc.list[0]){sc.list[0].known=true;sc.list[0].traits=['coward'];sc.list[0].shown=1;}
  });
  await tab('recruit');const text=await P.innerText(),titles=await P.locator('[title]').evaluateAll(a=>a.map(x=>x.title));
  test(31,/역대 최고 길드 등급 .*\(현재 /.test(text),text.split('\n').find(x=>/역대 최고/.test(x)));
  test(24,titles.some(x=>/상극 특성끼리는 같은 의뢰에서 돌아올 때/.test(x)),titles.find(x=>/상극 특성끼리는/.test(x)));
  await shot('recruit',P.getByText(/역대 최고 길드 등급/).first());
 });
 for(const official of [false,true])await optional('aide-'+official,async()=>{
   await show('aide',official?'late':'early',(g,s,official)=>{
     s.reportSlot=null;s.pendingReports=[];s.missions=[];s.over=null;s.companies.forEach(c=>c.missionId=null);s.mercs.forEach(m=>{m.status='idle';m.missionId=null;m.fatigue=0;});
     const c=g.ownCompanies().find(c=>!!g.captainOf(c))||g.ownCompanies()[0];
     const m=s.mercs.find(m=>!g.isCaptain(m)&&g.hasAideKit(m)===official&&m.companyId===c.id)||s.mercs.find(m=>!g.isCaptain(m)&&g.hasAideKit(m)===official);
     if(!m)throw Error('aide fixture not available');
     m.companyId=c.id;c.aideId=m.id;
     const extra=g.unitsOf(c).slice(g.unitSlots());
     extra.forEach(x=>{x.companyId=null;x.missionId=null;});
     window.aideQA={id:m.id,name:m.name,role:official?'부관':'대리 부관',c:c.id};window.qaMerc=s.mercs.find(x=>x.companyId===c.id&&!g.isCaptain(x)&&x.id!==m.id)?.id||m.id;
   },official);
   const x=await p.evaluate(()=>aideQA);
   await tab('contracts');const q=await p.evaluate(()=>Game.state.contracts.find(q=>!q.final&&!q.story&&!q.capStory&&document.querySelector('[data-fkey="dispatch-'+q.id+'"]:enabled'))?.id);
   const b=q?P.locator('[data-fkey="dispatch-'+q+'"]'):P.locator('button[data-fkey^="dispatch-"]:enabled').first();
   await act(b);
   const buy=M.locator('.pick[data-fkey="co-'+x.c+'"]');
   if(await buy.isVisible()&&await buy.getAttribute('aria-checked')!=='true'&&await buy.getAttribute('aria-disabled')!=='true')await act(buy.locator('.pick-name span').first());
   await p.waitForTimeout(160);
   let chips=await M.locator('[title][aria-label]').evaluateAll(a=>a.map(x=>[x.getAttribute('aria-label'),x.title]));
   let found=chips.find(([a,b])=>a===x.role+' '+x.name||b===x.role+' '+x.name);
   test(26,found&&found[0]===x.role+' '+x.name,found||[x,chips.slice(0,18)]);
   test(27,found&&found[1]===x.role+' '+x.name,found);
   await shot('dispatch-'+(official?'regular':'acting'),found?M.locator('[title="'+found[1]+'"]').first():null);await clear();
   await tab('companies');
   const merc=await p.evaluate(()=>qaMerc);await act(P.locator('.mrow[data-fkey="merc-'+merc+'"]').first());await act(get('이동'));
   const t=await M.innerText(); const want='부관 '+x.name+(official?'':'(대리)');
   test(28,t.includes(want)&&(!official||!t.includes(want+'(대리)')),t.split('\n').find(t=>t.includes(want))||t.slice(0,500));
   await shot('transfer-'+(official?'regular':'acting'),M.getByText(want,{exact:false}).first());await clear();
 });
 await optional('clash and XP',async()=>{
   await show('clash','early',(g,s)=>{
     s.reportSlot=null;s.pendingReports=[];s.missions=[];s.companies.forEach(c=>c.missionId=null);
     const c=g.ownCompanies().find(c=>g.captainOf(c)),cap=g.captainOf(c),m=g.members(c).find(m=>g.isOrdinaryUnit(m));
     cap.trait='brave';cap.trait2=undefined;m.trait='coward';m.trait2=undefined;m.level=1;m.status='idle';s.rep=2500;s.gateRank=4;
     window.clashMerc=m.id;
   });
   await tab('companies');const id=await p.evaluate(()=>clashMerc);await act(P.locator('.mrow[data-fkey="merc-'+id+'"]').first());
   const titles=await M.locator('[title]').evaluateAll(a=>a.map(x=>x.title)), t=await M.innerText();
   for(const [id,rx] of [[21,/의뢰·훈련 경험치를/],[22,/같은 의뢰에서 돌아올 때 관계가 나빠지고/]])test(id,titles.some(x=>rx.test(x)),titles.find(x=>rx.test(x)));
   test(23,/같은 의뢰 뒤 사이가 나빠집니다/.test(t),t.split('\n').find(x=>x.includes('같은 의뢰 뒤')));
   await shot('merc-terms',M.locator('.clash-line').first());await clear();
 });
 await optional('grace and pay',async()=>{
   await show('grace','early',(g,s)=>{
    s.reportSlot=null;s.pendingReports=[];s.missions=[];s.companies=s.companies.filter(c=>c.own);s.companies.forEach(c=>c.missionId=null);s.mercs.forEach(m=>{m.status='idle';m.missionId=null;});
    s.day=g.nextPaydayDay()-1;s.graceStart=s.day-2;s.graceUntil=s.day+2;s.gold=0;
    const captain=s.mercs.find(x=>g.isCaptain(x));captain.owed=40;
   });
   const c=p.locator('#grace-chip'), t=await c.innerText(), msg=await c.getAttribute('title');
   test(32,/유예 주간 ~\d+일차/.test(t),t);
   test(33,/미룬 주급\(정산 날 받지 못한 몫, 금화/.test(msg||''),msg);
   await shot('grace');await act(p.locator('#next-day'));await p.waitForTimeout(320);await clear();await tab('log');
   const lines=await P.innerText();test(35,/이 몫은 「대장 미룬 주급」으로 남아 다음 정산에 함께 냅니다/.test(lines),lines.split('\n').find(x=>x.includes('이 몫은')));
   await shot('pay-log',P.getByText(/이 몫은 「대장 미룬 주급」/).first());
 });
 if(process.env.Q130_LEGACY_REPORTS!=='0')await optional('legacy turnpoints',async()=>{
   const pool=read('legacy-reports'), chosen=new Map(),endings=new Set();
   for(const [src,day,r] of pool){
    const end=r.battle.end, key=end==='retreat'?13:14;if(chosen.has(key)&&!(end==='time'&&!endings.has(end)))continue;
    await show('legacy-report','early',(g,s,r)=>{s.pendingReports=[];s.reportSlot={item:r,stage:'report'};},r);
    await p.waitForFunction(()=>!document.querySelector('.report-turn.pending'),null,{timeout:3300}).catch(()=>{});
    const el=M.locator('.report-turn').first(),t=await el.innerText({timeout:750}).catch(()=>'');
    if(/지원 부대가 먼저 무너짐/.test(t)){
     if(!chosen.has(key))chosen.set(key,{src,day,end,hash:r.battle.hash,t});
     endings.add(end);await shot('old-support-'+end,el);
    }
    await clear();
   }
   for(const k of [13,14])test(k,chosen.has(k),chosen.get(k));
   o.legacyTime=endings.has('time');
 });
 for(const k of ['previous','no-heal'])await optional('injury-'+k,async()=>{
   const r=read('injury-report');
   await show('injury','early',(g,s,a)=>{
    const r=a.r,m=s.mercs.find(x=>!g.isCaptain(x));const mr=r.members.find(x=>!x.dead);
    mr.id=m.id;mr.name=m.name;mr.injury=3;mr.down=true;m.injury=3;m.status='injured';
    if(a.k==='no-heal'){g.dailyHeal=()=>0;r.day=s.day;}else r.day=s.day-1;
    s.pendingReports=[];s.reportSlot={item:r,stage:'report'};
   },{k,r});
   const t=await M.innerText();test(k==='previous'?36:37,/부상량 3\(귀환 당시\)/.test(t),t.split('\n').find(x=>x.includes('부상량 3')));
   await shot('injury-'+k,M.getByText(/부상량 3\(귀환 당시\)/).first());await clear();
 });
 }catch(e){fail('outer',e);}finally{save();await ctx.close();}
 console.log(JSON.stringify({width,n:o.checks.length,missed:o.checks.filter(x=>!x.ok).map(x=>x.id),unreached:o.unreached,errors:o.errors}));
}
(async()=>{const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});try{await Promise.all([320,390,1280].map(w=>go(b,w)));}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
