'use strict';
// Read-only handler catalog + physical edge taps in disposable copies of QA sessions.
const fs=require('node:fs'),{chromium}=require('playwright');
const [base,out,dir,w0='390',names='tabs,details,scout,report']=process.argv.slice(2),w=+w0,mobile=w<500;
const sel='button,input[type=checkbox],[role=button],a,[role=radio],[role=checkbox],summary';
const raw=n=>JSON.parse(fs.readFileSync(dir+'/'+n+'.json','utf8'));
const origin=new URL(base).origin;
function storage(data){
 if(!data)return undefined;
 if(data.origins)return {...data,origins:data.origins.map(o=>({...o,origin}))};
 return {cookies:[],origins:[{origin,localStorage:[{name:'pixel-guild-save-v4',value:JSON.stringify(data.save||data)}]}]};
}
const all=(o,n,z)=>fs.appendFileSync(o+'/'+n+'.jsonl',JSON.stringify(z)+'\n');
const pick=/Game\.(?!emit\b|className\b|captainPhase\b|capWaitText\b|scoutProvinceLine\b)(assign|setAide|setResolve|dispatch|nextDay|skipToReturn|useHerb|dropBackup|buy|buyHerb|upgrade|buildBranch|feast|renameCompany|disbandCompany|createCompany|dismiss|renewCompany|contractCompany|scout\w+|staff\w+|hire\w*|cap\w+|sponsorOperation|sell|equip|unequip|save|set\w+|refine|master|promote)\b|finishSlot|armButton|newGameNow|startNewGame|replay(Final|Battle)|\bnext\b|^\(\) => done\(\)|\.onDone\b/;
const lab=/결과 보기|다시 보기|이어 보기|[탐구]색 출발|승급|갈림|합격|토벌전|^확인$|구입|후원|배치|배속|부관으로|보관한 옛 저장 지우기|보내고|재계약|쓰지 않고|장착|해제|증축|연회|약초|수소문|고용|교체/;
const actionType=(h,l)=>{
 const m=h.match(/Game\.(assign|setAide|setResolve|dispatch|nextDay|skipToReturn|useHerb|dropBackup|buyHerb|buy|upgrade|buildBranch|feast|renameCompany|disbandCompany|createCompany|dismiss|renewCompany|contractCompany|scoutInspect|staffInspect|staffHire|scoutHireStaff|scoutHire|scoutHunt|scoutSend|scoutRefresh|hireUnit|hire|capTrialFee|capTrialPay|capTrialPass|capEventJoin|sponsorOperation|sell|equip|unequip|refine|master|promote)\b/);
 if(m)return (m[1]==='scoutHunt'&&!/수배/.test(l)?'scoutSend':m[1])+(/신병|숙련병|부관으로|대원 칸으로|지휘 맡기기|배속|옮기기|빼기|맞바꾸기/.test(l)?':'+(l.match(/신병|숙련병|부관으로|대원 칸으로|지휘 맡기기|배속|옮기기|빼기|맞바꾸기/)||[])[0]:'');
 if(/Game\.save/.test(h))return 'save:'+l;
 if(/confirmBox|finishSlot|replay|\bnext\b/.test(h)||lab.test(l))return l.replace(/[\d,]+\s*(금|Lv\.?\s*)?/g,'#').trim();
 return null;
};
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{for(const pack of names.split(',')){
  const work=out+'/'+w+'/'+pack;fs.mkdirSync(work,{recursive:true});const log=(k,x)=>all(work,k,x);
  const fx={tabs:'legend',details:'deep',scout:'company',report:'pay-start',brook:'external-start',equip:'deep',aide:'external-start',mission:'dispatch',legacy:'backup',result:'result',map:'company',sponsor:'legend',replay:'replay',reserve:'legend',promotion:'deep',injury:'injury',facilities:'company',staff:'company'}[pack];
  const seed=+(process.env.Q85_SEED||74001),ctx=await b.newContext({viewport:{width:w,height:w===360?780:mobile?844:900},isMobile:mobile,hasTouch:mobile,storageState:storage(raw(fx))});
  await ctx.addInitScript(seed=>{
   const base=EventTarget.prototype.addEventListener;
   const handlers=new WeakMap();window.qaAuditHandlers=handlers;
   EventTarget.prototype.addEventListener=function(type,fn,options){
    if((type==='click'||type==='change')&&typeof fn==='function'&&this instanceof Element){
     const a=handlers.get(this)||[];a.push({type,src:Function.prototype.toString.call(fn)});handlers.set(this,a);
    }
    return Reflect.apply(base,this,[type,fn,options]);
   };
   let a=seed;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
  },seed);
  const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);
  p.setDefaultTimeout(4000);p.on('pageerror',e=>log('error',{page:e.message}));
  const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
  const bt=(n,s=p)=>s.getByRole('button',{name:n,exact:typeof n==='string'}).filter({visible:true}).first();
  const go=async l=>{if(!await l.count()||!await l.isEnabled())return false;if(mobile)await l.tap();else await l.click();await p.waitForTimeout(110);return true;};
  const tab=n=>go(p.locator('[data-tab="'+n+'"]'));
  const snap=()=>p.evaluate(()=>{
   const s=Game.state, m=document.querySelector('#modal:not(.hidden) .modal-body');
   return {state:s,modal:m?(m.querySelector('h1,h2,h3')?.textContent||m.querySelector('p')?.textContent||m.innerText.split('\n')[0]||'').trim():null,battle:!!document.querySelector('#modal:not(.hidden) .battle'),backup:Game.saveBackups().map(x=>x.key),arm:[...document.querySelectorAll('.refine-open,.ext-pay-warn,.choice-box .guard.primary')].map(x=>x.innerText.trim().slice(0,100))};
  });
  const drain=async()=>{
   for(let j=0;j<25&&await modal.isVisible();j++){
    const l=bt(/^(확인|닫기|다음 ▶|나중에 정하기|계속하기|결과 보기 ▶▶|이 전투 건너뛰기 ▶▶|모두 건너뛰기)$/,body);
    if(!await go(l))return;
    await p.waitForTimeout(360);
   }
  };
  async function inventory(){
   const els=await p.evaluate(sel=>{
    const pack=[...document.querySelectorAll(sel)],vis=document.querySelector('#modal:not(.hidden) .modal-body'),battle=document.querySelector('#battle-screen:not(.hidden)');
    return pack.map((e,i)=>{
     const rect=e.getBoundingClientRect();
     if(e.title==='테스트플레이 도구')return null;
     if(!rect.width||!rect.height||getComputedStyle(e).visibility==='hidden'||(vis&&!vis.contains(e)&&!(battle&&battle.contains(e))))return null;
     const src=window.qaAuditHandlers.get(e)||[];
     const label=(e.innerText||e.getAttribute('aria-label')||e.labels?.[0]?.innerText||e.title||'').trim().replace(/\s+/g,' ').slice(0,180);
     return {i,id:e.id,label,src,guard:e.classList.contains('guard'),off:e.disabled||e.getAttribute('aria-disabled')==='true',cls:typeof e.className==='string'?e.className:'',tag:e.tagName,height:rect.height};
    }).filter(Boolean);
   },sel);
   return els;
  }
  async function measure(scene){
   const els=await inventory(), choices=new Map();
   for(const e of els){
    const h=e.src.map(r=>r.src).join('\n');
    if(!pick.test(h)&&!lab.test(e.label)&&!['next-day','skip-day'].includes(e.id))continue;
    const k=e.id==='next-day'?'nextDay':e.id==='skip-day'?'skipToReturn':actionType(h,e.label);
    if(scene==='hud'&&!['next-day','skip-day'].includes(e.id))continue;
    if(!k)continue;
    const signature=k+'|'+e.guard+'|'+e.tag;
    if(!choices.has(signature)||choices.get(signature).off&&!e.off)choices.set(signature,{...e,k,h});
   }
   log('controls',{scene,day:(await snap()).state.day,total:els.length,choices:[...choices.values()].map(({h,...s})=>s)});
   for(const v of choices.values()){
    if(v.off)continue;
    for(const [side,delta] of [['up',4],['down',4],['left',2],['right',2],['up',1],['down',1],['left',1],['right',4]]){
     const l=p.locator(sel).nth(v.i);
     const same=await l.evaluate(e=>(window.qaAuditHandlers.get(e)||[]).map(r=>r.src).join('\n')).catch(()=>null);
     if(v.h!==same){log('notes',{scene,k:v.k,skip:'layout replaced',side,delta});break;}
     await l.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})).catch(()=>{});
     await p.waitForTimeout(85);
     const a=await l.evaluate(e=>{
      const r=e.getBoundingClientRect(),t=getComputedStyle(e).transform;
      const tr=t&&t!=='none'?new DOMMatrixReadOnly(t):{e:0,f:0};
      return {x:r.x-tr.e,y:r.y-tr.f,width:r.width,height:r.height,active:tr.e!==0||tr.f!==0};
     }).catch(()=>null);
     if(!a)break;
     const x=side==='left'?a.x-delta:side==='right'?a.x+a.width+delta:a.x+a.width/2;
     const y=side==='up'?a.y-delta:side==='down'?a.y+a.height+delta:a.y+a.height/2;
     const beforeHit=await p.evaluate(([x,y,sel])=>{const hit=document.elementFromPoint(x,y);window.auditClicks=[];return {ok:!!hit,btn:hit?.closest(sel+',label')?.textContent.trim().slice(0,60),tag:hit?.tagName};},[x,y,sel]);
     if(!beforeHit.ok||beforeHit.btn){log('notes',{scene,k:v.k,skip:'out of screen or another visible control',side,delta,beforeHit});continue;}
     const before=await snap();
     if(mobile){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
     else await p.mouse.click(x,y);
     await p.waitForTimeout(45);
     const after=await snap(),clicks=await p.evaluate(()=>window.auditClicks);
     const changes=Object.keys(before.state).filter(k=>JSON.stringify(before.state[k])!==JSON.stringify(after.state[k]));
     const ui=before.modal!==after.modal||before.battle!==after.battle||before.arm.join()!==after.arm.join()||before.backup.join()!==after.backup.join();
     log('probes',{scene,k:v.k,label:v.label,guard:v.guard,side,delta,x,y,beforeHit,clicks,changes,ui,beforeGold:before.state.gold,afterGold:after.state.gold,rect:a,beforeModal:before.modal,afterModal:after.modal});
     if(changes.length||ui){
      await p.screenshot({path:work+'/'+scene+'-outside-'+v.i+'.jpg',type:'jpeg',quality:68}).catch(()=>{});
      if(before.modal!==after.modal&&await modal.isVisible()&&!before.modal){
       await go(bt(/^(취소|닫기|뒤로)$/,body));
      }
      else if(ui)break;
     }
    }
   }
  }
  try{
   const s=storage(raw(fx));
   const record=JSON.parse(s.origins[0].localStorage.find(x=>x.name==='pixel-guild-save-v4').value);
   await p.goto(base+(record.scoutRule?'?scout=1':''),{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
   await p.evaluate(()=>{
    for(const type of ['click','touchstart','touchend'])document.addEventListener(type,e=>{
     if(!window.auditClicks)return;
     const t=e.target.closest?.('button,input,a,[role=button]');const f=e.changedTouches?.[0];
     window.auditClicks.push({type,label:(t?.innerText||t?.id||'').trim().slice(0,95),guard:t?.classList.contains('guard'),x:f?.clientX??e.clientX,y:f?.clientY??e.clientY});
    },{capture:true,passive:true});
   });
   if(pack==='injury'&&await bt(/모두 건너뛰기/).count())await go(bt(/모두 건너뛰기/));
   if(pack!=='replay')await drain();
   if(pack==='tabs'||pack==='scout'){
    await measure('hud');
    for(const name of ['companies','contracts','recruit','facilities','shop','factions','map','history','log']){
     if(await tab(name)){
      if(name==='recruit'&&pack==='scout'){
       for(const box of (await p.locator('details:not([open]) summary').all()).slice(0,20))if(await box.isVisible())await go(box).catch(()=>{});
      }
      await measure(name);
     }
    }
   }else if(pack==='details'||pack==='equip'||pack==='aide'||pack==='brook'||pack==='promotion'||pack==='injury'){
    await tab('companies');
    if(pack==='injury'){
     await tab('shop');await go(bt(/35 구입/));await tab('companies');
     const id=await p.evaluate(()=>Game.state.mercs.find(x=>x.status==='injured')?.id);
     if(id&&await go(p.locator('[data-fkey=merc-'+id+']').first()))await measure('injured');else log('notes',{skip:'injured unit not rendered'});
    }else if(pack==='aide'){
     if(await go(p.locator('button[data-fkey^=aide-]:enabled').first())){await measure('aide-pick');await drain();}
    }else{
     const ids=await p.evaluate(()=>Game.state.mercs.filter(m=>m.status!=='quest').map(m=>m.id));
     const cards=p.locator(ids.map(id=>'[data-fkey="merc-'+id+'"]').join(',')).filter({visible:true});
     const max=pack==='brook'?4:5;
     for(let j=0;j<Math.min(await cards.count(),max);j++){
      const open=async()=>{
       for(let k=0;k<4&&await modal.isVisible();k++){
        const close=bt(/^(취소|닫기|뒤로)$/,body);
        if(!await go(close))await p.keyboard.press('Escape');
       }
       return await go(cards.nth(j)).catch(()=>false)&&await modal.isVisible();
      };
      if(pack!=='equip'&&await open())await measure('merc-'+j);
      for(const [name,pat] of [['transfer','이동'],['equip','장비'],['promotion',/^(승급|최상급 승급)$/],['dismiss','해고']]){
       if(pack==='equip'&&name!=='equip')continue;
       if(!await open()||!await go(bt(pat,body)))continue;
       if(name==='equip'&&pack==='equip'){
        const l=bt('장착',body);
        if(await l.count())await go(l);
       }
       await measure(name+'-'+j);
      }
     }
    }
   }else if(pack==='report'){
    await go(p.locator('#next-day'));await measure('payroll');
   }else if(pack==='legacy'){
    await go(p.locator('#menu-btn'));await measure('menu');
   }else if(pack==='mission'){
    await tab('contracts');await go(p.locator('[data-fkey=dispatch-263]'));await go(body.locator('[data-fkey=co-77]'));
    await measure('dispatch');
   }else if(pack==='facilities'){
    await tab('facilities');await measure('build-upgrade');
   }else if(pack==='staff'){
    await tab('recruit');await measure('scout-staff');
   }else if(pack==='map'){
    await tab('map');
    const eligible=await p.evaluate(()=>[...document.querySelectorAll('#map-region option')].map(x=>x.value).filter(k=>Game.canBranch(k)));
    log('map-eligible',{eligible});
    if(eligible.length){await p.locator('#map-region').selectOption(eligible[0]);await measure('branch');}
   }else if(pack==='sponsor'){
    await tab('contracts');
    if(await go(bt(/후원/))){await measure('sponsor');}
   }else if(pack==='reserve'){
    await tab('recruit');await go(bt(/신병 Lv/));
    await tab('companies');
    const l=bt(/예비.*배속|^배속$/);
    if(await go(l)){await measure('reserve-assign');}
   }else if(pack==='result'){
    await go(p.locator('#next-day'));
    if(await bt(/결과 보기/).count()==0)await p.waitForTimeout(850);
    await measure('battle-result');
    if(await go(bt(/결과 보기/)))await measure('battle-report');
   }else if(pack==='replay'){
    if(await go(bt(/모두 건너뛰기/))||await go(bt(/결과 보기/)))await p.waitForTimeout(350);
    await measure('final-replay');
   }
   log('done',{pack,w});
  }catch(e){log('failure',{error:String(e)});}finally{await ctx.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
