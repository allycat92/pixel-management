'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),{chromium}=require('playwright');
const [url,out,fixtures]=process.argv.slice(2);
if(!url||!out||!fixtures)throw Error('D59-edge-ui.cjs URL OUT BOT-FIXTURES');
fs.mkdirSync(out,{recursive:true});
const seedFiles=fs.readdirSync(fixtures).filter(x=>/^(basic|scout)-.*-whisper-quest\.json\.gz$/.test(x));
const read=f=>JSON.parse(z.gunzipSync(fs.readFileSync(path.join(fixtures,f))));
const chosen=['basic','scout'].map(c=>seedFiles.find(f=>f.startsWith(c+'-')&&f.includes('demonhunter'))||seedFiles.find(f=>f.startsWith(c+'-'))).filter(Boolean);
const sleep=n=>new Promise(r=>setTimeout(r,n));
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const result={starters:[],whispers:[],errors:[]};
 const save=()=>fs.writeFileSync(path.join(out,'edge.json'),JSON.stringify(result,null,2));
 const opts={viewport:{width:1280,height:950}};
 async function page(){const ctx=await b.newContext(opts),p=await ctx.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>result.errors.push(e.message));return [ctx,p];}
 try{
 if(process.env.D59_STARTERS_FROM){result.starters=JSON.parse(fs.readFileSync(process.env.D59_STARTERS_FROM)).starters;if(result.starters.length!==9||result.starters.some(r=>!r.ok))throw Error('incomplete starter proof');save();}else{
 const [C,P]=await page();await P.goto(url,{waitUntil:'domcontentloaded'});await P.waitForFunction(()=>typeof STARTER_CAPTAINS!=='undefined');
 const names=await P.evaluate(()=>STARTER_CAPTAINS.map(k=>[k,CAPTAINS[k].name]));await C.close();
 for(const [key,name] of names){
  const [ctx,p]=await page();
  try{
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.getByRole('button',{name:new RegExp('^'+name+'. 시작한다$')}).click();
   const r=await p.evaluate(k=>({d:Game.state.day,status:Game.state.captains[k].status,chosen:Game.state.mercs.some(m=>m.cap===k),others:STARTER_CAPTAINS.filter(x=>x!==k&&Game.state.captains[x].status==='lost').length}),key);
   result.starters.push({key,name,...r,ok:r.d===1&&r.chosen&&r.status==='joined'&&r.others===8});
  }catch(e){result.starters.push({key,name,fail:String(e)});}
  finally{await ctx.close();save();}
 }
 }
 for(const file of chosen){
  const {s,cohort,key,seed,day}=read(file),o={file,cohort,key,seed,day,closed:[]},[ctx,p]=await page();
  const M=p.locator('#modal:not(.hidden) .modal-body'),P=p.locator('#panel'),act=n=>p.getByRole('button',{name:n,exact:typeof n==='string'}).first().click(),tab=n=>p.locator('.tab[data-tab='+n+']').click();
  async function drain(){
   for(let i=0;i<65;i++){
    if(!await M.isVisible()){await sleep(40);if(!await M.isVisible())return;}
    const d=await p.evaluate(()=>{const sl=Game.state.reportSlot;return {name:sl?.item?.title,k:sl?.item?.captain,line:sl?.line};});o.closed.push(d);
    if(d.k===key&&d.name?.includes('합류')&&d.line===0)await p.screenshot({path:path.join(out,'whisper-'+cohort+'-joined.jpg'),type:'jpeg',quality:72});
    const c=M.getByRole('button',{name:/^(다음\s*[▶▷]?|확인|계속|닫기|결과 보기|돌아가기|건너뛰기)$/}).last();
    if(!await c.isVisible())throw Error((await M.innerText()).slice(0,300));
    if(await c.isEnabled())await c.click();await sleep(35);
   }
   throw Error('report queue stalled');
  }
  try{
   s.over=null;s.reportSlot=null;s.pendingReports=s.pendingReports.filter(x=>x.captain===key);
   s.settings.battle=false;
   // Keep the exact earned recruit order and active Whisper card from bot play. Only the controlled return and selected unit readiness are adjusted.
   await p.addInitScript(s=>localStorage.setItem('pixel-guild-save-v4',JSON.stringify(s)),s);
   await p.goto(url+(cohort==='scout'?'?scout=1':''),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.tiebreak?.heroes?.length);
   await drain();
   const q=await p.evaluate(k=>{
    const s=Game.state,g=Game,c=g.ownCompanies().find(c=>!c.missionId&&g.members(c).length)||g.ownCompanies().find(c=>g.members(c).length);
    if(!c)throw Error('no free owned company');
    if(c.missionId){const id=c.missionId;s.missions=s.missions.filter(x=>x.id!==id);c.missionId=null;}g.members(c).forEach(m=>{m.status='idle';m.missionId=null;m.injury=0;m.fatigue=0;});s.resolve='roll';
    const q=s.contracts.find(x=>x.tbRecruit===k);return {id:q?.id,title:q?.title,name:c.name,busy:g.capBusy(),chapter:s.captains[k].ch};
   },key);
   o.board=q;
   if(!q.id||q.busy.length!==1||q.busy[0]!==key)throw Error('whisper card not present as sole active recruit');
   await tab('contracts');await P.locator('[data-fkey="dispatch-'+q.id+'"]').click();
   const go=M.getByRole('button',{name:'출격!',exact:true});
   if(!await go.isEnabled())await M.getByText(q.name,{exact:true}).first().click();
   await go.click();
   await p.evaluate(id=>{const m=Game.state.missions.find(x=>x.contract.id===id);if(!m||m.spec?.bm)throw Error('fixture did not dispatch in roll mode');m.chance=1;m.returnDay=Game.state.day+1;},q.id);
   await p.locator('#next-day').click();await drain();
   o.check=await p.evaluate(k=>{const s=Game.state,h=s.tiebreak.heroes.find(h=>h.cap===k);return [s.day,s.captains[k].status,h.joined,s.mercs.some(m=>m.cap===k),Game.capBusy()];},key);
   o.ok=o.check[1]==='joined'&&o.check[2]===o.check[0]&&o.check[3]&&o.check[4].length===0&&o.closed.some(x=>x.k===key&&x.name?.includes('합류'));
  }catch(e){o.fail=String(e.stack||e);o.last=await p.locator('body').innerText().then(x=>x.slice(0,950)).catch(()=>null);}
  finally{result.whispers.push(o);await ctx.close();save();}
 }
 }finally{await b.close();}
 console.log(JSON.stringify({starters:result.starters.map(r=>[r.key,r.ok,r.fail]),whispers:result.whispers.map(r=>[r.key,r.cohort,r.ok,r.fail?.split('\n')[0]]),errors:result.errors}));
})().catch(e=>{console.error(e);process.exit(1);});
