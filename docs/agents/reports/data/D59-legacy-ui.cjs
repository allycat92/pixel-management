'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url,out='/tmp/d59/legacy']=process.argv.slice(2); fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{for(const modern of [true,false]){
  const x=await b.newContext({viewport:{width:1280,height:900}}),p=await x.newPage();
  try{
   await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state);
   const r=await p.evaluate(modern=>{
    const g=Game,k='shadowlord';g.clearSave();g.newGame('roll');g.chooseStarter('blademaster');
    let s=g.state;s.settings.battle=false;s.day=100;s.tiebreak=null;s.pendingReports=[];s.reportSlot=null;
    const cs=s.captains[k];Object.assign(cs,{status:'pursuing',ch:1,open:88});
    if(modern)Object.assign(cs,{ready:95,rumor:96,met:97});else delete s.capRumor;
    g.completeCaptainChapter({key:k,ch:1},()=>.5);
    const m=s.mercs.find(x=>x.cap===k),joined=cs.status==='joined'&&!!m;
    g.dismiss(m.id);s.day=110;const lost=s.captains[k].status;
    s.pendingReports=[];s.reportSlot=null;
    g.save();if(!g.load())throw Error('test save did not load');s=g.state;
    // Controlled selection: isolate the one candidate rather than waiting for the one-time world event's random pick.
    CAPTAIN_PHASES.flatMap(x=>x.list).filter(x=>x!==k).forEach(x=>{s.captains[x].status='joined';});
    const candidates=g.tbCands(),tb=g.fireTiebreak(candidates[0]);
    const hp=s.tiebreak?.heroes?.findIndex(h=>h.cap===k)??-1, status=s.captains[k].status;
    const can=hp>=0?g.tbBranches(hp):[];
    let report=null;
    if(hp>=0){
     const h=s.tiebreak.heroes[hp];h.status='beaten';h.day=s.day;h.level=8;
     s.pendingReports=[];s.reportSlot={item:{special:'tbChoice',hero:hp,name:h.name,f:s.tiebreak.f}};
     report=hp;
    }
    g.emit();UI.closeModal();
    return {modern,candidates,joined,lost,status,loc:s.captains[k].loc,capRumor:s.capRumor,hero:hp,can,report};
   },modern);
   if(!modern&&r.hero>=0){
    const M=p.locator('#modal:not(.hidden) .modal-body');
    const target=M.getByRole('button',{name:/^영입/}).first();
    await target.waitFor({state:'visible',timeout:5000});r.option=await target.innerText();await p.screenshot({path:path.join(out,'legacy-rehire-option.jpg'),type:'jpeg',quality:70});await target.click();await p.waitForTimeout(430);await target.click();
    
    r.after=await p.evaluate(()=>{const s=Game.state,h=s.tiebreak.heroes.find(x=>x.cap==='shadowlord'),q=s.contracts.find(c=>c.tbRecruit==='shadowlord');return {branch:h.branch,recruit:h.recruit,id:q?.id};});
    const clear=async()=>{for(let i=0;i<40&&await M.isVisible();i++){const a=M.getByRole('button',{name:/^(다음 ?▶|확인|닫기|계속)$/}).last();if(!await a.isVisible())throw Error((await M.innerText()).slice(0,500));await a.click();await p.waitForTimeout(40);}};
    await clear();await p.locator('.tab[data-tab=contracts]').click();
    await p.locator('[data-fkey="dispatch-'+r.after.id+'"]').click();
    const fire=M.getByRole('button',{name:'출격!',exact:true});
    if(!await fire.isEnabled()){const n=await p.evaluate(()=>Game.ownCompanies()[0].name);await M.getByText(n,{exact:true}).first().click();}
    await fire.click();
    await p.evaluate(id=>{const s=Game.state,m=s.missions.find(m=>m.contract.id===id);if(!m||m.spec?.bm)throw Error('missing roll fixture');m.returnDay=s.day+1;m.chance=1;},r.after.id);
    await p.locator('#next-day').click();await clear();
    r.final=await p.evaluate(()=>{const s=Game.state,h=s.tiebreak.heroes.find(x=>x.cap==='shadowlord');return {d:s.day,status:s.captains.shadowlord.status,registered:s.mercs.some(m=>m.cap==='shadowlord'),joined:h.joined};});
    
   }
   console.log(JSON.stringify(r));
  }catch(e){console.log(JSON.stringify({modern,fail:String(e.stack)}));}
  finally{await x.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
