'use strict';
// Scripted novice heuristic. Inputs are labels and DOM text from the rendered page.
module.exports=async function drive({p,vis,choose,inspect,shot,log,mode}){
 const used=new Set(),outcomes={win:0,loss:0};
 const seen=(k)=>{if(used.has(k))return false;used.add(k);return true;};
 const op=(extra,reason)=>choose({op:'click',...extra,reason});
 const c=(name,reason,extra={})=>op({name,...extra},reason);
 const tab=(t,r)=>op({selector:'[data-tab='+t+']',root:'all'},r);
 const loc=p.locator('#modal:not(.hidden)');
 const boardButton=(x)=>x.label==='출격 준비';
 const note=(day,action,evidence)=>log('policy',{day,action,evidence});
 const dLabel=(d)=>'d'+String(d).padStart(2,'0');
 async function modal(){
  for(let i=0;i<36;i++){
   const s=await vis();
   if(!s.dialog)return;
   const {text,day,hits}=s, top=text.split('\n')[0];
   const battleSkip=hits.find(x=>/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/.test(x.label));
   const isBattle=!!battleSkip;
   if(isBattle){
    if(seen('battle'))await shot(dLabel(day)+'-first-battle');
    await c(battleSkip.label,'전투 창 하단에서 현재 전투만 건너뛰고 다음 전투 또는 귀환 보고서를 연다. 긴 전투 속도 자체는 평가하지 않는다.');continue;
   }
   if(process.env.Q79_EVIDENCE){
    if(/접수대에서 대장 보기/.test(text)&&seen('early-cap-speech'))await shot(dLabel(day)+'-early-cap-speech');
    if(/영입 의뢰 .밀수선 호위.가 의뢰 목록에/.test(text)&&seen('base-moro-visit'))await shot(dLabel(day)+'-base-moro-visit');
    if(/세렌 해안 의뢰나 호위 의뢰 1건을 이기고/.test(text)&&seen('moro-trial-cond'))await shot(dLabel(day)+'-moro-trial-cond');
   }
   const tags=[];
   if(/^(대성공|의뢰 성공)/.test(top)){outcomes.win++;tags.push('win');}
   if(/^(의뢰 실패|의뢰 대실패|대실패)/.test(top)){outcomes.loss++;tags.push('loss');}
   if(/쓰러짐 · 부상|부상 \d+일/.test(text))tags.push('injury');
   if(/정산|주급/.test(top))tags.push('pay');
   if(/영입 시험|시험 [1-9]|시험의 첫/.test(text))tags.push('trial');
   if(/찾아왔|찾아온|길드에 온|문을 두드/.test(text)&&!/시험 뒤/.test(top))tags.push('visit');
   if(/길드 등급|승급/.test(top))tags.push('rank');
   for(const k of tags)if(seen(k))await shot(dLabel(day)+'-first-'+k);
   log('notices',{day,top,tags,text});
   if(/갈림길/.test(top)){
    const x=hits.find(h=>/맞이하기$/.test(h.label)&&!h.disabled);
    if(x){await c(x.label,'갈림길은 양쪽을 동시에 맞이할 수 없다고 하므로 첫 번째 후보를 선택한다.',{index:0});continue;}
    const y=hits.find(h=>/한 번 더 누르면 확정/.test(h.label));
    if(y){await c(y.label,'첫 탭 후 확정 안내를 읽고 같은 선택을 확인한다.',{index:0});continue;}
   }
   const controls=hits.filter(h=>!h.disabled&&h.tag==='BUTTON');
   const next=controls.find(h=>/^(확인|닫기|다음 ▶|계속하기|나중에 정하기|선택하기|계속|보고서 확인|알겠습니다|다음)$/.test(h.label));
   const named=controls.find(h=>/한 번 더 누르면 확정|시험을 .*받|받아들|대화를 계속|받는다|다음으로|확인하고/.test(h.label));
   const selector=loc.locator('.modal-actions .btn.primary:enabled').last();
   if(next){await c(next.label,'이 창의 제목과 본문을 읽고 ‘'+next.label+'’로 다음 보고서 또는 길드로 돌아간다.',{index:0});continue;}
   if(named){await c(named.label,'방문/과제 창에 표시된 다음 단계를 선택한다.',{index:0});continue;}
   if(await selector.count()&&await selector.isVisible()){
    const label=(await selector.innerText()).trim();
    if(label){await op({selector:'.modal-actions .btn.primary:enabled',index:(await loc.locator('.modal-actions .btn.primary:enabled').filter({visible:true}).count())-1},'보고서 「'+top+'」의 강조된 ‘'+label+'’ 선택을 눌러 다음 단계 문구를 읽는다.');continue;}
   }
   const alternative=controls.find(h=>/선택|맞이|예|계속/.test(h.label));
   if(alternative){await c(alternative.label,'본문을 읽은 뒤 표시된 이어가기 선택을 고른다.',{index:0});continue;}
   await shot(dLabel(day)+'-blocked');throw Error('Unreadable modal path '+top+' '+JSON.stringify(controls.map(x=>x.label)));
  }
  throw Error('Too many modal transitions');
 }
 function cardFields(card){
  let star=Number(card.match(/난이도 ★(\d+)/)?.[1]||99),reward=Number(card.match(/보상 ([\d,]+)/)?.[1]?.replaceAll(',','')||0);
  const days=Number(card.match(/기본\s*(\d+)일/)?.[1]||10),n=Number(card.match(/권장\s*(\d+)명/)?.[1]||99),expiry=Number(card.match(/마감까지\s*(\d+)일/)?.[1]||99);
  const trial=/시험[^(]|통과 시험/.test(card)&&!/시험(판| 도구)/.test(card),war=/ 전쟁 | 평판 -\d/.test(card),special=/대규모| 최종 결전 |지역 보스|영웅 이야기/.test(card);
  return {star,reward,days,n,expiry,trial,war,special};
 }
 function hud(s){
  const a=s.hud.split('\n').map(x=>x.trim());
  const i=a.findIndex(x=>/일차/.test(x));
  return {money:Number((a[i+1]||'').replace(/[^\d-]/g,'')),until:Number((a[i]||'').match(/정산까지 (\d+)/)?.[1]||0),dispatch:a.find(x=>/출격 가능|출격 중/.test(x))||'아직 확인 못 함'};
 }
 async function dispatch(day,coText){
  let s=await vis();
  if(!/금화는 전쟁 의뢰/.test(s.text.slice(0,260)))s=await tab('contracts','길드 목표: 의뢰를 성공시켜 금화와 명성을 얻는다. 표시된 ★, 권장 인원, 보상, 소요일, 기한을 비교한다.');
  const budget=hud(s);
  const max=coText.includes('부관 없음')?4:5;
  const economy=budget.money<360||mode==='scout'&&day%6<=2;
  const list=s.hits.filter(boardButton).map((x,i)=>({...x,i,...cardFields(x.card||'')}));
  const preferred=list.filter(x=>!x.disabled&&x.star<99&&!x.special&&x.n<=max+1).map(x=>{
   let rank=(x.trial?120:0)+(x.war&&economy?13:0)+Math.min(x.reward/(economy?6:14),25)-11*(x.star-1)-x.days*4-(x.n>max?6:0);
   if((day===5||(day===11&&outcomes.loss===0))&&x.star>=3&&x.star<=5&&x.n<=max)rank+=53;
   if(x.expiry<3)rank+=3;
   return {...x,rank};
  }).sort((a,b)=>b.rank-a.rank||a.i-b.i);
  for(const q of preferred.slice(0,7)){
   s=await c('출격 준비','게시판 카드: 「'+q.card+'」. '+(q.trial?'시험 표시를 따라 후보에 올린다.':economy?'주급 대비 금화·소요일을 우선한다.':'인원에 맞는 낮은 ★와 짧은 소요일을 우선한다.')+((day===5||day===11)&&q.star>=3?' 권장 인원이 맞는 높은 ★를 한 번 시험해 별도 경고가 있는지 확인한다.':''),{index:q.i});
   if(!s.dialog)continue;
   const rows=s.text.split('\n').map(x=>x.trim());
   const ready=[];
   for(let i=1;i<rows.length;i++){
    if(/^출격 가능 \d+\//.test(rows[i])){
     const n=Number(rows[i].match(/\d+/)[0]);
     if(n>0)ready.push({name:rows[i-1],n,line:rows[i]});
    }
   }
   ready.sort((a,b)=>b.n-a.n);
   if(!ready.length){await c('취소','준비 창에서 출격 가능 용병단을 고를 수 없어 취소한다.');continue;}
   const row=ready[0];
   if(!s.hits.some(x=>x.label==='출격!'&&!x.disabled))
    s=await op({text:row.name},'준비 창 '+row.name+'의 「'+row.line+'」 및 「용병단을 하나 고르세요」를 따른다.');
   const e=s.text.split('\n').filter(x=>/피로|지침|탈진|부상|난이도|권장|소요|전력|위험|경고|시험/.test(x));
   if(e.some(z=>/탈진|지침|출격 피로/.test(z))&&seen('fatigue-plan'))await shot(dLabel(day)+'-fatigue-plan');
   if(process.env.Q79_EVIDENCE&&day===23&&mode==='scout'&&s.text.startsWith('가도 여관 회담장 경호')&&seen('escort-ambig'))await shot('d23-escort-ambiguous');
   if(q.star>=4&&seen('hard-plan'))await shot(dLabel(day)+'-hard-plan');
   if(!s.hits.some(x=>x.label==='출격!'&&!x.disabled)){await c('취소','출격 버튼이 비활성이라 해당 의뢰를 보류한다.');continue;}
   if(row.n<q.n&&q.star>=3){await c('취소','권장 '+q.n+'명보다 실제 '+row.n+'명으로 부족해 보류한다. 안내가 직접 막는지와는 별개.');continue;}
   await c('출격!','선택 후 최종 표시: '+e.join(' / ')+' · 다른 승산 안내는 확인되지 않음.');
   await modal();
   note(day,'출격',q.card);
   return true;
  }
  note(day,'출격 보류','보이는 의뢰와 출격 가능 인원이 맞지 않거나 용병단이 밖에 있음. '+budget.dispatch);
  return false;
 }
 async function evidenceText(re,file){
  const el=p.getByText(re).filter({visible:true}).first();
  if(!await el.count())return;
  await el.evaluate(x=>x.scrollIntoView({block:'center'})); await shot(file);
 }
 async function facilities(day){
  let s=await tab('facilities','입문 도움말의 시설·증축과 주급을 화면으로 비교한다.');
  await inspect(dLabel(day)+'-facilities');
  const b=hud(s);
  const hs=s.hits.filter(h=>/증축/.test(h.label)&&!h.disabled&&h.card);
  const names=mode==='scout'?['의무실','훈련장','사무실']:['훈련장','의무실','사무실'];
  for(const n of names){
   const x=hs.find(h=>h.card.startsWith(n));
   if(!x)continue;
   const ch=x.card.match(/(\d[\d,]*)\s*증축/);
   const cost=Number((ch?.[1]||x.label.match(/(\d[\d,]*)/)?.[1]||'99999').replaceAll(',',''));
   if(cost>0&&b.money-cost>=240){
    await op({selector:'button',with:x.label,index:Math.max(0,s.hits.filter(h=>h.label===x.label&&h.card===x.card).length-1)},n+' 카드 「'+x.card+'」. 표시 비용 뒤 주급 두 번 정도는 남긴다.');
    await modal();note(day,'증축 시도',x.card);return;
   }
  }
  note(day,'증축 보류','현재 금화 '+b.money+'에서 비용을 빼고 정산 여유를 남기기 어렵거나 조건이 안 됨.');
 }
 for(let j=0;j<34;j++){
  await modal();let s=await vis(),d=s.day,mark=dLabel(d);
  if(d>=30){
   await tab('companies','30일차 현재 직속과 다음 목표를 읽는다.');await shot('d30-companies');
   await tab('contracts','30일차 의뢰판에서 목표나 우선순위를 확인한다.');await shot('d30-contracts');
   await tab('recruit','30일차 접수대의 대장 영입 목표와 필요한 조건을 확인한다.');
   let t=await vis();const f=t.hits.find(h=>h.tag==='SUMMARY'&&/용병대장/.test(h.label));
   if(f&&f.label.includes('펼치기'))await op({selector:'summary',with:'용병대장',index:0},'접수대 하단 「용병대장」을 열어 어떤 조건을 먼저 목표 삼을지 확인한다.');
   await shot('d30-recruit');
   if(process.env.Q79_EVIDENCE){
    await evidenceText(/29일차에 끝남/,'d30-narin-expired');
    if(mode==='scout')await evidenceText(/시험 1\/2.*밀수선 호위/,'d30-moro-active');
   }
   await inspect('d30-terminal');log('done',{d,outcomes});return;
  }
  const payThisDay= d===7||d===8||d===14||d===15||d===21||d===22||d===28||d===29;
  if(payThisDay||[3,4,6,10,13,17,20,24,27].includes(d)){
   await tab('companies','단원 피로와 주급을 확인해 추가 고용/출격/정산 여유를 판단한다.');
   s=await inspect(mark+'-companies');
   if(/출격 피로|피로\s*(주의|탈진|지침|높음)/.test(s.text)&&seen('fatigue-roster'))await shot(mark+'-fatigue-roster');
  }
  const co=s.text.startsWith('직속 용병단')?s.text:'부관 있음';
  if([4,11,18,25].includes(d)){
   try{await facilities(d);}catch(e){note(d,'시설 경로 탐색 실패',String(e).split('\n')[0]);await modal();}
  }
  if([8,15,22,28].includes(d)){
   let t=await tab('recruit','정산마다 후보가 들어오는지, 접수대 ‘용병대장’의 영입 과제와 시험 안내가 바뀌었는지 확인한다.');
   const f=t.hits.find(h=>h.tag==='SUMMARY'&&/용병대장/.test(h.label));
   if(f&&f.label.includes('펼치기'))try{t=await op({selector:'summary',with:'용병대장',index:0},'접수대 하단의 ‘용병대장’에서 공개/시험 상태를 확인한다.');}catch(e){note(d,'대장 펼침 탐색 실패',String(e))}
   await inspect(mark+'-recruit');
   if(process.env.Q79_EVIDENCE&&d===28)await evidenceText(/공개 후 16일 안에 .남은 1일/,'d28-narin-deadline');
   if(seen('rank-goal-'+d))await shot(mark+'-recruit');
  }
  await dispatch(d,co);
  s=await vis();
  if(s.dialog){await modal();s=await vis();}
  if(payThisDay){await inspect(mark+'-before-advance');await shot(mark+'-before-advance');}
  await c('다음 날 ▶','게시판·귀환 일정과 HUD 정산일까지 남은 날을 확인 후 하루 진행.',{root:'all'});
  await modal();const n=await vis();
  if(n.day<=d)throw Error('Day did not advance: '+d+' → '+n.day);
  if(payThisDay)await inspect(dLabel(n.day)+'-after-advance');
  if(d===7&&process.env.Q79_PAY){
   await tab('log','이번 주 정산의 실제 지출과 이탈을 ‘일지’에서 확인한다.');
   await inspect('d08-pay-log');await shot('d08-pay-log');
   log('done',{d:n.day,outcomes});return;
  }
 }
 throw Error('D30 not reached');
};
