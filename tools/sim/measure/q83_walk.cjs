'use strict';
// Policy reads only visible game DOM. State persists through the game's own save.
const fs=require('node:fs'),{start}=require('./q83_trace.cjs');
const [base,out,history,w0='390',end0='90']=process.argv.slice(2),w=+w0,end=+end0;
(async()=>{
 const {b,ctx,p,modal,body,snap,act,ready,shot,log}=await start(base+'?scout=1',out,w,process.env.Q83_RESUME?JSON.parse(fs.readFileSync(process.env.Q83_RESUME,'utf8')):null);
 const clean=x=>x.trim().replace(/\s+/g,' '),num=x=>Number((x||'').replaceAll(',',''));
 const active=()=>p.locator('#panel');
 const button=(n,scope=p)=>scope.getByRole('button',{name:n,exact:typeof n==='string'}).first();
 const heading=async()=>((await body.innerText()).split('\n')[0]||'').trim();
 const tab=async n=>{const l=p.locator('[data-tab='+n+']');if(!await l.evaluate(e=>e.classList.contains('active')))await act(l,(_,a)=>a.tab===n&&!a.modal,'탭 '+n);};
 const resolve=async a=>{
  const scope=a.root==='all'?p:await modal.isVisible()?modal:p;
  let l,re=new RegExp(a.re||'');
  if(a.selector){l=scope.locator(a.selector);if(a.with)l=l.filter({hasText:a.with});}
  else if(a.text==='바람칼 용병단'&&await scope.locator('.pick-name').count())l=scope.locator('.pick-name').filter({hasText:a.text});
  else if(a.text!==undefined)l=scope.getByText(a.re!==undefined?re:a.text,{exact:a.re===undefined});
  else{
   let area=scope;
   if(a.with){area=scope.locator(a.container||'.card,.row,.item,.prospect,.reserve-item').filter({hasText:a.with});if(a.narrow)area=area.filter({hasText:a.narrow});}
   l=area.getByRole(a.role||'button',{name:a.re===undefined?a.name:re,exact:a.re===undefined});
  }
  return l.filter({visible:true}).nth(a.index??0);
 };
 async function drain(){
  for(let j=0;j<80&&await modal.isVisible();j++){
   const s=await snap(),title=await heading(),txt=await body.innerText(),skip=button(/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/,body);
   if(await ready(skip)){await act(skip,(_,a)=>a.head!==s.head,'결과 버튼: 전투 재생에서 결과 보고로');continue;}
   log('dialogs',{day:s.day,title,text:txt});
   if(/합류/.test(title)&&/모로|오르가|브로크|나린|엘리노어/.test(title)&&!fs.existsSync(out+'/hire-result.jpg'))await shot('hire-result');
   const confirm=button(/^(확인|닫기|계속|계속하기|다음 ▶|나중에 정하기|선택하기|알겠습니다)$/,body);
   const primary=body.locator('.modal-actions .btn.primary:enabled,.choice-box .btn.primary:enabled').last();
   const choose=body.locator('.choice-box button:enabled').first();
   const l=await ready(confirm)?confirm:await ready(primary)?primary:await ready(choose)?choose:null;
   if(!l){await shot('blocked-d'+s.day);throw Error('No visible dialog action '+txt.slice(0,700));}
   // Story typewriter intentionally needs a tap to reveal a line, then another to advance.
   const label=clean(await l.innerText());
   const ch=await act(l,(_,a)=>!a.tip&&(a.head!==title||!a.modal||/다음 ▶|확인/.test(label)),'창 진행 '+label);
   if(!ch.pass)log('dialog-mismatch',{day:s.day,title,label,txt:txt.slice(0,600)});
  }
  if(await modal.isVisible())throw Error('Unclosed modal, '+await heading());
 }
 async function stage(){
  const s=await snap(),gold=num((s.hud[2]||'').match(/[\d,]+/)?.[0]);
  const t=(await p.locator('.hud-stat').filter({hasText:'정산 예정'}).first().textContent())||'';
  const due=num(t.match(/(?:예정 )?지출 ([\d,]+)/)?.[1]);
  return {...s,gold,due};
 }
 const outturn=async()=>{
  const s=await stage(), names=await p.locator('.company-grid').first().locator('h3').allInnerTexts().catch(()=>[]);
  log('days',{...s,names});
 };
 try{
 const rows=process.env.Q83_RESUME?[]:fs.readFileSync(history,'utf8').trim().split('\n').map(x=>JSON.parse(x));
 for(const row of rows){
  if(row.day>end)break;
  const s=await snap(),a=row.click;
  if(s.day!==row.day)throw Error('replay day '+s.day+' != '+row.day);
  const l=await resolve(a),label=row.control;
  const expect=/다음 날/.test(label)?'next-day':label==='출격 준비'||label==='메뉴'?'open':label==='취소'?'close':a.text==='바람칼 용병단'?'toggle':'no-tip';
  const v=await act(l,expect,'Q79 화면 경로: '+label);
  if(!v.pass&&label==='출격 준비')throw Error('dispatch did not open: '+row.day);
  if(label==='출격 준비'&&row.after&&v.after.head!==row.after)throw Error('different mission '+JSON.stringify([row.day,row.after,v.after.head]));
  if(expect==='next-day')await outturn();
 }
 if(!process.env.Q83_RESUME)await ctx.storageState({path:out+'/d30-save.json'});
 if(end<=30){await shot('d'+(await snap()).day);return;}
 for(let iteration=0;iteration<90;iteration++){
  await drain();let s=await stage(),d=s.day;
  if(d>=end){await shot('d'+d);await ctx.storageState({path:out+'/snapshot.json'});await outturn();return;}
  if(d%10===0){await shot('d'+d);await ctx.storageState({path:out+'/snapshot.json'});}
  if(d===31||d%4===0){
   await tab('facilities');
   for(const n of d<48?['사무실','훈련장','여관','의무실']:['의무실','훈련장','사무실','여관']){
    const pane=p.locator('.row.facility').filter({hasText:n}).first(),bt=button(/증축/,pane);
    if(!await ready(bt))continue;
    const cost=num((await bt.innerText()).match(/[\d,]+/)?.[0]);
    if(cost&&s.gold-cost>Math.max(s.due*1.3,500)){
     await act(bt,'no-tip','시설 증축 '+n);await drain();s=await stage();break;
    }
   }
  }
  if(d===31||d%3===0){
   await tab('companies');
   const create=p.locator('[data-fkey=create-company]');
   const countText=(await active().locator('h2').first().innerText()).match(/\((\d+)\/(\d+)\)/);
   const count=+(countText?.[1]||0);
   if(count<3&&await ready(create)&&s.gold>Math.max(s.due*2,1250)){
    await act(create,'open','여유 자금으로 새 용병단 창설');
    const ok=button('창설',body);if(await ready(ok))await act(ok,'close','기본 이름으로 창설');await drain();
   }
   const grid=p.locator('.company-grid').first();
   const assign=async()=>{
    const rows=grid.locator('.company-panel,.company').all();
    for(const c of await rows){
     const a=button('예비 단원 배속',c);
     if(!await ready(a))continue;
     await act(a,'open','창설/충원한 용병단으로 배속');
     const ok=body.locator('.row button:enabled').first();
     if(await ready(ok))await act(ok,'close','가능한 첫 예비 단원');
     else if(await ready(button('닫기',body)))await act(button('닫기',body),'close','빈 배속 창 닫기');
    }
    const spare=p.locator('.reserve-item').getByRole('button',{name:'배속',exact:true}).filter({visible:true}).first();
    if(await ready(spare)){
     await act(spare,'no-tip','예비 인원 빠른 배속');
     if(await modal.isVisible()){
      const mv=button('이동',body);if(await ready(mv))await act(mv,'no-tip','배속 대상 고르기');
      const bt=body.getByRole('button',{name:/^(지휘 맡기기|대원으로|부관으로|대리 부관으로)$/}).and(body.locator('button:enabled')).first();
      if(await ready(bt))await act(bt,'no-tip','빈 자리에 배속');
      if(await modal.isVisible()&&await ready(button('취소',body)))await act(button('취소',body),'close','배속할 수 없는 상태에서 돌아가기');
      await drain();
     }
    }
   };
   await assign();
   const coText=await grid.innerText();
   const under=/대원 [012]\/3|대리 부관 없음/.test(coText);
   const seats=(await active().innerText()).match(/침상 (\d+)\/(\d+)/);
   if(under&&seats&&+seats[1]<+seats[2]&&s.gold>Math.max(s.due*1.7,560)){
    await tab('recruit');
    const heads=p.locator('.prospect-head[aria-expanded=false]').filter({visible:true});
    if(await ready(heads.first()))await act(heads.first(),'no-tip','지원자 카드 펼치기');
    const h=p.locator('.card.prospect').getByRole('button',{name:/^[\d,]+ 영입$/}).filter({visible:true}).first();
    if(await ready(h)){
     await act(h,'no-tip','빈 자리를 접수대 지원자로 충원');await drain();await tab('companies');await assign();
    }
   }
  }
  // Read only visible card text: prioritize trial markers, sustainable difficulty and short return.
  await tab('contracts');
  for(let k=0;k<3;k++){
   const list=await active().locator('.quest-card').evaluateAll(els=>els.flatMap(e=>{
    const b=e.querySelector('[data-fkey^="dispatch-"]');if(!b||b.disabled)return [];
    const txt=e.innerText;
    const m=txt.match(/난이도 ★(\d+)/),n=txt.match(/권장 (\d+)명/);
    if(!m||!n||/최종 결전|지역 보스|보스 토벌|대규모/.test(txt))return [];
    return [{key:b.dataset.fkey,n:+n[1],star:+m[1],trial:/시험\s*·|시험\(넓힘 뒤\)/.test(txt),days:+(txt.match(/기본\s*(\d+)일/)?.[1]||5),gold:+(txt.match(/보상\s*([\d,]+)/)?.[1]?.replaceAll(',','')||0),title:txt.split('\n')[0],text:txt.trim().slice(0,415)}];
   }));
   const ceil=Math.min(7,Math.floor(d/13)+2);
   for(const c of list)c.rank=(c.trial&&c.star<=ceil+1?38:0)+Math.min(24,c.gold/18)-c.days*4.3-Math.max(0,c.star-ceil)*17-3*c.star-(c.n>5?35:0);
   let sent=false;
   for(const c of list.filter(x=>x.n<=6).sort((a,b)=>b.rank-a.rank).slice(0,6)){
    await act(p.locator('[data-fkey="'+c.key+'"]'),'open','의뢰 준비: '+c.title);
    const options=await body.locator('.pick:not(.locked)').evaluateAll((els,need)=>els.map(e=>({key:e.dataset.fkey,h:e.innerText,
      r:+(e.innerText.match(/출격 가능 (\d+)/)?.[1]||e.innerText.match(/자동 선택 (\d+)/)?.[1]||0),
      power:+(e.innerText.match(/전력 ([\d,]+)/)?.[1]?.replaceAll(',','')||0)})).filter(v=>v.r>=Math.min(need,3)),c.n);
    const pick=options.sort((a,b)=>b.power-a.power)[0];
    if(!pick){await act(button('취소',body),'close','낼 수 있는 직속 단원이 부족함');continue;}
    const row=body.locator('[data-fkey="'+pick.key+'"]');
    if(await row.getAttribute('aria-checked')!=='true')await act(row,'toggle','용병단 본문으로 선택: '+pick.h.split('\n')[0]);
    let go=button('출격!',body);
    if(!await ready(go)){await act(button('취소',body),'close','출격이 비활성인 의뢰 취소');continue;}
    const plans=await body.locator('.trial-note').allInnerTexts();
    log('dispatch',{day:d,c,pick,plans});
    if(c.trial&&!fs.existsSync(out+'/trial-dispatch.jpg'))await shot('trial-dispatch');
    await act(go,(a,z)=>!z.modal||z.head!==a.head,'선택한 부대를 출격');
    await drain();sent=true;break;
   }
   if(!sent)break;
  }
  const finals=active().locator('.quest-card').filter({hasText:'최종 결전'});
  if(await finals.count()&&!fs.existsSync(out+'/final-ready.jpg')){
   const fb=button('출격 준비',finals.first());
   if(await ready(fb)){await act(fb,'open','최종 결전 준비 읽기');await shot('final-ready');await act(button('취소',body),'close','준비 화면만 확인하고 취소');}
  }
  await outturn();await act(p.locator('#next-day'),'next-day','화면의 다음 날');await drain();
 }
 throw Error('D90 not reached');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
