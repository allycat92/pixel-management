/* D41 read-only observations: node d41-ending-paths-audit.cjs /path/to/pin MODE FIRST LAST [DAYS]
   MODE basic = roll; scout = roll + base scout/unit/pace; battle = battle with otherwise default rules; scout-battle = supplemental crossover.
   stdout JSONL, one complete record per seed, including last 30 in-game days. */
'use strict';
const path=require('node:path'), vm=require('node:vm');
const [root,mode,lo,hi,n='450']=process.argv.slice(2);
if (!root || !['basic','scout','battle','scout-battle'].includes(mode)|| !(+lo>0) || +hi<+lo || !(+n>0)) throw Error('Expected PIN MODE FIRST LAST [DAYS]');
const ctxenv={...process.env};for(const k of Object.keys(process.env)) if(k.startsWith('SIM_')) delete process.env[k];
if (mode.startsWith('scout')) Object.assign(process.env,{SIM_SCOUT_BOT:'base',SIM_SCOUT_KNOBS:'{"on":true}',SIM_UNIT_KNOBS:'{"on":true}',SIM_PACE_KNOBS:'{"on":true}'});
if (mode.endsWith('battle')) process.env.SIM_RESOLVE='battle';
const bot=require(path.resolve(root,'tools/sim/bot.js')), run=bot.run;
const justRun=ctxenv.D41_UNOBSERVED==='1';
function qualifying(s,tw,cap){return s.contracts.filter(c=>c.expires>=s.day&&c.campaign?.side==='attack'&&c.target===tw.f&&c.province===cap);}
function trace(seed, days=+n, family='all', stock={}) {
 let G, caps, breaks=new Map(), flips=[], events=[], seq=0, rules=null;
 const result=run(seed,days,family,justRun?stock:{
 ...stock,
 ...(ctxenv.D41_Q102_EXACT==='1'?{equipGuard:true}:{}),
 onStart(g,ctx) {
  if(stock.onStart) stock.onStart(g,ctx);
  G=g; caps=vm.runInContext('CAPITALS',ctx);
  rules=[g.state.resolve,g.state.scoutRule||0,g.state.paceRule||0];
  if (ctxenv.D41_Q102_EXACT==='1') {const orig=g.chooseStarter; g.chooseStarter=function(){return orig.call(this,'lancer');};}
  const capSet=new Set(Object.values(caps));
  const z=(k,fn)=>{const previous=G[k];G[k]=function(...args){return fn.call(this,previous,args);};};
  const event=(kind,...args)=>events.push([G.state.day,++seq,kind,...args]);
  let context=[];
  for(const k of ['worldDaily','offerCampaign','autoResolveCampaign','changeControl','resolveMission','transferProvince','destroyFaction','sealWorldDaily','startTotalWar','defeatCalamity','riseCalamity','triggerRebellion','endGame']) {
    if(typeof G[k]!=='function')continue;
    z(k,function(f,args){context.push(k);try{return f.apply(this,args);}finally{context.pop();}});
  }
  z('log',function(f,args){const text=String(args[0]);if(/전면전|망명|대동맹|반패권|재앙|마왕군|제패|⚑|왕관|수도.*함락|수도.*포위|멸망|구원|해방|암흑시대|파산|속삭임|봉인|섬멸전|결사의 마지막|봉기|반란|최종 결전|본거지.*옮|주급을 받고|길드가 빚/.test(text)&&!/레벨|영입 과제|약한|길드 기준|새로 들어|능력치|토벌을|용병단 처치|훈련할|길드 소문/.test(text))event('log',text);return f.apply(this,args);});
  z('totalWarNews',function(f,args){const [kind,tw]=args;event('war-news',kind,tw.f); if(kind==='start'){const w=war(tw),s=this.state;w.triggerOwner=s.provinces[w.cap].owner; w.triggerControl=s.provinces[w.cap].control;w.boardAtNotice=qualifying(s,tw,w.cap).map(c=>c.id); } return f.apply(this,args);});
  z('setOwner',function(f,args){
     const [p,to]=args, s=this.state, before=s.provinces[p].owner;
     if(before!==to&&capSet.has(p)){
       const x={day:s.day,seq:++seq,p,from:before,to,chain:context.slice(),backtrace:(new Error()).stack.split('\n').slice(2,11).filter(l=>l.includes('game-bundle.js')).map(l=>l.trim()),guarded:this.isGuardedCapital(p,to),control:s.provinces[p].control,
        tw:s.totalWar?.f||null,open:this.capitalOpenTo(p,to),rebellion:!!(s.rebellions?.[before]&&!s.rebellions[before].end),annih:!!(s.annih&&!s.annih.end&&s.annih.f===before),attackerCal:!!this.isCalamity(to)};
       flips.push(x); event('capital',before,to,p,x.chain.join('>'));
     }
     return f.apply(this,args);
  });
  function war(tw){const key=tw.day+':'+tw.f;if(!breaks.has(key))breaks.set(key,{f:tw.f,cap:caps[tw.f],notice:tw.day,seen:null,available:null,dispatch:null,cards:[],takes:[]});return breaks.get(key);}
  G.D41war=war;
  z('dispatch',function(f,args){const s=this.state,tw=s.totalWar, c=s.contracts.find(q=>q.id===args[0]);const cap=tw&&c?.campaign?.side==='attack'&&c.target===tw.f&&c.province===caps[tw.f];
    const ret=f.apply(this,args);
    if(cap&&s.missions.some(mi=>mi.contract.id===c.id)) {
      const w=war(tw), m=s.missions.find(mi=>mi.contract.id===c.id);w.dispatch??=s.day;w.takes.push([s.day,c.id,m.returnDay]);event('capital-dispatch',tw.f,c.id,m.returnDay);
    }
    return ret;
  });
  z('nextDay',function(f,args){
    const ret=f.apply(this,args), s=this.state;
    for(const tw of s.totalWars||[])war(tw);
    for(const rr of s.pendingReports) if(rr.special==='news'&&rr.title&&!events.slice(-12).some(e=>e[0]===s.day&&e[2]==='news'&&e[3]===rr.title))event('news',rr.title);
    return ret;
  });
  // This hook only records real calls; no additional forecasts or random draws.
 },
 onDay(g,ctx){
  if(stock.onDay) stock.onDay(g,ctx);
  const s=g.state,tw=s.totalWar;
  if(!tw||tw.end||s.over)return;
  const w=g.D41war(tw);
  const cards=qualifying(s,tw,w.cap);
  if(!cards.length)return;
  w.seen??=s.day;
  const can=cards.some(c=>s.companies.some(co=>!co.missionId&&(co.own?g.availableMembers(co).length>0:!g.extRefusal(co,c))));
  if(can)w.available??=s.day;
  w.cards.push([s.day,can,cards.map(c=>c.id)]);
 },
 onReport(r,g,ctx){if(stock.onReport) stock.onReport(r,g,ctx); const q=r.quest;if(q.final||q.campaign?.side==='attack'&&Object.values(caps).includes(q.province))events.push([g.state.day,++seq,'return',q.title,r.outcome]);}
 });
 if(justRun) return {mode,seed,result};
 const s=G.state,last=s.day, finish=(s.totalWars||[]).map(tw=>{
    const w=breaks.get(tw.day+':'+tw.f)||{notice:tw.day,f:tw.f,cap:caps[tw.f],cards:[],takes:[],seen:null,available:null,dispatch:null};
    return {...w,end:tw.end||null,endDay:tw.endDay||null,guildTook:tw.guildTook||null,exile:tw.exile||null,closed:tw.branches||0, paused:tw.paused||null,
      beforeNotice:flips.filter(x=>x.p===w.cap&&x.from===tw.f&&(x.day<tw.day||x.day===tw.day&&w.triggerOwner!==tw.f)).at(-1)||null,
      captures:flips.filter(x=>x.p===w.cap&&x.from===tw.f&&x.day>=tw.day&&x.day<=(tw.endDay||last))};
 });
 return {mode,seed,rules,day:last,end:s.over||null,ending:s.ending||null,finish,capFlips:flips,final30:events.filter(e=>e[0]>last-30),result};
}
const official=ctxenv.D41_OFFICIAL;
if(official) {
 if (!['totalwar','totalwar-other','totalwar-calamity'].includes(official)) throw Error('invalid official scenario');
 const script=path.resolve(root,'tools/sim/endings.js');
 bot.run=function(seed,days,family,opts) {
   const r=trace(seed,days,family,opts);
   process.stdout.write('D41TRACE\t'+JSON.stringify(r)+'\n');
   return r.result;
 };
 process.argv=[process.execPath,script,String(+hi-+lo+1),n,official];
 require(script);
} else for(let s=+lo;s<=+hi;s++)process.stdout.write(JSON.stringify(trace(s))+'\n');
