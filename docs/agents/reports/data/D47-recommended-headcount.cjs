#!/usr/bin/env node
'use strict';
// node D47-recommended-headcount.cjs /path/to/d4b06d9 OUT [jobs=8]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawn}=require('node:child_process');
const [rootArg,outArg,j='8',worker,arm,num]=process.argv.slice(2),root=path.resolve(rootArg||'.'),dir=path.resolve(outArg||'/tmp/d47');
const file=(a,i)=>path.join(dir,a+'-'+i+'.json');
const pin='d4b06d9d8e154dc7b5583d1f6093ed1788606441', S=(a,f=x=>x)=>a.reduce((t,x)=>t+f(x),0);
const clone=x=>JSON.parse(JSON.stringify(x));
function group(q,hits){return q.final?'final':q.scourge?'scourge':q.boss?'boss':q.lmFeather||q.lmSeal?'seal':q.story?'story':q.capStory?'capStory':q.campaign?q.campaign.champ&&!q.campaign.lead?'supportBattle':'campaign':hits?.length?'trial':'normal';}
const flat=(sp,f)=>sp?.groups?.filter(f).flatMap(g=>g.units)||[];
const heads=(sp,f)=>flat(sp,f).filter(u=>!u.recruit).length;
const hbin=d=>d<=-2?'≤−2':d>=2?'≥+2':d===-1?'−1':d===1?'+1':'0';
if(worker==='--worker'){
 const seed=+num,{run}=require(path.join(root,'tools','sim','bot.js'));
 const records=[], pairs=[], disp=new Map(), offered=new Map(), offeredRows=[], pairedBucket=new Set();
 let knobs;
 function setup(G,ctx){
  const orig=G.freezeMission;const PROV=vm.runInContext('PROVINCES',ctx);
  G.freezeMission=function(m,q,units){
   const z=orig.call(this,m,q,units);
   if(this.state.day>160)return z;
   const sp=m.spec, parts=this.unitParts(units), real=parts.allMembers, trial=this.capTrialHit(q).map(v=>v.key);
   const r={id:q.id,title:q.title,day:this.state.day,province:q.province,region:PROV[q.province]?.region,issuer:q.issuer,target:q.target,
     kind:group(q,trial),trial,level:q.level,need:q.size,contractType:q.type,rank:this.rank().name,req:q.req,effectiveReq:this.effectiveReq(q),
     own:heads(sp,g=>g.kind==='own'),ext:heads(sp,g=>g.kind==='ext'),rawHeads:this.unitsHeadcount(units),
     trainees:flat(sp,g=>g.kind==='own').filter(u=>u.recruit).length,
     regular:real.filter(m=>!this.isCaptain(m)&&!m.hero),ownLevels:real.map(v=>v.level),
     extLevels:parts.ext.flatMap(e=>Array.from({length:heads(sp,g=>g.kind==='ext'&&g.companyId===e.id)},()=>e.level)),
     ref:sp?.lv??null,rule:sp?.rule??null, foeK:sp?.k??null,seed:sp?.seed??null,
     support:heads(sp,g=>g.side===0&&g.kind==='support'&&!g.landmark&&!g.tbHero&&!g.units.some(u=>u.champ)),
     landmark:heads(sp,g=>g.side===0&&g.kind==='support'&&!!g.landmark),
     champAid:heads(sp,g=>g.side===0&&g.kind==='support'&&!g.landmark&&(g.tbHero||g.units.some(u=>u.champ))),
     foe:heads(sp,g=>g.side===1),foeGroup:sp?.groups.filter(g=>g.side===1).length??null,
     foeLand:heads(sp,g=>g.side===1&&g.landmark),foeChamp:flat(sp,g=>g.side===1).filter(u=>u.champ||u.tbHero||u.king).length,
     foeBoss:flat(sp,g=>g.side===1).filter(u=>u.boss).length,
     richFoe:sp?.groups?.filter(g=>g.side===1).map(g=>[g.name,g.kind,g.landmark||null,g.units.length])??[], aidNames:sp?.groups?.filter(g=>g.side===0&&g.kind==='support').map(g=>g.name)??[],
     band:m.est?.band??null,R:m.est?.R??null
   };
   r.jobs={basic:r.regular.filter(v=>!v.adv&&!v.master).length,adv:r.regular.filter(v=>v.adv&&!v.master).length,master:r.regular.filter(v=>v.master).length,
    captain:real.filter(v=>this.isCaptain(v)).length,hero:real.filter(v=>!!v.hero).length};
   r.apt=Object.fromEntries([...new Set(r.regular.map(v=>v.gv!=null?this.gvGrade(v.gv)[0]:v.apt||'–'))].map(g=>[g,r.regular.filter(v=>(v.gv!=null?this.gvGrade(v.gv)[0]:v.apt||'–')===g).length]));delete r.regular;
   r.avg=[...r.ownLevels,...r.extLevels].length?S([...r.ownLevels,...r.extLevels])/(r.ownLevels.length+r.extLevels.length):null;
   r.sent=r.own+r.ext;r.delta=r.sent-q.size;r.lvDelta=r.avg==null||r.ref==null?null:r.avg-r.ref;
   disp.set(q.id,r);
   // Single hired group, >=4 regular selected bodies after removing one still >=3.
   // Re-muster with the same contract/day/mission id, not a one-off enemy edit.
   const key=r.kind+':'+(r.level<=4?'1-4':r.level<=6?'5-6':'7+');
   if(seed<=12&&sp?.bm&&!sp.kings&&pairedBucket.size<6&&!pairedBucket.has(key)&&['normal','trial','supportBattle','campaign','story','boss','seal'].includes(r.kind)&&parts.own.length===1&&!parts.ext.length&&real.length>=4&&r.delta>=0){
    const selected=parts.own[0], drop=real.filter(u=>!this.isCaptain(u)&&!this.isAide(u,selected.c)&&!(q.story?.hero&&u.hero===q.story.hero)).sort((a,b)=>a.level-b.level||a.id-b.id)[0];
    if(drop){
     const alt=this.muster(q,[{companyId:selected.c.id,memberIds:real.filter(v=>v.id!==drop.id).map(v=>v.id)}],m.startDay,m.id);
     const same=alt.seed===sp.seed&&JSON.stringify(alt.groups.filter(g=>g.side===1))===JSON.stringify(sp.groups.filter(g=>g.side===1));
     const sameAid=JSON.stringify(alt.groups.filter(g=>g.side===0&&g.kind==='support'))===JSON.stringify(sp.groups.filter(g=>g.side===0&&g.kind==='support'));
     if(same&&sameAid){pairedBucket.add(key);r.pair={alt:clone(alt),same,sameAid,drop:[drop.id,drop.name,drop.level]};}
    }
   }
   return z;
  };
 }
 const result=run(seed,160,'all',{resolve:'battle',onStart:setup,onDay(G){knobs??=[G.state.paceRule||0,G.state.scoutRule||0,G.state.resolve];},
  onBattleOffer(q,u,sp,e,G){if(G.state.day<=160)offered.set(q.id,{id:q.id,star:q.level,band:e.band,day:G.state.day,kind:group(q),heads:sp.heads});},
  onReport(rep,G,ctx){
   if(G.state.day>160)return;
   const q=rep.quest,r=disp.get(q.id),b=rep.battle;
   if(!r){records.push({id:q.id,title:q.title,missing:true});return;}
   const bf=b?.spec;const pair=r.pair;delete r.pair;
   records.push({...r,outcome:rep.outcome,end:b?.end??null,t:b?.t??null,winner:b?.winner??null,reportDay:G.state.day,hash:b?.hash??null,
    actualFoe:heads(bf,g=>g.side===1),actualFoeChamp:flat(bf,g=>g.side===1).filter(u=>u.champ||u.tbHero||u.king).length,actualFoeBoss:flat(bf,g=>g.side===1).filter(u=>u.boss).length,miss:!b||!bf});
   if(pair&&b&&!b.spec?.kings){
     // Compare actual win flag, not cosmetic great/success rank or downstream payouts.
     const alt=ctx.Battle.run(pair.alt);
     pairs.push({id:q.id,day:r.day,title:r.title,kind:r.kind,star:r.level,need:r.need,sent:r.sent,other:pair.alt.heads,
       lv:r.avg,ref:r.ref,drop:pair.drop,sameEnemy:pair.same,sameAid:pair.sameAid,rand:r.seed,outcome:rep.outcome,win:b.winner===0,end:b.end,
       altWin:alt.winner===0,altEnd:alt.end});
   }
  }
 });
 for(const [id,r] of offered)offeredRows.push({...r,sent:disp.has(id)});
 if(knobs[2]!=='battle'||(arm==='scout'?(knobs[0]!==8||knobs[1]!==1):knobs[0]!==0||knobs[1]!==0))throw Error('knobs '+JSON.stringify(knobs));
 const data={pin,arm,seed,knobs,result,records,pairs,offered:offeredRows};const f=file(arm,seed);fs.writeFileSync(f+'.tmp',JSON.stringify(data));fs.renameSync(f+'.tmp',f);
 console.log(arm,seed,result.day,records.length,pairs.length);
}else(async()=>{
 fs.mkdirSync(dir,{recursive:true});
 const jobs=Array.from({length:24},(_,i)=>[['basic',i+1],['scout',i+1]]).flat().filter(([a,s])=>!fs.existsSync(file(a,s)));
 const runOne=([a,s])=>new Promise((ok,no)=>{
   const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('SIM_')));env.SIM_ROOT=root;
   if(a==='scout')Object.assign(env,{SIM_UNIT_KNOBS:'{"on":true}',SIM_PACE_KNOBS:'{"on":true}',SIM_SCOUT_KNOBS:'{"on":true}'});
   const z=spawn(process.execPath,[__filename,root,dir,j,'--worker',a,String(s)],{env,stdio:'inherit'});z.once('error',no);z.once('exit',c=>c===0?ok():no(Error(a+' '+s+' exit '+c)));
 });
 await Promise.all(Array.from({length:Math.min(+j,jobs.length)},async()=>{for(let v;(v=jobs.shift());)await runOne(v);}));
})().catch(e=>{console.error(e);process.exitCode=1;});
