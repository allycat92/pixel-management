'use strict';
// Browser regression harness. Same disposable saves as Q118 and Q120. No game edits.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [pre,post,src,q120,out]=process.argv.slice(2);if(!out)throw Error('usage: PRE POST Q118-fixtures Q120-fixtures OUT');
fs.mkdirSync(out,{recursive:true});const key='pixel-guild-save-v4';
const text=e=>e.innerText().catch(()=>null);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const load=(p,n)=>read(path.join(p,n));
const close=async(p)=>{await p.evaluate(()=>{Game.state.pendingReports=[];Game.state.reportSlot=null;Battle.stop();UI.closeModal();});};
async function setSave(p,s,tab='companies'){await close(p);await p.evaluate(([key,s,tab])=>{
 s.pendingReports=[];s.reportSlot=null;s.over=null;s.ending=null;localStorage.setItem(key,JSON.stringify(s));localStorage.setItem('pixel-guild-battle-view','sym');
 if(!Game.load())throw Error('save load failed');
 let x=121121+Game.state.day;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);UI.setTab(tab);window.scrollTo(0,0);
},[key,s,tab]);}
async function scen(p,k){
 return p.evaluate(k=>{
  const G=Game,s=G.state;
  const all=s.contracts,own=G.ownCompanies().filter(c=>!c.missionId&&G.availableMembers(c).length),ext=G.extCompanies().filter(c=>!c.missionId);
  const co=(x)=>x.own?{companyId:x.id,memberIds:G.availableMembers(x).map(z=>z.id)}:{companyId:x.id};
  const plain=all.filter(c=>!c.campaign&&!c.final&&!c.story&&!c.capStory&&!c.boss);
  const can=(c,u)=>!G.storyHeroMissing(c,u);
  let q,units;
  if(k==='campaign'){q=all.find(c=>c.campaign&&!c.final);units=[...(own.length?[co(own[0])]:[]),...(ext.length?[co(ext[0])]:[])];}
  else if(k==='ext-landmark'){q=plain.find(c=>G.lmReinforce(c)?.ally);units=ext.length?[co(ext[0])]:[];}
  else if(k==='morale'){q=plain.find(c=>can(c,[co(own[0])])&&c.level>=3)||plain[0];units=[co(own[0])];}
  else{q=plain.find(c=>can(c,[co(own[0])])&&c.level>=2)||plain[0];units=[co(own[0])];}
  if(!q||!units.length)throw Error('missing battle case '+k+' '+JSON.stringify([own.length,ext.length]));
  const spec=G.muster(q,units);
  const before={day:s.day,cid:q.id,title:q.title,spec,groups:spec.groups.map(g=>({name:g.name,side:g.side,kind:g.kind,lm:g.landmark||null,n:g.units.length})),mor:!!spec.mr};
  const head=Battle.begin(spec);for(let i=0;i<12000&&!head.over;i++)Battle.step(head);
  if(!head.over)throw Error('headless reference did not finish');
  const rec=Battle.record(head);
  const r={...spec,t:rec.t,hash:rec.hash};
  // Actual game result and frozen replay are produced by the same engine, with a disposable mission fixture.
  const copy=JSON.parse(JSON.stringify(s)), mid=990100+q.id;
  G.resolveMission({id:mid,contract:q,units,startDay:s.day-(q.days||1),returnDay:s.day,chance:.5,rseed:121121,lootTier:G.shopMaxTier(),spec});
  const report=s.pendingReports.find(x=>x.quest?.id===q.id&&x.outcome);if(!report?.battle)throw Error('missing real report');
  G.state=copy;G.ownIdx=null;G.state.settings.battle=true;G.state.pendingReports=[report];G.state.reportSlot=null;G.emit();return {...before,report:{title:report.quest.title,outcome:report.outcome,gold:report.gold,rep:report.rep,hash:report.battle.hash},engine:{hash:rec.hash,t:rec.t,end:rec.end,winner:rec.winner}};
 },k);
}
async function battle(p,M,b,k,side){
 await p.evaluate(()=>{if(window.q121wrap)return;const make=BattleSym.create;BattleSym.create=function(st,K,names){window.q121ctx={make,K,names};return make.call(this,st,K,names);};window.q121wrap=true;});
 const begin=k==='ordinary'?await p.evaluate(report=>{
  const G=Game,s=G.state,spec=report.battle.spec;const h=Battle.begin(spec);for(let i=0;i<12000&&!h.over;i++)Battle.step(h); const r=Battle.record(h);
  s.settings.battle=true;s.reportSlot=null;s.pendingReports=[report];G.emit();
  return {day:s.day,cid:report.quest.id,title:report.quest.title,spec,groups:spec.groups.map(g=>({name:g.name,side:g.side,kind:g.kind,lm:g.landmark||null,n:g.units.length})),mor:!!spec.mr,report:{title:report.quest.title,outcome:report.outcome,gold:report.gold,rep:report.rep,hash:report.battle.hash},engine:{hash:r.hash,t:r.t,end:r.end,winner:r.winner}};
 },load(src,'basic-24-100.report')):await scen(p,k), stages=[];
 const button=(n)=>M.getByRole('button',{name:n,exact:typeof n==='string'}).first();
 const ss=async(stage)=>{const state=await p.evaluate(()=>{
  const x=Battle.last(), c=document.querySelector('.battle-stage.sym canvas.sym'),r=c?.getBoundingClientRect(),m=document.querySelector('#modal .modal-body');let color=0,nonzero=0;if(c){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=0;i<d.length;i+=128){color=(color+((d[i]*3+d[i+1]*5+d[i+2]*7)*i))>>>0;nonzero+=d[i+3]>0;}}
  return {t:x?.t,over:x?.over,groups:x?.groups.length,v:[innerWidth,innerHeight,devicePixelRatio],record:x?.over?Battle.record(x).hash:null,canvas:c?[c.width,c.height,Math.round(r.width),Math.round(r.height),nonzero,color]:null,doc:document.documentElement.scrollWidth,modal:m?[m.clientWidth,m.scrollWidth,m.clientHeight,m.scrollHeight,m.scrollTop]:null};
 });stages.push({stage,...state});if(side==='post'&&k==='ext-landmark'&&/^(mobile|landscape)$/.test(stage))await p.screenshot({path:path.join(out,'battle-'+stage+'.jpg'),type:'jpeg',quality:62});};
 const replay=M.getByRole('button',{name:/전투 보기|다시 보기/}).first();if(await replay.isVisible())await replay.click();
 await M.locator('.battle-stage.sym canvas.sym').waitFor({state:'visible',timeout:8000}).catch(async e=>{throw Error(e.message+' | modal: '+(await text(M))?.slice(0,350));});
 await ss('mobile');
 const speedPl=button(/^속도 ×/);await speedPl.click();
 await p.setViewportSize({width:1280,height:900}); await p.waitForTimeout(140);await ss('desktop');
 await button('그림 보기').click();await ss('art');await button('기호 보기').click();await ss('back');
 await p.setViewportSize({width:844,height:390});await p.waitForTimeout(120);await ss('landscape');
 for(let i=0;i<4&&await speedPl.isVisible()&&(await speedPl.innerText())!=='속도 ×4';i++)await speedPl.press('Enter');
 await p.waitForFunction(()=>Battle.last()?.over,{}, {timeout:45000});
 const finish=await p.evaluate(()=>{const x=Battle.last(),r=Battle.record(x);return {hash:r.hash,t:r.t,end:r.end,winner:r.winner}});
 await ss('end');await p.setViewportSize({width:390,height:844});
 await M.locator('.battle-stage').waitFor({state:'hidden',timeout:12000});
 await M.locator('.report-banner').first().waitFor({state:'visible',timeout:9000});
 await p.waitForTimeout(350);
 if(side==='post'&&k==='morale')await p.screenshot({path:path.join(out,'battle-morale-result.jpg'),type:'jpeg',quality:61});
 const msg=await text(M);
 const pixels=await p.evaluate(({spec})=>{
  const {make,K,names}=q121ctx;
  const snaps=[];for(const width of [390,844]){
   const ss=Battle.begin(spec), b=make(ss,K,names), cv=document.createElement('canvas');cv.style.width=width+'px';cv.style.display='block';cv.style.position='fixed';cv.style.left='-3000px';document.body.append(cv);
   for(let i=0;i<520;i++){
    if(!ss.over)Battle.step(ss);b.tick(i*K.DT);
    if(i%3===0||[60,180,360,510].includes(i))b.draw(cv,i*K.DT,null);
    if([60,180,360,510].includes(i))snaps.push({width,i,b64:cv.toDataURL('image/png').split(',')[1],w:cv.width,h:cv.height});
    if(ss.over&&i>60)break;
   }
   cv.remove();
  }
  return snaps;
 },begin);
 for(const x of pixels)fs.writeFileSync(path.join(out,`px-${side}-${k}-${x.width}-${x.i}.png`),Buffer.from(x.b64,'base64'));
 return {begin:{day:begin.day,cid:begin.cid,title:begin.title,groups:begin.groups,mor:begin.mor,report:begin.report,engine:begin.engine},finish,stages,msg};
}
async function management(p,M,side) {
 const snap=()=>p.evaluate(()=>({gold:Game.state.gold,day:Game.state.day,items:Game.state.inventory.map(i=>[i.id,i.name,i.ref||0]),s:q121focus(),w:document.documentElement.scrollWidth,x:scrollX,y:scrollY}));
 const tab=n=>p.locator('.tab[data-tab="'+n+'"]').click(), btn=(n,r=p)=>r.getByRole('button',{name:n,exact:typeof n==='string'}).first();const z={};
 await setSave(p,load(src,'scout-2-300.save'),'shop');
 await p.evaluate(()=>{const G=Game,s=G.state;s.gold=Math.max(s.gold,50000);if(!s.inventory.some(i=>i.tier===5&&!i.loan&&!i.ref))s.inventory.push(G.makeItem(Object.keys(ITEM_BASES)[0],5,Stats.rng(1215)));G.emit();});
 z.shop0=await snap();
 const buy=p.locator('.item-row button').filter({hasText:/구입/}).nth(1);await buy.scrollIntoViewIfNeeded();await buy.focus();await buy.press('Enter');z.shopBuy=await snap();
 const bought=z.shopBuy.items.find(i=>!z.shop0.items.some(j=>j[0]===i[0]));if(!bought)throw Error('keyboard purchase did not land');
 const row=p.locator('.item-row').filter({has:p.locator('.item-name',{hasText:bought[1]})}).filter({hasText:'판매'}).first();
 const sell=row.getByRole('button',{name:/판매/});await sell.focus();await sell.press('Enter');z.sellDialog=await text(M);await p.waitForTimeout(450);await btn('확인',M).press('Enter');z.shopSold=await snap();
 const refine=p.locator('.refine-btn:enabled').first();await refine.focus();await refine.press('Enter');z.refineText=await text(p.locator('.refine-note').first());await p.waitForTimeout(500);await refine.press('Enter');z.shopRefined=await snap();
 if(side==='post')await p.screenshot({path:path.join(out,'shop-refined.jpg'),type:'jpeg',quality:62});
 await tab('log');const inp=p.locator('#log-search');
 await inp.focus();await inp.fill('의뢰');const count=()=>p.locator('.log-count').innerText();z.log={typed:await count(),focus:(await snap()).s};
 await p.locator('[data-fkey="log-kind-world"]').click();z.log.filtered=await count();z.log.pressed=await p.locator('[data-fkey="log-kind-world"]').getAttribute('aria-pressed');
 await tab('companies');await tab('log');z.log.restored=[await inp.inputValue(),await count()];
 await p.locator('#next-day').click();for(let i=0;i<8&&await M.isVisible();i++){const a=M.getByRole('button',{name:/^(확인|계속하기|다음 ▶|닫기)$/}).first();if(!await a.count())break;await a.click();}
 await close(p);await tab('log');z.log.day=await snap();z.log.after=[await inp.inputValue(),await count()];
 await setSave(p,load(src,'scout-23-160.save'),'companies');
 const detail=p.locator('button[data-fkey^="merc-"]').first();const detailKey=await detail.getAttribute('data-fkey');await detail.focus();await detail.press('Enter');z.merc={text:await text(M),focus:(await snap()).s,key:detailKey};
 const gear=M.getByRole('button',{name:/장비/}).first();if(await gear.isVisible()){await gear.press('Enter');z.merc.gear=await text(M);}
 z.merc.scroll=await M.evaluate(e=>[e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]);
 await p.keyboard.press('Escape');z.merc.after=(await snap()).s;
 return z;
}
async function mapRegression(p,cdp,side) {
 const tab=n=>p.locator('.tab[data-tab="'+n+'"]').click();
 await setSave(p,load(src,'scout-23-160.save'),'map');await p.evaluate(()=>{WorldMap.zoomOut();WorldMap.selected='royal';});
 const pos=await p.evaluate(()=>{const c=document.querySelector('.world-map'),x=PROVINCES.hornhill.pos;return {x:Math.round(x[0]*c.clientWidth/c.width),y:Math.round(x[1]*c.clientHeight/c.height)};});
 const log=()=>p.evaluate(()=>{
  const c=document.querySelector('.world-map'),d=window.q121Draw,hit=d.filter(x=>x[0]===d.at(-1)?.[0]),counts={};for(const a of hit){const k=a.slice(1,4).join('|');counts[k]=(counts[k]||0)+1;}
  return {selected:WorldMap.selected,zoom:WorldMap.zoomed,font:document.fonts.status,canvas:[c?.width,c?.height,c?.clientWidth,c?.clientHeight],pos:Object.keys(counts).sort(),overflow:document.documentElement.scrollWidth};
 });
 await p.waitForTimeout(210);const z={before:await log()};await p.locator('.world-map').click({position:pos});await p.waitForTimeout(220);z.zoom=await log();
 z.info=await text(p.locator('.region-info'));await p.getByRole('button',{name:'전체 지도',exact:true}).click();await p.waitForTimeout(210);z.whole=await log();
 if(side==='post')await p.screenshot({path:path.join(out,'map-loaded.jpg'),type:'jpeg',quality:65});
 await tab('shop');z.dpr=[];
 for(const dpr of [1,2,3,1]){
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:dpr,mobile:true});
  await p.waitForTimeout(160);
  z.dpr.push(await p.evaluate(()=>({dpr:devicePixelRatio,w:document.documentElement.clientWidth,wide:document.documentElement.scrollWidth,
    icons:[...document.querySelectorAll('#panel .item-icon canvas,#panel .item-icon span')].slice(0,20).map(e=>({tag:e.tagName,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height,img:getComputedStyle(e).backgroundImage.length,ps:getComputedStyle(e).backgroundPosition}))})));
  if(side==='post'&&dpr===3)await p.locator('.item-row').nth(1).screenshot({path:path.join(out,'shop-dpr3.jpg'),scale:'css',type:'jpeg',quality:62});
 }
 await cdp.send('Emulation.clearDeviceMetricsOverride');
 return z;
}
const seedUI=async(p)=>{const s=load(src,'scout-23-160.save');s.pendingReports=[];s.reportSlot=null;s.over=null;s.ending=null;
 await p.addInitScript(([key,s])=>{localStorage.setItem(key,JSON.stringify(s));localStorage.setItem('pixel-guild-bgm','{"on":false}');localStorage.setItem('pixel-guild-battle-view','sym');},[key,s]);};
