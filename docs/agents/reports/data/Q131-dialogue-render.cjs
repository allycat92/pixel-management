'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [base,out,sel='all']=process.argv.slice(2);
if(!base||!out)throw Error('Q131-dialogue-render.cjs URL OUT [prefix|all]');
fs.mkdirSync(out,{recursive:true});
const corpus="(() => {\nconst G=Game,dis=Object.keys(CAPTAINS).filter(k=>!STARTER_CAPTAINS.includes(k)),names=['강철단','푸른새','M','L','팀7','팀2','팀8','A'];\nconst home0=homeProvince(),s0=structuredClone(G.state), rows=[], errors=[], logs=[];\nconst phases=p=>CAPTAIN_PHASES.find(x=>x.list.includes(p))?.key;\nfunction clean(n='강철단',mode='basic'){\n G.state=structuredClone(s0);setHome(home0);\n const s=G.state;s.guildName=n;s.day=120;s.gold=1e5;s.rep=RANKS.at(-1).rep;s.gateRank=RANKS.length-1;s.won=true;s.capRumor=1;\n s.log=[];s.settings.battle=false;s.pendingReports=[];s.reportSlot=null;s.contracts=[];s.missions=[];s.over=null;s.ending=null;\n if(mode==='scout')s.scoutRule=1;\n else delete s.scoutRule;\n for(const f of Object.keys(s.factions))s.factions[f].standing=10;\n for(const ph of CAPTAIN_PHASES)s.phases[ph.key]='open';\n s.mercs=s.mercs.filter(m=>!m.hero);\n return s;\n}\nfunction stash(id,fn,opts={}){\n const s=G.state;\n try{\n  fn?.();\n  const actual=G.state;\n  const dst=actual.pendingReports.splice(0);\n  for(const r of dst)rows.push({id,r:structuredClone(r),guild:actual.guildName,day:actual.day,over:actual.over??null,opts});\n  if(actual.log.length){for(const l of actual.log.splice(0))logs.push({id,guild:actual.guildName,...l});}\n }catch(e){errors.push([id,String(e.stack)]);}\n}\nfunction setCap(s,k,f={}){\n return s.captains[k]={status:'challenge',phase:phases(k),ch:0,open:s.day-5,ready:s.day-2,loc:G.capRumorLoc(k),...f};\n}\nfor(const [i,k] of dis.entries()){\n const n=names[i%names.length],C=CAPTAINS[k];\n let s=clean(n);\n setCap(s,k,{rumor:undefined});stash('cap:rumor:'+k,()=>G.capRumorFound(k,k==='frostjarl'?'pity':'roll'));\n setCap(s,k,{rumor:117,met:120});stash('cap:visit:'+k,()=>G.capVisit(k,s.captains[k],G.challengeOf(k).name));\n for(let ch=0;ch<C.chapters.length;ch++){\n  setCap(s,k,{rumor:117,met:120,status:'pursuing',ch});s.contracts=[];s.missions=[];\n  stash('cap:chapter:post:'+k+':'+ch,()=>G.checkCaptains());\n  stash('cap:chapter:return:'+k+':'+ch,()=>G.completeCaptainChapter({key:k,ch},()=>.5));\n }\n s=clean(n,'scout');setCap(s,k,{rumor:117,met:120});\n stash('cap:trial:visit:'+k,()=>G.capVisit(k,s.captains[k],G.challengeOf(k).name));\n for(let ch=0;ch<C.chapters.length;ch++){\n  const c=s.captains[k];c.status='pursuing';c.ch=ch;c.tAt=s.day-2;c.tp=0;delete c.tDone;delete c.tClr;\n  const t=G.capTrialSpec(k), test=G.makeContract({province:t.province,type:t.type,issuer:'locals',title:t.ch.title,level:Math.max(1,t.star||2),size:2,reqSize:2});\n  stash('cap:trial:failure:'+k+':'+ch,()=>G.capTrialWin({contract:test,startDay:s.day-1,refStar:G.boldStar()},false,1));\n  stash('cap:trial:return:'+k+':'+ch,()=>{for(let j=0;j<t.need;j++)G.capTrialWin({contract:test,startDay:s.day-1,refStar:G.boldStar()},true,0);G.capTrialDaily(k,c);});\n }\n}\nfor(const [i,k] of Object.keys(HEROES).entries()){\n const n=names[i%names.length],h=HEROES[k];\n for(let ch=0;ch<G.heroChapters(k).length;ch++){\n  const s=clean(n), v=G.makeHero(k,()=>.5);v.level=40;v.bond=100;\n  s.mercs.push(v);s.heroes[k]={hired:true,appeared:true,ch,dead:false};\n  stash('hero:post:'+k+':'+ch,()=>G.checkHeroes());\n  stash('hero:return:'+k+':'+ch,()=>G.completeStory({hero:k,ch}));\n  const def=G.heroChapterAt(k,ch);\n  if(def.choice){\n   for(let j=0;j<def.choice.options.length;j++){\n    stash('hero:choice:'+k+':'+ch+':'+j,()=>{\n     const q=G.applyChoice(k,ch,j);\n     const item=rows.findLast(x=>x.id==='hero:return:'+k+':'+ch)?.r;\n     if(item)rows.push({id:'hero:choice-result:'+k+':'+ch+':'+j,r:item,guild:n,day:s.day,opts:{chosen:j,notes:q.notes}});\n    });\n   }\n  }\n }\n}\nfor(const [i,k] of dis.entries()){\n const s=clean(names[i%names.length]),C=CAPTAINS[k];\n setCap(s,k,{status:'foe',was:'locked',ready:null});\n const h={kind:'lt',cap:k,name:C.name,status:'beaten',level:9};\n s.tiebreak={f:'crown',allies:['church','clans'],day:110,heroes:[h]};\n stash('whisper:choice:'+k,()=>{rows.push({id:'whisper:choice:'+k,r:{special:'tbChoice',hero:0,name:h.name,f:s.tiebreak.f},guild:s.guildName,day:s.day,state:structuredClone(s)});});\n stash('whisper:quest:'+k,()=>G.tiebreakReward(0,'recruit'));\n stash('whisper:join:'+k,()=>G.tbRecruitJoin(k,()=>.5));\n}\nfor(const [i,p] of Object.keys(BOSSES).entries()){\n clean(names[i%names.length]);\n stash('boss:outro:'+p,()=>G.defeatBoss(p));\n}\nfor(const n of names){\n const s=clean(n);\n const k='kai',ch=G.heroChapters(k).findIndex(x=>x.choice?.prompt?.includes('{guild}'));\n s.heroes[k]={ch,hired:true,appeared:true,dead:false};\n s.mercs.push(G.makeHero(k,()=>.5));\n stash('name:choice:'+n,()=>G.completeStory({hero:k,ch}));\n const f='clans';\n stash('name:conquest:'+n,()=>G.endGame('conquest',{f,tier:'ally',vars:{f:FACTIONS[f].name,n:45}}));\n}\nfor(const n of names){\n clean(n);\n stash('history:locked:'+n,()=>{rows.push({id:'history:locked:'+n,tab:'history',guild:n});});\n for(const er of WORLD.eras)for(const t of er.truths){\n  const [kind,key,num]=String(t.unlock).split(':');\n  if(kind==='story'){\n   const c=G.state.captains[key]||(HEROES[key]?(G.state.heroes[key]??={ch:0}):G.state.heroes[key]);\n   if(c)c.ch=Math.max(c.ch||0,Number(num)+1);\n  }else if(kind==='landmark'){\n   const p=PROVINCES[key]?key:WORLD.landmarks[key]?.province;if(p)G.state.landmarksSeen={...(G.state.landmarksSeen||{}),[key]:120,[p]:120};\n  }\n }\n stash('history:open:'+n,()=>{G.historyCheck();rows.push({id:'history:open:'+n,tab:'history',guild:n,history:G.historyView(),state:structuredClone(G.state)});});\n for(let i=0;i<RANDOM_EVENTS.length;i++)for(const plenty of [false,true]){\n  const s=clean(n);\n  if(!plenty)s.mercs=[];else s.mercs.forEach((m,j)=>m.name=j?n:'하랄드');\n  stash('event:'+i+':'+plenty+':'+n,()=>{\n   const e=RANDOM_EVENTS[i], result=e.run(G);\n   G.log(e.text?e.text+' ('+result+')':result,'event');\n  });\n }\n}\nfor(const f of FACTION_KEYS){\n const F=FACTIONS[f];let s=clean(names[FACTION_KEYS.indexOf(f)%names.length]);\n const v={f:F.name,n:45,home:PROVINCES[homeProvince()].name,motto:G.doctrine(f).motto.replace(/[.!?]$/,'')};\n for(const tier of ['ally','hostile','neutral'])stash('ending:conquest:'+f+':'+tier,()=>G.endGame('conquest',{f,tier,vars:v}));\n for(const cause of ['share','home'])stash('ending:hegemony:'+f+':'+cause,()=>G.endGame('hegemony',{f,cause,vars:v}));\n if(CAPITALS[f]){\n  const cap=CAPITALS[f],by=FACTION_KEYS.find(g=>g!==f);\n  for(const early of [true,false])for(const how of ['guild','other','fell']){\n   const k=how==='fell'?Object.keys(FACTIONS).find(k=>FACTIONS[k].rebel):by;\n   if(!k)continue;\n   s=clean(names[FACTION_KEYS.indexOf(f)%names.length]);G.setOwner(cap,k);\n   if(how==='guild')s.guildCaps={[f]:{by:k,day:s.day-5}};\n   stash('ending:liberation:'+f+':'+early+':'+how,()=>G.liberationEnding(f,{early,n:45}));\n  }\n }\n s=clean(names[FACTION_KEYS.indexOf(f)%names.length]);\n if(CAPITALS[f]){\n  stash('world-war:'+f+':start',()=>G.startTotalWar(f));\n  const tw=G.state.totalWar||{f};\n  const allies=FACTION_KEYS.filter(k=>k!==f&&CAPITALS[k]);\n  stash('world-war:'+f+':exile',()=>G.exileGuild(tw,allies));\n  stash('world-war:'+f+':pause',()=>G.totalWarNews('pause',tw,{cal:FACTIONS.demons.name}));\n  stash('world-war:'+f+':cease',()=>G.totalWarNews('cease',tw));\n  stash('world-war:'+f+':resume',()=>{\n    for(const spot of PROVINCE_KEYS){if(G.provincesOf(f).length>=45)break;if(!G.isCapital(spot))G.setOwner(spot,f);}\n    G.resumeTotalWar(tw);\n  });\n }\n if(FACTIONS[f].hegemon){stash('world:annih-start:'+f,()=>G.annihStart(f));if(s.annih)stash('world:annih-end:'+f,()=>G.annihEnd(s.annih,f));}\n}\nconst campaignPairs=[];\nclean();\nfor(const f of FACTION_KEYS)for(const g of FACTION_KEYS)if(f<g&&(G.reachable(f,g).length||G.reachable(g,f).length))campaignPairs.push([f,g]);\nfor(const [i,[a,b]] of campaignPairs.entries()){\n clean(names[i%names.length]);\n stash('world:campaign:'+a+':'+b,()=>G.offerCampaign({a,b,score:0,weariness:0,day:115}));\n}\nfor(const seal of Object.values(WORLD.seals).filter(x=>x.grade==='great')){\n const k=seal.holds, F=FACTIONS[k];if(!F)continue;\n for(const by of seal.keepers){\n  clean(names[(seal.site.length+by.length)%names.length]);\n  stash('world:rise:'+k+':'+by,()=>G.riseCalamity(k,()=>.5,{seal,by}));\n  stash('world:slain:'+k+':'+by,()=>G.defeatCalamity());\n  clean(names[seal.site.length%names.length]);\n  stash('ending:darkness:'+k,()=>G.endGame('darkness',{cal:k,vars:{cal:F.name,leader:F.leader,n:45}}));\n  for(const f of ['crown','clans','church'])for(const tier of ['ally','neutral','hostile'])stash('ending:salvation:'+k+':'+f+':'+tier,()=>G.endGame('salvation',{cal:k,f,tier,vars:{cal:F.name,leader:F.leader,f:FACTIONS[f].name}}));\n }\n}\nclean();\nfor(const id of ['bankrupt','empty','legend'])rows.push({id:'ending:system:'+id,r:{special:id},guild:'강철단',day:120,over:id});\nconst base=structuredClone(s0); setHome(home0);base.pendingReports=[];base.reportSlot=null;base.over=null;base.settings.battle=false;base.log=[];\nG.state=base;\nwindow.q131={base,rows,errors,logs};\nreturn {n:rows.length,logs:logs.length,errors};\n})()\n";
const save=(n,x)=>fs.writeFileSync(path.join(out,n+'.json'),JSON.stringify(x,null,2));
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
 const ctx=await b.newContext({viewport:{width:1280,height:950}});
 const p=await ctx.newPage();p.setDefaultTimeout(12000);
 const network=[],exceptions=[];p.on('pageerror',e=>exceptions.push(String(e)));p.on('response',r=>{if(r.status()>=400)network.push([r.status(),new URL(r.url()).pathname]);});
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
 await p.evaluate(()=>{Game.chooseStarter('blademaster');Game.state.reportSlot=null;Game.state.pendingReports=[];UI.closeModal();});
 const init=await p.evaluate(corpus);save('init',init);console.log('corpus',init.n,'logs',init.logs,'errors',init.errors.length,init.errors.slice(0,3));
 await p.evaluate(()=>{window.q131.matches=window.q131.rows.map((x,i)=>[x.id,i]);});
 const ix=await p.evaluate(sel=>window.q131.matches.filter(([k])=>sel==='all'||sel.split(',').some(x=>k.startsWith(x))).map(x=>x[1]),sel);
 let outRows=[];
 for(let start=0;start<ix.length;start+=16){
  const a=await p.evaluate(indices=>{
   const X=window.q131, G=Game,out=[];
   const selector='#modal:not(.hidden) .modal-body';
   const norm=s=>String(s??'').replace(/[ \t\u00a0]+/g,' ').trim();
   function clear(){
    G.state.pendingReports=[];G.state.reportSlot=null;G.state.over=null;
    UI.closeModal();
   }
   function options(m){return [...m.querySelectorAll('.choice-box button')].map(x=>norm(x.innerText));}
   function snip(nodes){return [...nodes].filter(x=>x.getClientRects().length).map(x=>norm(x.innerText));}
   for(const i of indices){
    const t=X.rows[i], ob={id:t.id,guild:t.guild,day:t.day,ctx:{slot:t.r?.special,cap:t.r?.captain,hero:t.r?.hero,chosen:t.opts?.chosen},texts:[]};
    try{
     clear();G.state=structuredClone(t.state||X.base);
     const s=G.state;s.guildName=t.guild;s.day=t.day||s.day;s.pendingReports=[];s.reportSlot=null;s.settings.battle=false;s.over=t.over||null;
     if(t.tab){UI.nav.jump(t.tab,[]);G.emit();ob.texts=snip(document.querySelectorAll('#panel .era-head,#panel .era-text,#panel .truth,#panel .panel-head'));ob.expected=t.history?.flatMap(x=>x.truths.map(o=>o.open));out.push(ob);continue;}
     s.reportSlot={item:structuredClone(t.r),...(t.opts?.chosen!=null?{chosen:t.opts.chosen,notes:t.opts.notes}:{})};
     G.emit();
     let m=document.querySelector(selector);
     if(!m)throw Error('report did not open');
     if(m.querySelector('.dialog-text')){
      const read=()=>({title:norm(m.querySelector('.dialog-title')?.innerText),kicker:norm(m.querySelector('.dialog-kicker')?.innerText),name:norm(m.querySelector('.dialog-speaker')?.innerText),body:norm(m.querySelector('.dialog-text')?.innerText),foot:norm(m.querySelector('.dialog-foot')?.innerText)});
      const ab=m.querySelector('.dialog-body'),button=m.querySelector('.modal-actions button.primary');
      if(!ab||!button)throw Error('dialog node missing');
      const lines=t.opts?.chosen!=null?G.heroChapterAt(t.r.choice.hero,t.r.choice.ch).choice.options[t.opts.chosen].after:(t.r.lines||[]);
      const n=Math.max(1,lines.length);
      ob.expectedSpeakers=lines.map(x=>x[0]||'');
      for(let j=0;j<n;j++){
       ab.click();
       ob.texts.push(read());
       if(j<n-1)button.click();
      }
      if(t.r.choice&&t.opts?.chosen==null){button.click();ob.choice=options(m);ob.prompt=norm(m.querySelector('.choice-prompt')?.innerText);}
      if(t.r.fork)ob.choice=options(m);
     }else if(t.r.special){
      ob.texts=snip(m.querySelectorAll('h2,h3,p,.report-banner,.news-li,.choice-prompt,.choice-box button'));
      if(ob.texts.length===0)ob.texts=[norm(m.innerText)];
     }
    }catch(e){ob.error=String(e.stack);}
    out.push(ob);
   }
   clear();return out;
  },ix.slice(start,start+16));
  outRows.push(...a);save('screens',outRows);console.log('done',outRows.length,ix.length);
 }
 const logs=await p.evaluate(()=>{
  const X=window.q131,G=Game,out=[];
  for(const guild of [...new Set(X.logs.map(x=>x.guild))]){
   const group=X.logs.filter(x=>x.guild===guild);
   for(let i=0;i<group.length;i+=55){
    const q=group.slice(i,i+55);
    G.state=structuredClone(X.base);G.state.guildName=guild;G.state.log=q.map(x=>({day:x.day,kind:x.kind,text:x.text}));UI.nav.jump('log',[]);G.emit();
    const obs=[...document.querySelectorAll('#panel .log-line')].map(x=>x.innerText.trim());
    if(obs.length!==q.length)throw Error('wrong log slice '+obs.length+'/'+q.length);
    obs.forEach((dom,j)=>out.push({...q[j],dom}));
   }
  }
  return out;
 });
 save('log',logs);save('errors',{network,exceptions});
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
