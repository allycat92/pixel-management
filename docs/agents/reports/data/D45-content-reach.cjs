#!/usr/bin/env node
'use strict';
// Usage: node D45-content-reach.cjs /path/to/fb016fe OUTDIR [jobs=7] [seeds=24] [days=160]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawn}=require('node:child_process');
const [rootArg,outArg,j='7',n='24',d='160',worker,arm,seedArg]=process.argv.slice(2);
const root=path.resolve(rootArg||'.'), dir=path.resolve(outArg||'/tmp/d45-output');
const N=+n,days=+d,pin='fb016fe29da26b1adfcace4805221d8a90c62566', file=(a,s)=>path.join(dir,a+'-'+s+'.json');
const schema=2;
const dynamicRandom={4:['대련할 단원이 없어','단원들끼리 대련을'],5:['길드에 남은 단원이 적어 말다툼','단원 둘이 사소한 일로'],6:['함께 술을 마실 단원이 없어','단원 둘이 밤새 술잔을']};
const ladder=(r,s,k)=>r[k]??(s.day);
const first=(o,k,v)=>{if(v!=null&&o[k]==null)o[k]=v};
function runWorker(){
  const {run}=require(path.join(root,'tools/sim/bot.js')), seed=+seedArg;
  let G,C,meta,knobs,lastDay=0;
  const caps={},heroes={},event={},offer={},attempt={},posted={},stateDays={};
  const map={
    '국경 분쟁':/^국경 분쟁:/u,'전쟁 선포':/에 전쟁을 선포했습니다/u,'일반 강화':/강화했습니다|휴전에 합의|평화 조약/u,
    '결전 모집':/대규모 결전 임박/u,'길드 미참전 결전':/길드는 참전하지 않았습니다/u,'재앙 전조':/불길한 징조/u,
    '봉인 버팀':/봉인이 위태롭지만 버팁니다/u,'봉인 공명':/^봉인 공명:/u,'섬멸전 개시':/^⚔ 섬멸전:/u,'섬멸전 종결':/^☠ 섬멸전 종결/u,
    '명소 점령 소식':/^🏛/u,'연대기 새 기록':/^📜/u,'길드 금고 습격':/첩자들이 길드 금고/u,'자객 습격':/의 자객이/u,
    '최종 결전 카드':/최종 결전.*(올라왔|마지막 기회)/u
  };
  function observe(g, ctx){
    G=g;C=ctx;const s=G.state;if(s.day>days)return;lastDay=Math.max(lastDay,s.day);
    knobs??=[s.paceRule||0,s.scoutRule||0,s.resolve,!!s.heroCh3];
    meta??=vm.runInContext(`JSON.parse(JSON.stringify({
      caps:Object.fromEntries(CAPTAIN_PHASES.flatMap(p=>p.list.map(k=>[k,{name:CAPTAINS[k].name,phase:p.name,rank:p.rank,chap:CAPTAINS[k].chapters.map(c=>c.title),conds:CAPTAIN_CHALLENGES[k].conds.map(c=>c.k?c.t+':'+c.k:c.f?c.t+':'+c.f:c.t)}]))),
      heroes:Object.fromEntries(Object.entries(HEROES).map(([k,h])=>[k,{name:h.name,chap:h.chapters.concat(h.ch3?[h.ch3]:[]).map(c=>c.title)}])),
      events:RANDOM_EVENTS.map(x=>x.text||null),
      factions:Object.fromEntries(Object.entries(FACTIONS).map(([k,f])=>[k,{name:f.name,scourge:!!f.scourge,calamity:!!f.calamity,rebel:!!f.rebel}])),
      lm:Game.lmIdx().all.map(l=>[l.key,l.name,l.province]),
      truths:(WORLD.eras||[]).flatMap(e=>e.truths.map((t,i)=>[e.key+':'+i,e.name,t.unlock])),
      ends:Object.fromEntries(Object.entries(WORLD.endings).map(([k,e])=>[k,{title:e.title,branches:Object.keys(e.branches||{}),standing:Object.keys(e.standing||{}),causes:Object.keys(e.causes||{}),heads:Object.keys(e.heads||{})}])),
      bosses:Object.fromEntries(Object.entries(BOSSES).map(([k,v])=>[k,v.name]))
    }))`,C);
    const active=G.capBusy(), queued=G.capQueue(), shop=new Map(s.mercs.filter(m=>m.hero).map(m=>[m.hero,m]));
    for(const [k,cs] of Object.entries(s.captains||{})){
      if(!meta.caps[k])continue;
      const a=caps[k]??={chDay:[],unmet:{},notes:{}};
      first(a,'open',cs.open);first(a,'ready',cs.ready);first(a,'rumor',cs.rumor);first(a,'met',cs.met);
      if(cs.loc&&cs.rumor!=null&&!a.contact&&['challenge','pursuing'].includes(cs.status)&&G.capContact(k)){
        first(a,'contact',s.day);a.contactExact=!!s.branches[cs.loc];
      }
      if(cs.rumor!=null){a.loc=cs.loc;a.rumorSource=cs.rs?'scout':cs.rp?'pity':'roll';}
      if(cs.pAt!=null||cs.status==='pursuing') first(a,'visit',ladder(cs,s,'pAt'));
      if(cs.status==='joined'){
        first(a,'join',ladder(cs,s,'jAt'));
        if((cs.ch||0)<meta.caps[k].chap.length)first(a,'alternateJoin',s.day);
      }
      for(let i=0;i<(cs.ch||0);i++)if(a.chDay[i]==null)a.chDay[i]=s.day;
      if(cs.tDone!=null&&cs.status==='pursuing')a.testWon=(cs.ch||0)+1;
      if(cs.tClr!=null)a.testWon=meta.caps[k].chap.length;
      if(cs.tf!=null){a.failed=cs.tf;a.failedDown=cs.tfD||0;}
      if(cs.hold)first(a,'fork',cs.hold);
      if(cs.wait!=null)first(a,'queued',cs.wait);
      if(cs.ready!=null&&cs.rumor==null&&active.some(x=>x!==k))a.suppressed=(a.suppressed||0)+1;
      if(cs.status==='challenge'&&cs.open!=null&&cs.ready==null){
        const ch=G.challengeOf(k),tk=meta.caps[k].conds;
        (ch?.conds||[]).slice(0,tk.length).forEach((c,i)=>{if(!c.ok){a.unmet[tk[i]]=(a.unmet[tk[i]]||0)+1;a.notes[tk[i]]=c.text;}});
      }
      if(cs.status==='pursuing'&&G.capTrialOn()&&a.join==null){
        const sp=G.capTrialSpec(k);
        if(sp){
          const ix=(a.testDays??={})[sp.i]??={all:0,cards:0,payWait:0};
          ix.all++;
          const fits=s.contracts.some(q=>G.capTrialHit(q).some(o=>o.key===k));
          if(fits)ix.cards++;
          if(cs.tDone!=null&&sp.fee&&!cs.feePaid)ix.payWait++;
        }
      }
      const info=cs.rumor!=null&&cs.status==='challenge'?G.capRumorInfo(k):null;
      const alt=info&&!info.can&&!info.contact?G.capRumorAlt(k):null;
      a.last={status:cs.status,ch:cs.ch||0,why:cs.why||null,wait:cs.wait??null,tf:cs.tf||0,tp:cs.tp||0,tDone:cs.tDone??null,hold:cs.hold??null,hasRoom:G.capSlotFree(),busy:active.filter(x=>x!==k).length,queued:queued.includes(k),
        branch:info?{why:info.why,valid:!!(info.can||alt),afford:info.can?s.gold>=info.cost:alt?s.gold>=G.branchCost(alt):false,contact:info.contact}:null};
    }
    for(const k of G.heroKeys()){
      const h=s.heroes?.[k]||{},m=shop.get(k),a=heroes[k]??={rank:G.heroAt(k),maxCh:G.heroChapters(k).length,chDay:[],days:0};
      a.days++;first(a,'eligible',h.eligible);if(h.appeared)first(a,'seen',h.found??s.day);
      if(h.hired||m)first(a,'hire',s.day);
      for(let i=0;i<(h.ch||0);i++)if(a.chDay[i]==null)a.chDay[i]=s.day;
      if(m?.awakened)first(a,'awaken',s.day);
      if(m&&G.heroPace()&&G.heroIdx(m)>=3)first(a,'enhanced',s.day);
      const next=m&&G.heroChapters(k)[h.ch||0];
      if(next){if(G.heroChapterReady(m,h.ch||0,next))first(a,'nextGate',s.day);
        a.block=!G.heroChapterReady(m,h.ch||0,next)?'levelBond':!G.provinceOpen(next.province)?'province':'none';}
      if(h.dead)a.dead=true;
    }
    for(const q of s.contracts){
      const k=q.capStory?'c:'+q.capStory.key+':'+q.capStory.ch:q.story?'h:'+q.story.hero+':'+q.story.ch:null;
      if(k)first(posted,k,s.day);
      if(q.final)first(event,'최종 결전 카드',s.day);
    }
    for(const l of s.log){
      if(l.day!==s.day)continue;
      for(const [key,re] of Object.entries(map))if(re.test(l.text))first(event,key,l.day);
      meta.events.forEach((t,i)=>{if((t?[t]:dynamicRandom[i]||[]).some(x=>l.text.startsWith(x)))first(event,'random:'+i,l.day);});
    }
    Object.entries({봉인의속삭임:s.tiebreak?.f,전면전:s.totalWar?.day,망명:s.totalWar?.exile,반란:Object.keys(s.rebellions||{}).length,
       큰재앙:s.calamityLog?.length,작은재해:s.scourgeLog?.length,봉인깃털:Object.values(s.feathers||{}).some(Boolean)}).forEach(([k,v])=>{if(v)first(stateDays,k,s.day);});
  }
  const kOf=q=>q?.capStory?'c:'+q.capStory.key+':'+q.capStory.ch:q?.story?'h:'+q.story.hero+':'+q.story.ch:null;
  const result=run(seed,days,'all',{resolve:'battle',onDay:observe,onBattleOffer(q,u,s,e,g){const k=kOf(q);if(!k)return;const z=offer[k]??={days:{},bands:[0,0,0,0,0]};z.days[g.state.day]=true;z.bands[e.band]++;},
    onReport(r,g){const k=kOf(r.quest);if(k){const z=attempt[k]??={w:0,l:0,first:g.state.day};z[r.outcome==='great'||r.outcome==='success'?'w':'l']++;}}});
  observe(G,C);
  if(!knobs||knobs[2]!=='battle'||(arm==='scout'?(knobs[0]!==8||knobs[1]!==1):(knobs[0]!==0||knobs[1]!==0)))throw Error('knobs '+JSON.stringify(knobs));
  const s=G.state, top={lastDay,finalDay:result.day,rank:result.rank,over:result.over||null,knobs};
  const compact=(a, keys)=>Object.fromEntries(keys.map(k=>[k,a[k]??null]));
  const data={pin,schema,arm,seed,top,meta,caps,heroes,event,stateDays,offer,attempt,posted,
    bossSeen:s.bossSeen||{},bossDefeated:s.bossDefeated||{},landmarks:s.landmarksSeen||{},truths:s.truthsSeen||{},
    cal:(s.calamityLog||[]).map(x=>compact(x,['key','day','end','endDay','by'])),scourge:(s.scourgeLog||[]).map(x=>compact(x,['key','day','end','endDay','by'])),
    endings:(s.endings||[]).map(x=>compact(x,['key','day','f','tier','cause','head','early','cal'])),
    total:(s.totalWars||[]).map(x=>compact(x,['f','day','start','end','endDay','exile','paused'])),
    reb:Object.values(s.rebellions||{}).map(x=>compact(x,['hegemon','cult','day','cause','end','endDay'])),
    tb:s.tiebreak?compact(s.tiebreak,['f','day','end','endDay','skip','late','cancelled','at']):null,
    branches:Object.keys(s.branches||{}),storyHeroDead:Object.entries(s.heroes||{}).filter(([k,h])=>h.dead).map(([k])=>k),result};
  fs.writeFileSync(file(arm,seed)+'.tmp',JSON.stringify(data));fs.renameSync(file(arm,seed)+'.tmp',file(arm,seed));
  console.log([arm,seed,lastDay,top.over||'cap',Object.values(caps).filter(c=>c.join).length,Object.values(heroes).filter(h=>h.seen).length].join(' '));
}
if(worker==='--worker')runWorker();
else (async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const tasks=Array.from({length:N},(_,i)=>[['basic',i+1],['scout',i+1]]).flat().filter(([a,s])=>{try{const z=JSON.parse(fs.readFileSync(file(a,s)));return z.pin!==pin||z.schema!==schema||(z.top.lastDay!==days&&!z.top.over);}catch{return true;}});
  const make=async (a,s)=>{
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('SIM_')));
    env.SIM_ROOT=root;
    if(a==='scout')Object.assign(env,{SIM_UNIT_KNOBS:'{"on":true}',SIM_PACE_KNOBS:'{"on":true}',SIM_SCOUT_KNOBS:'{"on":true}'});
    await new Promise((resolve,reject)=>{const p=spawn(process.execPath,[__filename,root,dir,j,n,d,'--worker',a,String(s)],{env,stdio:'inherit'});p.once('error',reject);p.once('exit',c=>c===0?resolve():reject(Error(a+' '+s+' exit '+c)));});
  };
  await Promise.all(Array.from({length:Math.min(+j,tasks.length)},async()=>{for(let t;(t=tasks.shift());)await make(...t);}));
})().catch(e=>{console.error(e);process.exitCode=1;});