function inject() {
 window.q121Draw=[];window.q121FontEvents=[];
 document.fonts.addEventListener('loadingdone',()=>window.q121FontEvents.push([performance.now(),document.fonts.status]));
 window.q121focus=()=>{const e=document.activeElement;return [e.tagName,e.id,e.dataset.fkey||'',e.innerText?.trim().slice(0,65)||'',e.closest('#modal')?.id||''];};
 const c=CanvasRenderingContext2D.prototype,orig=c.fillText,clr=c.clearRect;let frame=0;
 c.clearRect=function(...a){if(this.canvas.classList?.contains('world-map'))frame++;return clr.apply(this,a);};
 c.fillText=function(t,x,y,...rest){if(this.canvas.classList?.contains('world-map')&&typeof t==='string'){window.q121Draw.push([frame,t,x,y,this.font,performance.now()]);if(window.q121Draw.length>60000)window.q121Draw.splice(0,10000);}return orig.call(this,t,x,y,...rest);};
}
async function slowFont(b,base,side){
 const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),p=await ctx.newPage();let req=0,release;const wait=new Promise(r=>{release=r;});
 p.on('pageerror',e=>outErr.push(String(e)));const outErr=[];
 await p.route('**/*.woff2*',async route=>{req++;await wait;await route.continue().catch(()=>{});});
 await p.addInitScript(inject);await seedUI(p);await p.goto(base+'/index.html?scout=1',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>typeof Game==='object'&&Game.state?.mercs?.length);
 await setSave(p,load(src,'scout-23-160.save'),'map');
 const read=()=>p.evaluate(()=>{
  const c=document.querySelector('.world-map'),ctx=c.getContext('2d');const d=q121Draw;const f=d.at(-1)?.[0];const labels=[...new Set(d.filter(a=>a[0]===f&&Object.values(WORLD.regions).some(R=>R.name===a[1])).map(a=>[a[1],a[2],a[3]].join('|')))].sort();
  return {font:document.fonts.status,regular:document.fonts.check('11px Galmuri11','용병단'),bold:document.fonts.check('bold 11px Galmuri11','용병단'),labels,events:q121FontEvents.length,widths:['대륙 에르덴','용의 등뼈','붉은 모래 황야'].map(t=>{ctx.font='11px Galmuri11, monospace';return ctx.measureText(t).width;})};
 });
 let early,after,later;
 try{
  await p.waitForTimeout(300);early=await read();release();
  await p.evaluate(()=>document.fonts.ready.then(()=>true));await p.waitForTimeout(450);after=await read();
  if(side==='post')await p.locator('.world-map').screenshot({path:path.join(out,'map-font-after.jpg'),type:'jpeg',quality:65});
  await p.waitForTimeout(350);later=await read();
 }finally{release();await ctx.close();}
 return {req,early,after,later,errors:outErr};
}
async function run(b,side,base,mode){
 const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const p=await c.newPage(),cdp=await c.newCDPSession(p);p.setDefaultTimeout(5500);
 const errors=[];p.on('pageerror',e=>errors.push(String(e.stack||e)));await p.addInitScript(()=>localStorage.setItem('pixel-guild-bgm','{"on":false}'));await p.addInitScript(inject);await seedUI(p);
 if(mode==='morale')await p.addInitScript(()=>{window.MOR_KNOBS={ON:1};});
 const M=p.locator('#modal .modal-body'),v={side,mode,errors};
 try{
  await p.goto(base+'/index.html?scout=1',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game==='object'&&Game.state?.mercs?.length);
  if(mode==='ui'){
   try{v.management=await management(p,M,side);}catch(e){v.managementError=String(e.stack);}
   await close(p);
   try{v.map=await mapRegression(p,cdp,side);}catch(e){v.mapError=String(e.stack);}
  }else{
   const tasks=mode==='morale'?['morale']:['ordinary','campaign','ext-landmark'];v.battles={};
   for(const name of tasks)try{
    await setSave(p,name==='ext-landmark'?load(q120,'basic.save'):name==='campaign'?load(q120,'late.save'):name==='ordinary'?load(src,'basic-24-100.save'):load(src,'scout-2-100.save'));
    v.battles[name]=await battle(p,M,b,name,side);
   }catch(e){v.battles[name]={error:String(e.stack)};await close(p);}
  }
 }catch(e){v.fatal=String(e.stack);}
 await c.close();if(mode==='ui')try{v.slow=await slowFont(b,base,side);}catch(e){v.slowError=String(e.stack);}
 fs.writeFileSync(path.join(out,side+'-'+mode+'.json'),JSON.stringify(v,null,2));console.log(side,mode,Object.keys(v),errors.length);
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
 try{for(const [s,base] of [['pre',pre],['post',post]].filter(x=>!process.env.Q121_SIDE||x[0]===process.env.Q121_SIDE))for(const m of ['ui','battle','morale'])if(!process.env.Q121_REG_ONLY||process.env.Q121_REG_ONLY.split(',').includes(m))await run(browser,s,base,m);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
