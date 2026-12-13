'use strict';
const assert=require('node:assert/strict'), vm=require('node:vm'),crypto=require('node:crypto');
const [mode,arm,seed0]=process.argv.slice(2),seed=Number(seed0);
assert(['battle','roll'].includes(mode)&&['P3','H1','H12','H123'].includes(arm)&&Number.isInteger(seed)&&seed>=1&&seed<=48);
assert(!Object.keys(process.env).some(k=>k.startsWith('SIM_')));
const pool0=['kai','seraphine','lyra','grom','astel','marisol','oswin'];
process.env.SIM_PACE_KNOBS=JSON.stringify(arm==='P3'?{on:true,rule:3}:{on:true});
if(['H1','H12'].includes(arm))process.env.SIM_HERO_KNOBS=JSON.stringify({pool:pool0,...(arm==='H1'?{rewards:false}:{})});
const {run}=require('../bot.js'), copy=x=>JSON.parse(JSON.stringify(x));
const out={arm,mode,seed,rank:{},heroes:{},unit:{},t3b:null,terminal:null};
let G,S,H,end;
const snapComps=()=>Array.from(G.ownCompanies(),(c,i)=>{
 const a=Array.from(G.members(c)).filter(m=>!G.isCaptain(m));
 return {no:i+1,avg:a.length?a.reduce((n,m)=>n+m.level,0)/a.length:null,n:a.length,master:a.filter(m=>G.examTier(m)===2).length,
 heroes:a.filter(m=>m.hero).map(m=>[m.hero,m.level,G.levelCap(m),G.heroIdx(m),G.atCap(m)])};
});
const rec=k=>out.heroes[k]??={appearance:null,hire:null,chapters:[],ready:[],capDays:[0,0,0,0],limitFaction:0};
function see(){
 const d=S.day;if(d>400)return;
 const rr=G.rank().name;
 const us=G.ownCompanies(),main=us.length?Array.from(G.members(us[0])).filter(m=>!G.isCaptain(m)&&!m.hero):[];
 out.rank[rr]??=[d,main.length?main.reduce((s,m)=>s+m.level,0)/main.length:null,main.length];
 for(const k of out.pool){
   const r=rec(k),h=H[k],hs=S.heroes[k];
   const m=S.mercs.find(y=>y.hero===k),q=m||S.recruits.find(y=>y.hero===k);
   if(hs?.appeared)r.appearance??=[d,q?.level??null,rr];
   else if(!S.heroAt&&G.rankIndex()>=G.heroAt(k)&&h.faction&&G.standing(h.faction)<=-30)r.limitFaction++;
   if(!m)continue;
   r.hire??=[d,m.level,rr];const ch=G.heroCh(m);
   if(G.atCap(m)&&ch<h.chapters.length)r.capDays[ch]++;
   if(h.chapters[ch]&&G.heroChapterReady(m,ch,h.chapters[ch]))r.ready[ch]??=[d,m.level];
 }
 for(const m of S.mercs)if(!m.hero&&!G.isCaptain(m)){
   const r=out.unit[m.id]??={}; 
   if(m.adv)r.adv??=[d,m.level];if(m.master)r.master??=[d,m.level];
 }
 if(!out.t3b&&us.length===5){
   const c=snapComps();if(c.every(x=>x.avg!==null&&x.avg>=50))out.t3b=d;
 }
}
const ret=run(seed,400,'default',{resolve:mode,shadow:false,onStart(g,ctx){
 G=g;S=G.state;H=vm.runInContext('HEROES',ctx);
 assert.equal(S.paceRule,arm==='P3'?3:5);
 out.pool=Array.from(G.heroKeys());
 if(arm!=='H123')assert.deepEqual(out.pool,pool0);
 out.heal=out.pool.filter(k=>H[k].cls==='cleric');
 out.bands=Object.fromEntries(out.pool.map(k=>[k,G.heroAt(k)]));
 const w=(n,fn)=>{const old=G[n];G[n]=function(...a){return fn(old,a);};};
 w('completeStory',(f,a)=>{
   const {hero,ch}=a[0], m=S.mercs.find(x=>x.hero===hero), before=m?.level??null;
   const v=f.apply(G,a); if(S.day<=400)rec(hero).chapters[ch]=[S.day,before,m?.level??null];
   return v;
 });
 w('endGame',(f,a)=>{const v=f.apply(G,a);if(S.day<=400){out.terminal=[S.day,a[0]];end=snapComps();}return v;});
},onDay:see});
out.end=end||snapComps();out.over=ret.over;out.day=ret.day;out.finalTries=ret.finalTries;out.botHash=crypto.createHash('sha256').update(JSON.stringify(ret)).digest('hex');
console.log(JSON.stringify(out));
