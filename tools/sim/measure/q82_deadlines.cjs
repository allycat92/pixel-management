'use strict';
// Open previously captured real QA saves as-is; no state or rule modifications.
const fs=require('node:fs'),{chromium}=require('playwright');
const [base,one,two,out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});try{
 for(const w of [1280,390])for(const [file,key] of [[one,'beastmaster'],[two,'pilgrim']]){
  const raw=JSON.parse(fs.readFileSync(file,'utf8'));
  const ctx=await b.newContext({viewport:{width:w,height:w===390?844:900},hasTouch:w===390,isMobile:w===390}),p=await ctx.newPage(),errors=[];
  await p.addInitScript(raw=>{if(!localStorage.getItem('pixel-guild-save-v4'))localStorage.setItem('pixel-guild-save-v4',raw);},raw.origins?raw.origins.flatMap(o=>o.localStorage).find(e=>e.name==='pixel-guild-save-v4').value:JSON.stringify(raw.save||raw));
  p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname);});
  await p.goto(base+'?scout=1&resolve=battle',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.captains?.windhunter);
  const result=await p.evaluate(key=>{
   const s=Game.state, cd=CAPTAIN_CHALLENGES[key].conds.find(x=>x.t==='window'), cs=s.captains[key], ch=Game.challengeOf(key);
   const o=document.querySelector('#deadline-chip'), chip=o&&!o.hidden?{text:o.textContent,title:o.title}:null;
   const hidden=Object.entries(s.captains).filter(([k,c])=>c.status==='locked'&&(CAPTAIN_CHALLENGES[k]?.conds||[]).some(x=>x.t==='window')).map(([k])=>CAPTAINS[k].name);
   return {day:s.day,key,name:CAPTAINS[key].name,status:cs.status,left:cs.open+Game.capWindowD(cd)-s.day,ok:ch.ok,ch:ch.conds,chip,hidden,over:document.documentElement.scrollWidth-innerWidth};
  },key);
  fs.appendFileSync(out+'/observed.jsonl',JSON.stringify({w,...result,errors})+'\n');
  await ctx.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
