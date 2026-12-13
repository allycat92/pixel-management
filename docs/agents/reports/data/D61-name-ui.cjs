'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [url,out]=process.argv.slice(2);if(!url||!out)throw Error('URL OUT');
fs.mkdirSync(out,{recursive:true});
const want=[['seraphine','exsaint','파문 성녀'],['kai','silverscout','은빛 순찰자'],['lyra','outlaw','가면 의적']];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const outRows=[],errors=[];
 try{
  for(const width of [390,1280]){
   const ctx=await b.newContext({viewport:{width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
   await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state);
   const roster=await p.evaluate(seeds=>{
    const s=Game.state,co=Game.ownCompanies()[0];
    Game.chooseStarter('blademaster');s.pendingReports=[];s.reportSlot=null;UI.closeModal();
    return seeds.map(([key,code,w])=>{
     const m=Game.makeHero(key,()=>.73);m.companyId=co.id;m.status='idle';s.mercs.push(m);
     return {key,actualInternal:m.hcls,id:m.id,w};
    });
   },want);
   await p.locator('.tab[data-tab=companies]').click();
   for(const {key,actualInternal,id,w} of roster){
    const row=p.locator('[data-fkey="merc-'+id+'"]'), m=p.locator('#modal:not(.hidden) .modal-body');
    const rosterText=await row.innerText();
    await row.click();
    const card=await m.locator('.card-title .cls').innerText(), mText=await m.innerText();
    const leak=want.some(([,c])=>rosterText.includes(c)||mText.includes(c));
    if(width===390)await p.screenshot({path:path.join(out,key+'-390.jpg'),type:'jpeg',quality:72});
    outRows.push({width,key,actualInternal,roster:rosterText,detail:card,pass:rosterText.includes(w)&&card===w&&!leak,leak});
    await m.getByRole('button',{name:'닫기',exact:true}).click();
   }
   await ctx.close();
  }
 }finally{await b.close();}
 fs.writeFileSync(path.join(out,'names.json'),JSON.stringify({outRows,errors},null,2)); 
 console.log(JSON.stringify({outRows,errors}));assert.ok(outRows.length===6&&outRows.every(x=>x.pass)&&errors.length===0);
})().catch(e=>{console.error(e);process.exit(1)});
