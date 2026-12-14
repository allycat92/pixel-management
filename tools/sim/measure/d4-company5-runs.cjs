'use strict';
// node tools/sim/measure/d4-company5-runs.cjs MODE SEED_LO SEED_HI [pay=1] [days=365]
// D4_STAT: Stats.KN overrides; D4_ROLL: explicit PASSIVE_ROLL key overrides.
// D4_EXT: EXT_MEMBER_MUL override; D4_EXT_NOP: remove extPassives only.
// No files under js/ are written. Identical seeds/policy; actual trajectory can diverge.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const {run,makeScript}=require('../bot.js');
const [mode,lo,hi,payArg,daysArg]=process.argv.slice(2);
const pay=+(payArg||1), days=+(daysArg||365);
assert(['roll','battle'].includes(mode)&&+lo>0&&+hi>=+lo&&pay>0&&pay<=1);
const stats=JSON.parse(process.env.D4_STAT||'{}'), roll=JSON.parse(process.env.D4_ROLL||'{}');
const root=process.env.SIM_ROOT||path.resolve(__dirname,'../../..');
const prelude='var STAT_KNOBS = '+JSON.stringify(stats)+';';
let script=makeScript(mode==='battle'?['battle.js']:[],prelude);
if(Object.keys(roll).length||process.env.D4_EXT||process.env.D4_EXT_NOP){
 const files=['data.js','classes.js','worlds/v2.js','world.js','content.js','game.js','company.js','faction.js','contract.js','evil_path.js','captains.js','stats.js','muster.js',...(mode==='battle'?['battle.js']:[])];
 let src=files.map(f=>fs.readFileSync(path.join(root,'js',f),'utf8')).join('\n');
 function swap(re,repl){assert(re.test(src),String(re));src=src.replace(re,repl);}
 if(Object.keys(roll).length)swap(/const PASSIVE_ROLL = \{ ([^\n}]+) \};/,(_,body)=>{
   for(const [k,v] of Object.entries(roll)){assert(new RegExp('\\b'+k+':').test(body)&&Number.isFinite(v));}
   return 'const PASSIVE_ROLL = { '+body+', ...'+JSON.stringify(roll)+' };';});
 if(process.env.D4_EXT){const m=+process.env.D4_EXT;assert(Number.isFinite(m)&&m>0);swap(/const EXT_MEMBER_MUL = [\d.]+;/,'const EXT_MEMBER_MUL = '+m+';');}
 if(process.env.D4_EXT_NOP)swap(/function extPassives\(cls, L, id, j\) \{/,'function extPassives(cls, L, id, j) { return null;');
 script=new vm.Script(prelude+'\n'+src+'\nObject.assign(this,{Game,PROMOTIONS,PROMOTE_COST,STARTER_CAPTAINS,MASTERS,FACILITIES,Stats'+(mode==='battle'?',Battle':'')+'});');
}
const rankK=process.env.D4_RANK_K&&JSON.parse(process.env.D4_RANK_K);
if(rankK)assert(rankK.length===7&&rankK.every(x=>x>0&&x<2));
const eligible=c=>c.campaign||!(c.final||c.boss||c.story||c.capStory||c.relief||c.lmFeather||c.lmBless||c.sponsor||c.fee);
for(let seed=+lo;seed<=+hi;seed++){
 const dates={}, fights=[], ext=[], cashflow={};let last=null;
 const repriced=new WeakSet();
 const won=x=>['great','success'].includes(x);
 const bucket=d=>d<=30?30:d<=60?60:d<=90?90:d<=120?120:d<=180?180:365;
 const r=run(seed,days,'default',{
  resolve:mode,script,shadow:false,...(process.env.D4_LONG?{policy:c=>!c.final}:{}),
  onStart(g,{Stats}){
   if(rankK){
    const scale=Stats.scale, base=Stats.KN.ENEMY_K;
    Stats.scale=(...a)=>{const k=rankK[Math.min(rankK.length-1,Math.max(0,g.rankIndex()))]; const r=scale(...a);return {...r,k:r.k*k/base};};
   }
   const next=g.nextDay;
   g.nextDay=function(){
    const v=next.call(this), s=this.state;last={day:s.day,gold:s.gold,rep:s.rep,rank:this.rank()?.name,wage:this.weeklyWageTotal(),upkeep:this.weeklyUpkeepTotal()};
    if([30,60,90,120,180,240,365].includes(s.day))dates[s.day]=last;
    return v;
   };
  },
  onDay(g){
   const s=g.state;
   if(s.day>=60&&pay!==1)for(const c of s.contracts){
    if(!eligible(c)||repriced.has(c))continue;
    repriced.add(c);c.reward=Math.round(c.reward*pay);
   }
   if([30,60,90,120,180].includes(s.day))for(const c of g.extCompanies()) ext.push([s.day,c.id,c.level,c.size,c.signFee,c.upkeep,c.share,c.loyalty,g.extPower(c,"battle")]);
  },
  onReport(x,g,{Stats,Battle}){
   const c=x.quest,b=x.battle,d=g.state.day;
   const f=cashflow[bucket(d)]??=[0,0,0,0];f[0]+=x.gold;f[1]+=eligible(c)?x.gold:0;f[2]+=c.campaign?x.gold:0;f[3]++;
   if(b?.spec&&c.final)assert.equal(Battle.run(JSON.parse(JSON.stringify(b.spec))).hash,b.hash);
   fights.push([d,c.level,Stats.kindOf(c),+won(x.outcome),b?.band??null,x.outcome,x.gold,x.members.length,
    x.members.filter(m=>m.injury>0).length,x.members.filter(m=>m.down).length,x.members.filter(m=>m.dead).length,
    x.ext?.length??0,b?.spec?.groups.filter(o=>o.kind==='ext').flatMap(o=>o.units.map(u=>u.p?.length||0))??[],
    b?.hash??null,c.reward,b?.spec?.seed??null,b?.ults??[],b?.spec?.groups.flatMap(y=>y.units.filter(z=>z.ult).map(z=>[y.side,y.kind,z.ult.key,z.ult.pow,z.level]))??[]]);
  }
 });
 console.log(JSON.stringify({seed,mode,pay,days,r,last,dates,fights,ext,cashflow}));
}
