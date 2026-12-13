'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),Module=require('node:module');
const file=require.resolve('../bot'), m=new Module(file,module);
m.filename=file; m.paths=module.paths;
let src=fs.readFileSync(file,'utf8');
function splice(from,to){assert.equal(src.split(from).length,2,from);src=src.replace(from,to);}
splice('const cs = s.contracts.slice().sort((a, b) => special(b) + b.reward - special(a) - a.reward);',
`const base = c => special(c) + c.reward;
    const priorities = new Map(s.contracts.filter(c=>c.capStory).map(c=>[c.id,opts.idle(c,G,ctx,battle)]));
    const priority = c => !opts.narrow ? base(c) : c.final ? base(c)+3e6 :
         (priorities.get(c.id)?.band??-1)>=3 ? base(c)+2e6 : base(c);
    const cs = s.contracts.slice().sort((a,b)=>priority(b)-priority(a));
    opts.board(cs,priorities,G);`);
splice('if (!free.length) break;', 'opts.turn(c,G,ctx,battle,free); if (!free.length) { opts.stopped(G); break; }');
m._compile(src,file);
const {run}=m.exports;
const [arm,mode,a,b=a]=process.argv.slice(2);
assert(['stock','narrow','admiral'].includes(arm)&&['battle','roll'].includes(mode)&&+a<=+b);
function sample(seed){
 let game, defs, ks, terminal=null, cts={}, posts=new Map(), sent=[], maxRep={}, events={}, last={}, gamble={}, unmet={}, dayBoard={}, lastTurn=null;
 const gambling={shadowlord:2,pirateking:3,shadowqueen:3}, factions=['church','clans','elves','north'];
 const repKeys=['saintknight','inquisitorlord','frostjarl'];
 const standing=(g,f)=>g.standing(f);
 function post(c,d){
  if(!posts.has(c.id))posts.set(c.id,{id:c.id,key:c.capStory.key,ch:c.capStory.ch,posted:d,first:null,result:null,checks:[],turns:[],daily:[]});
  return posts.get(c.id);
 }
 function watch(g,from){
  game=g; const s=g.state;
  if(s.ending)terminal=s.day;
  for(const c of s.contracts)if(c.capStory)post(c,s.day);
  for(const k of ks){
   const cs=s.captains[k], ongoing=cs.open!=null;
   if(last[k]!==cs.status){events[k].push([s.day,cs.status,from,!!s.ending]);last[k]=cs.status;}
   if(ongoing&&repKeys.includes(k))for(const f of factions){
    const value=standing(g,f); if(maxRep[k][f]==null||value>maxRep[k][f][0])maxRep[k][f]=[value,s.day];
   }
   if(k in gambling&&ongoing&&cs.status!=='foe'){
    const n=g.capStat('gambles',k), rec=gamble[k];
    if(rec.open!==cs.open)rec.episodes.push({open:cs.open,start:n,day:null}),rec.open=cs.open;
    if(n>=gambling[k]&&rec.episodes.at(-1).day==null&&!s.ending)rec.episodes.at(-1).day=s.day;
   }
   if(cs.status==='challenge'){
    const ds=defs[k].conds;
    unmet[k]=ds.map((d,i)=>[i,d,g.evalCond(d,k)]).filter(x=>!x[2].ok).map(x=>[x[0],x[2].text,!!x[2].dead]);
   }
  }
 }
 const idle=(c,g,ctx,battle)=>{
  let best=null;
  for(const co of g.ownCompanies()){
   if(co.missionId)continue;
   const ms=g.availableMembers(co).filter(x=>x.fatigue<80);
   if(ms.length<(battle?1:2))continue;
   const u={companyId:co.id,memberIds:ms.map(x=>x.id)}, e=g.forecast(g.muster(c,[u]));
   if(!best||e.R>best.R)best={id:co.id,R:e.R,band:e.band,chance:g.successChance(c,[u])};
  }
  return best;
 };
 const kind=c=> c.final?'final':c.campaign?'campaign':c.story?'hero':c.capStory?'recruit':c.boss?'boss':c.sponsored?'sponsored':'normal';
 const r=run(seed,365,'default',{
  resolve:mode,shadow:false,narrow:arm==='narrow',idle,
  onStart(g,ctx){
   defs=vm.runInContext('CAPTAIN_CHALLENGES',ctx);ks=Object.keys(defs);assert.equal(ks.length,24);
   for(const k of ks){events[k]=[];if(repKeys.includes(k))maxRep[k]={}; if(k in gambling)gamble[k]={open:null,episodes:[]};}
   if(arm==='admiral'){const d=defs.admiral.conds, gold=d.find(x=>x.t==='gold'),city=d.find(x=>x.t==='standing'&&x.f==='cities');assert.equal(gold.min,12000); assert.equal(city.min,50); gold.min=10000;city.min=40;}
   for(const name of ['checkCaptains','tbRestoreCaptain']){
    const orig=g[name];g[name]=function(...xs){watch(this,name+':before');const val=orig.apply(this,xs);watch(this,name);return val;};
   }
   const dispatch=g.dispatch;
   g.dispatch=function(id,units,...xs){
    const c=this.state.contracts.find(q=>q.id===id), n=this.state.missions.length;
    const val=dispatch.call(this,id,units,...xs);
    if(c&&this.state.missions.length>n){
     const co=units.map(u=>u.companyId);sent.push([this.state.day,c.id,kind(c),co,c.capStory?.key??null]);
     if(c.capStory){const p=post(c,this.state.day);p.first??=this.state.day;}
    }return val;
   };
   assert.equal(typeof g.standing,'function');watch(g,'start');
  },
  onDay(g){watch(g,'day');lastTurn=null;},
  board(seq,by,g){dayBoard={day:g.state.day,cutoff:false};for(const c of seq)if(c.capStory)post(c,g.state.day).daily.push([g.state.day,by.get(c.id)]);},
  turn(c,g,ctx,battle,free){
   lastTurn=c.id;
   if(c.capStory)post(c,g.state.day).turns.push([g.state.day,idle(c,g,ctx,battle),free.length]);
  },
  stopped(){dayBoard.cutoff=lastTurn;},
  onOffer(c,u,ch,g){if(mode==='roll'&&c.capStory)post(c,g.state.day).checks.push([g.state.day,ch,null,u.map(x=>x.companyId)]);},
  onBattleOffer(c,u,spec,e,g){if(c.capStory)post(c,g.state.day).checks.push([g.state.day,e.R,e.band,u.map(x=>x.companyId)]);},
  onReport(r,g){if(r.quest.capStory)post(r.quest,g.state.day).result=[g.state.day,r.outcome];}
 });
 watch(game,'end'); const s=game.state;
 for(const c of s.contracts)if(c.capStory)post(c,s.day).boardAtEnd=true;
 for(const mi of s.missions)if(mi.contract.capStory)post(mi.contract,s.day).flightAtEnd=true;
 return {seed,arm,mode,end:r.day,terminal,over:s.over,event:events,gamble,maxRep,unmet,sent,posts:[...posts.values()],
  tiers:Object.fromEntries(ks.map(k=>[k,defs[k].tier]))};
}
for(let i=+a;i<=+b;i++)console.log(JSON.stringify(sample(i)));
