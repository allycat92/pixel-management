'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url,out,input]=process.argv.slice(2);
if(!url||!out||!input)throw Error('Q131-battle-ui.cjs URL OUT FINALS_INPUT.json');
fs.mkdirSync(out,{recursive:true});const pack=JSON.parse(fs.readFileSync(input));
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const o={cases:[],network:[],errors:[]}, save=()=>fs.writeFileSync(path.join(out,'battle.json'),JSON.stringify(o,null,2));
 try{
 const ctx=await b.newContext({viewport:{width:1280,height:920}}),p=await ctx.newPage();p.setDefaultTimeout(5500);
 p.on('pageerror',e=>o.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)o.network.push([r.status(),new URL(r.url()).pathname]);});
 await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state);
 await p.evaluate(()=>{Game.chooseStarter('blademaster');Game.state.reportSlot=null;Game.state.pendingReports=[];UI.closeModal();window.base131=structuredClone(Game.state);});
 const M=p.locator('#modal:not(.hidden) .modal-body');
 for(const [kind,items] of Object.entries({report:pack.reports,final:pack.finals})){
  for(const [label,cell] of Object.entries(items)){
   const r={label,kind,source:cell.file,day:cell.r.day,q:cell.r.quest.id,phases:[]};o.cases.push(r);
   try{
    await p.evaluate(([c,k,label])=>{
     try{Battle.stop();}catch(e){}
     Game.state.reportSlot=null;Game.state.pendingReports=[];UI.closeModal();
     const G=Game,s=G.state=structuredClone(window.base131);s.pendingReports=[];s.reportSlot=null;s.over=null;s.settings.battle=false;s.guildName=label.includes('demons')?'M':'팀7';
     s.day=c.day||120;
     if(c.final){
      const f=c.final; s.calamity=f.cal;
      const gs=[...f.duels.flatMap(d=>d.spec.groups.filter(g=>g.side===0)),...(f.raid?.spec.groups||[]).filter(g=>g.side===0)];
      const seen=new Set(s.companies.map(o=>o.id));
      for(const g of gs)if(g.companyId!=null&&!seen.has(g.companyId)){seen.add(g.companyId);s.companies.push({id:g.companyId,own:true,name:g.name,size:g.units.length});}
      c.notes=[];G.kingsNotes(c);
     }
     s.reportSlot={item:c,stage:k==='final'?'battle':'report'};G.emit();
    },[cell.r,kind,label]);
    await M.waitFor({state:'visible'});
    if(kind==='final'){
     for(let i=0;i<16;i++){
      const point=await M.evaluate(m=>{
       const h=m.querySelector('.battle-title'),g=m.querySelector('.gather-card'),txt=(e)=>e?.innerText||null;
       if(g)return {phase:'gather',t:txt(g.querySelector('h2')),say:txt(g.querySelector('.gather-text'))};
       if(h)return {phase:'battle',t:txt(h),say:txt(m.querySelector('.battle-say'))};
       if(m.querySelector('.kings-report,.report-banner'))return {phase:'report'};
       return {phase:'unknown',t:m.innerText.slice(0,170)};
      });
      if(point.phase==='report')break;
      if(point.phase==='unknown')throw Error('unexpected final frame '+point.t);
      r.phases.push(point);
      const qs=point.phase==='gather'?'.gather-card .modal-actions button.primary':'.modal-actions button';
      if(point.phase==='gather'){
       if((label==='beasts-raid-joined'||label==='deep-raid-alone')&&i>0)await p.screenshot({path:path.join(out,label+'-gather.jpg'),type:'jpeg',quality:70});
       await M.locator(qs).click();
      }else{
       if(label==='beasts-raid-joined'&&i===0)await p.screenshot({path:path.join(out,label+'-duel.jpg'),type:'jpeg',quality:70});
       await M.getByRole('button',{name:/^(이 전투 건너뛰기|결과 보기)/}).first().click();
      }
      try{await p.waitForFunction(data=>{const m=document.querySelector('#modal:not(.hidden) .modal-body');return m&&((m.querySelector('.gather-card h2,.battle-title')?.textContent??null)!==data.t);},point,{timeout:1700});}catch(e){}
     }
    }
    r.text=await M.innerText();r.notes=await M.evaluate(m=>[...m.querySelectorAll('li,.report-note,.kings-stage,.kb-note')].map(x=>x.innerText));
    r.summary=cell.r.outcome;
   }catch(e){r.error=String(e.stack);}
   save();console.log(JSON.stringify([label,r.phases.length,r.error?.split('\n')[0]||null]));
  }
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
