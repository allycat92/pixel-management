'use strict';
// Serve the unmodified checkout. node q89_text_matrix.cjs URL OUT WIDTH [untouched-save.json]
const fs=require('node:fs'),{start}=require('./q84_trace.cjs');
const [url,out,w0='390',file]=process.argv.slice(2),w=+w0,raw=file?JSON.parse(fs.readFileSync(file)):null;
const save=raw?.origins?JSON.parse(raw.origins.flatMap(o=>o.localStorage).find(i=>i.name==='pixel-guild-save-v4').value):raw?.save||raw;
(async()=>{
 const {b,p,body,modal,shot,log,touch,snap}=await start(url+(save?.scoutRule?'?scout=1':''),out,w,raw);
 const tap=async l=>{if(w<500)await l.tap();else await l.click();};
 const btn=(n,scope=p)=>scope.getByRole('button',{name:n,exact:typeof n==='string'}).filter({visible:true}).first();
 const tab=async n=>tap(p.locator('[data-tab="'+n+'"]'));
 const sample=async (name,area)=>log('reads',{name,...await area.evaluate(e=>{
  const cols=[...e.querySelectorAll('h2,h3,p,li,.region-name,.province-desc,.landmark-row,.small,.item-name,[title],[data-tip]')].filter(n=>n.getClientRects().length);
  const rx=/\\n|<br\s*\/?\s*>/i;
  return {day:Game.state.day,text:e.innerText,wide:document.documentElement.scrollWidth-innerWidth,literal:cols.filter(n=>n.childElementCount===0&&rx.test(n.innerText||'')).map(n=>n.innerText),
   clips:cols.filter(n=>n.childElementCount===0&&n.clientWidth>0&&n.scrollWidth>n.clientWidth+1).map(n=>[n.innerText.slice(0,180),n.clientWidth,n.scrollWidth]),long:cols.filter(n=>n.childElementCount===0&&n.innerText.trim().length>60).map(n=>n.innerText.trim()).slice(0,80)};
 })});
 try{
 await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
 await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
 if(!file){
  const summary=p.locator('[data-fkey=starter-help]');await tap(summary);
  await sample('starter-help',body);
  const startBtn=btn(/바렌과 시작한다/,body);await tap(startBtn);
 }
 for(let i=0;i<25&&await modal.isVisible();i++){
  const l=btn(/^(확인|닫기|결과 보기\s*▶+|다음 ▶|계속하기|나중에 정하기|토벌전 ▶|모두 건너뛰기)$/,body);
  if(!await l.count())break;await tap(l);await p.waitForTimeout(300);
 }
 if(await modal.isVisible())throw Error('Opened report needs manual path: '+(await body.innerText()).slice(0,300));
 const panel=p.locator('#panel');
 const engine=await p.evaluate(()=>{
  const g=Game,s=g.state;
  const factions=Object.keys(FACTIONS).filter(f=>Object.hasOwn(FACTION_LOANS,f)).map(f=>({f,name:FACTIONS[f].name,standing:g.standing(f),canHire:g.willHire(f),perk:g.perk(f),def:FACTIONS[f].perk?.desc,loans:FACTION_LOANS[f].map((x,i)=>({name:x.name,at:x.at,held:!!g.findLoan(f,i),recorded:!!s.loans?.[g.loanKey(f,i)]}))}));
  return {day:s.day,rank:g.rank().name,scout:!!s.scoutRule,factions,home:homeProvince(),shop:{shelf:s.shop.map(x=>[x.name,x.tier,x.price,g.shopPrice(x)]),tier:g.shopTierShown(),ceiling:g.shopMaxTier(),herbs:s.herbs},log:s.log.filter(t=>/전리품|보물 사냥|대여|회수/.test(t.text)).slice(0,25)};
 });log('engine',engine);
 await tab('shop');await sample('shop',panel);
 const r=p.locator('#panel .refine-btn:enabled').first();
 if(await r.count()){
  await tap(r);await sample('refine',r.locator('xpath=ancestor::*[contains(@class,"item-row")][1]'));
  if(w===390){await r.scrollIntoViewIfNeeded();await shot('refine');}
  const cancel=btn('취소',panel);if(await cancel.count())await tap(cancel);
 }
 await tab('factions');
 const sm=p.locator('details.minor-fold summary');if(await sm.count())await tap(sm);
 await sample('factions',panel);
 const relation=p.locator('.faction-card [title*="관계"]').first();
 if(await relation.count()){
  const title=await relation.getAttribute('title');
  if(w===390){await tap(relation);log('relation-tip',{title,after:(await snap()).tip});}
  else {await relation.hover();log('relation-tip',{title,hovered:true});}
 }
 await tab('map');const sel=p.locator('#map-region');
 const keys=await sel.evaluate(e=>[...e.options].map(o=>o.value).filter(Boolean));
 const m=p.locator('.region-info');
 for(const key of keys){
  await sel.selectOption(key);
  const state=await m.evaluate((e,k)=>{
   const g=Game,s=g.state, P=PROVINCES[k],cards=s.contracts.filter(c=>c.province===k).map(c=>[c.id,c.title,c.level,c.reward,c.days]);
   return {key:k,name:P.name,owner:g.owner(k),home:k===homeProvince(),capital:g.isCapital(k),originCapital:FACTIONS[P.owner]?.capital===k,open:g.provinceOpen(k),branch:!!s.branches[k],cards,text:e.innerText,
     description:e.querySelector('.province-desc')?.innerText||null,wide:document.documentElement.scrollWidth-innerWidth,visibleLandmarks:(P.landmarks||[]).map(l=>[l,g.landmarkSeen(k),g.lmLines(WORLD.landmarks[l])])};
  },key);log('maps',state);
 }
 for(const k of ['ashhill','valen','kingsmine','towerruin','saintspring','ironfield','treasure']){
  if(!keys.includes(k))continue;
  await sel.selectOption(k);
  if(w===390&&file&&['ashhill','valen','kingsmine'].includes(k)){
   const expected={ashhill:'게시 의뢰',valen:'옛 수도',kingsmine:'현재 혜택 없음'}[k];
   const line=m.getByText(expected,{exact:false}).first();
   if(await line.count())await line.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
   else await m.locator('.region-name').scrollIntoViewIfNeeded();
   await shot('map-'+k);
  }
  await sample('map-'+k,m);
 }
 if(w===1280){
  const full=btn('전체 지도');if(await full.count())await tap(full);
  const canvas=p.locator('canvas.world-map');await canvas.scrollIntoViewIfNeeded();
  const b0=await canvas.boundingBox();
  const info=await p.evaluate(()=>({w:MAP_W,h:MAP_H,points:Object.fromEntries(['royal','kingsmine','towerruin','saintspring','ironfield','valen','witchwood','treasure','port','redsail','smugglers','khanate'].map(k=>[k,PROVINCES[k].pos]))}));
  for(const [k,[x,y]] of Object.entries(info.points)){
   await canvas.hover({position:{x:x*b0.width/info.w,y:y*b0.height/info.h}});
   log('map-tooltip',{k,title:await canvas.getAttribute('title')});
  }
 }
 await tab('contracts');
 const dispatch=p.locator('.quest-card button[data-fkey^=dispatch-]:enabled').first();
 if(await dispatch.count()){
  await tap(dispatch);await sample('dispatch',body);
  const mark=body.locator('.pick:not(.locked) .tip-q').first();
  if(await mark.count()){await tap(mark);log('dispatch-tip',{after:(await snap()).tip});if(file&&w===390)await shot('dispatch-tip');}
 }
 log('done',{day:engine.day,keys:keys.length,w});
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
