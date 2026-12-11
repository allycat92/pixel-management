'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url,out]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
 const ctx=await b.newContext({viewport:{width:1100,height:900}});const p=await ctx.newPage();p.setDefaultTimeout(10000);
 const M=p.locator('#modal:not(.hidden) .modal-body'), rows=[];
 await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state);
 await p.evaluate(()=>{Game.chooseStarter('blademaster');Game.state.reportSlot=null;Game.state.pendingReports=[];UI.closeModal();window.nameTest=structuredClone(Game.state);});
 for(const n of ['M','L','강철단','푸른새','팀7','팀2','A']){
  await p.evaluate(()=>{Game.state.reportSlot=null;Game.state.pendingReports=[];Game.state=structuredClone(window.nameTest);Game.emit();UI.closeModal();});
  await p.locator('#menu-btn').click();
  await p.locator('#guild-name-input').fill(n);await M.getByRole('button',{name:'변경',exact:true}).click();
  await M.getByRole('button',{name:'닫기',exact:true}).click();
  const accepted=await p.locator('#guild-name').innerText();
  await p.evaluate(()=>{
   const k='kai',i=Game.heroChapters(k).findIndex(x=>x.choice?.prompt?.includes('{guild}')),s=Game.state;
   s.heroes[k]={ch:i,hired:true,appeared:true,dead:false};s.mercs.push(Game.makeHero(k,()=>.6));
   Game.completeStory({hero:k,ch:i});Game.emit();
  });
  for(let i=0;i<20&&!await M.locator('.choice-prompt').isVisible();i++){
   await M.locator('.modal-actions button.primary').click();
  }
  const choice=await M.locator('.choice-prompt').innerText();
  if(n==='M'||n==='팀7')await p.screenshot({path:path.join(out,'choice-'+n+'.jpg'),type:'jpeg',quality:74});
  await p.evaluate(()=>{
   Game.state.reportSlot=null;Game.state.pendingReports=[];UI.closeModal();
   Game.endGame('conquest',{f:'clans',tier:'ally',vars:{f:FACTIONS.clans.name,n:45}});Game.emit();
  });
  const end=(await M.innerText()).split('\n').find(l=>l.includes('오랜 벗'));
  if(n==='M')await p.screenshot({path:path.join(out,'conquest-M.jpg'),type:'jpeg',quality:74});
  const ri=await p.evaluate(n=>['이/가','을/를','은/는','과/와','으로/로'].map(s=>{const [a,b]=s.split('/'); return [s,Game.fillText('{n:'+s+'}',{n}),josa(n,a,b)];}),n);
  rows.push({n,accepted,choice,end,ri});fs.writeFileSync(path.join(out,'names.json'),JSON.stringify(rows,null,2));
 }
 console.log(JSON.stringify(rows));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
