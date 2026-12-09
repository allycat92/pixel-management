'use strict';
const fs=require('node:fs'),{start}=require('./q83_trace.cjs');
const [url,root,file]=process.argv.slice(2),save=JSON.parse(fs.readFileSync(file,'utf8'));
(async()=>{
 for(const w of [390,1280]){
 const {b,p,modal,body,snap,act,ready,shot,log}=await start(url+'?scout=1',root+'/'+w,w,save);
 const tab=(id)=>act(p.locator('[data-tab='+id+']'),(_,a)=>a.tab===id&&!a.tip,'activate '+id);
 const close=()=>act(body.getByRole('button',{name:/^(닫기|확인)$/}).last(),'close','닫기');
 try{
  await tab('contracts');
  const pay=p.locator('.hud-stat').filter({hasText:'정산 예정'});
  await act(pay.locator('.tip-q'),(a,z)=>!!z.tip&&!z.tip.clipped&&z.tab===a.tab,'HUD 정산 ?는 설명만');
  await act(pay.locator('.hud-stat-sub'),(_,a)=>a.tab==='companies'&&!a.tip,'정산 글 부분 탭은 용병단으로');
  await tab('contracts');
  if(w===390){
   await act(pay.locator('.hud-stat-sub'),(a,z)=>!!z.tip&&!z.tip.clipped&&z.tab===a.tab,'정산 글 650ms 길게 누르기: 이동 없이 설명',{kind:'hold'});
   await tab('companies');
  }
  const member=p.locator('.mrow .mtags [title^="피로"]').filter({hasText:/양호|피곤|탈진|지침/}).first();
  if(await member.count()){
   await act(member,'open','명단 피로 칩의 짧은 탭은 인물 상세로');
   const fat=body.locator('.tip-q').filter({hasText:'?'}).first();
   if(await fat.count()){
    await act(fat,'tip','상세의 ?로 피로 설명');
    await shot('fatigue-tip');
   }
   await close();
   if(w===390){
    await act(member,(a,z)=>!!z.tip&&!z.modal,'명단 피로 칩 650ms 길게 누르면 설명만',{kind:'hold'});
    await tab('recruit');
   }
  }
  await tab('recruit');
  const pros=p.locator('.prospect-head[aria-expanded]').filter({has:p.locator('.prospect-chips [title]')}).first();
  if(await ready(pros)){
   const chip=pros.locator('.prospect-chips [title]').first();
   const label=await chip.innerText();
   const st=await pros.getAttribute('aria-expanded');
   await act(chip,'no-tip','지원자 특성·성장 칩 탭으로 펼침 토글: '+label);
   const evolved=await pros.getAttribute('aria-expanded');
   log('prospect',{before:st,after:evolved,chip:label});
   if(w===390){
    await act(chip,(a,z)=>!!z.tip&&!z.modal,'지원자 칩 650ms 길게 누르면 설명만',{kind:'hold'});
    log('prospect-held',{expanded:await pros.getAttribute('aria-expanded')});
   }
  }
  if(w===390){
   const menu=p.locator('#menu-btn');
   const a=await act(menu,(_,z)=>!z.modal&&!z.tip,'설명 없는 메뉴 버튼 650ms 길게 누르기',{kind:'hold'});
   if(a.after.modal){await shot('hold-menu');await close();}
  }
  await tab('companies');
  await act(pay.locator('.tip-q'),'tip','? 말풍선 뒤 메뉴 열어 잔류 여부 확인');
  await act(p.locator('#menu-btn'),(_,z)=>z.modal&&!z.tip,'메뉴가 열리면 이전 말풍선은 닫힘');
  await close();
 }catch(e){log('harness-error',{error:String(e)});console.error(w,String(e));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
