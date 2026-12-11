'use strict';
const fs=require('node:fs'),z=require('node:zlib');
const files=process.argv.slice(2).filter(f=>f.endsWith('.gz'));
if(!files.length)throw Error('D60-outlier-summary.cjs RAW/*.json.gz');
const runs=[],stats={captain:{},job:{},hero:{},successor:{},successorBase:{}},axes={captain:[],job:[]},pairs={},seen=new Set;
const probs={},capPass={},stageRows={},norm=(a,p=2)=>+a.toFixed(p);
let roster,params;
const zero=()=>({n:0,w:0,alive:0,down:0,downW:0,damage:0,healed:0,kills:0,ultEligible:0,ult:0,ultW:0,ultWindow:0,ultEarlyEnd:0,ultAlly:0,ultEnemy:0,passN:0,passUsed:0,passTriggers:0,passEffects:{},seeds:{}});
function box(type,k,mr){const a=stats[type][k]??={on:zero(),off:zero()};return a[mr];}
function enter(t,k,mr,r,u,a,sd){
 const b=box(t,k,mr);
 b.n++;b.w+=r.win;b.alive+=u.stood;b.down+=u.down!==null;b.downW+=u.down!==null&&r.win;b.damage+=u.damage;b.healed+=u.heal;b.kills+=u.kills;
 b.seeds[sd]=(b.seeds[sd]||0)+1;
 b.ultEligible+=u.ultReady?1:0;
 if(a){b.ult++;b.ultW+=r.win;if(a.pre&&a.post){if(a.sample>=2.98){b.ultWindow++;b.ultAlly+=a.post[0]-a.pre[0];b.ultEnemy+=a.post[1]-a.pre[1];}else b.ultEarlyEnd++;}}
 if(u.ps.length)b.passN++;
 if(u.used){
  b.passUsed++;
  for(const [k,n] of Object.entries(u.used)){b.passTriggers+=n;b.passEffects[k]=(b.passEffects[k]||0)+n;}
 }
}
for(const file of files){
 const a=JSON.parse(z.gunzipSync(fs.readFileSync(file)));const id=a.mode+'/'+a.mr+'/'+a.seed;
 if(seen.has(id))throw Error('duplicate '+id);seen.add(id);
 if(!roster){roster=a.roster;params=a.params;}
 if(JSON.stringify(a.roster)!==JSON.stringify(roster))throw Error('roster mismatch '+id);
 if(a.rows.some(r=>r.d>a.limit)||a.day>a.limit||a.checks!==3||a.hooks.some(h=>h[1]!=='applied'))throw Error('unverified run '+id);
 runs.push({id,mode:a.mode,mr:a.mr,seed:a.seed,day:a.day,over:a.over,battles:a.rows.length,schema:a.schema||1,checks:a.checks,missing:a.missing});
 const mode=a.mode,mr=a.mr,sd=mode+'/'+a.seed,pairsKey=sd+'/'+mr, a0=pairs[pairsKey]??={n:0,w:0,end:{},cap:0,capDown:0,ult:0,succ:0};
 for(const r of a.rows){
  a0.n++;a0.w+=r.win;a0.end[r.end]=(a0.end[r.end]||0)+1;a0.ult+=r.ult.length;a0.succ+=r.succ.length;
  stageRows[mr+'/'+r.stage]=(stageRows[mr+'/'+r.stage]||0)+1;
  const gs={};for(const u of r.units)(gs[u.g]??=[]).push(u);
  for(const g of Object.values(gs)){
   const levels=g.map(u=>u.lv).filter(Number.isFinite);
   if(!levels.length)continue;
   const mean=levels.reduce((x,y)=>x+y,0)/levels.length;
   // Exact realized opponent unit composition and encounter. The coarser version
   // matches mean level in fixed width-2 bins; exact keeps the mean to 0.1.
   const base=[mode,r.stage,r.quest,r.star,r.opponent||'?',r.enemy,g.length];
   const coarse=JSON.stringify([...base,Math.floor(mean/2)*2]),precise=JSON.stringify([...base,norm(mean,1)]);
   const hpBin=Math.floor(Math.log(Math.max(1,r.hp))/Math.log(1.25));
   const binHP=JSON.stringify([...base,Math.floor(mean/2)*2,hpBin]);
   const enemyCount=r.enemy.split('/').reduce((x,g)=>x+(g.split(':')[1]?.split('+').length||0),0);
   const fb=[mode,r.stage,r.quest,r.star,r.opponent||r.enemy.split('/').map(x=>x.split(':')[0]).join('/'),g.length,enemyCount,Math.floor(mean/2)*2];
   const family=JSON.stringify(fb),familyHP=JSON.stringify([...fb,hpBin]);
   for(const u of g){
    const ult=r.ult.find(x=>x.id===u.id&&x.g===u.g);
    const key=u.k|| (roster.jobs[u.job]?u.job:null);
    if(u.k){enter('captain',u.k,mr,r,u,ult,sd);a0.cap++;a0.capDown+=u.down!==null;}
    else if(key){enter('job',key,mr,r,u,ult,sd);}
    else if(u.hero)enter('hero',u.hero,mr,r,u,ult,sd);
    if(key)axes[u.k?'captain':'job'].push({key,mr,sd,coarse,precise,binHP,family,familyHP,w:r.win?1:0,down:u.down===null?0:1});
   }
  }
  for(const [i,unit,k,role,heir,t,p0] of r.succ){
   const q=roster.jobs[k]?.name||roster.captains[k]?.name||k;
   const tag=heir?'기술 승계':role===1?'정식 부관':role===2?'대리 부관':'기타';
   const b=box('successor',tag+' / '+q,mr);b.n++;b.w+=r.win;
   b.seeds[sd]=(b.seeds[sd]||0)+1;
   const u=r.units.find(u=>u.g===i&&u.id===unit);
   const base=u?.base||k;
   const byBase=box('successorBase',tag+' / '+(roster.jobs[base]?.name||base),mr);
   byBase.n++;byBase.w+=r.win;byBase.seeds[sd]=(byBase.seeds[sd]||0)+1;
  }
 }
}
// Observational comparison: stratified other classes, excluding the focal key.
// Leave-one-type-out comparator within a stratum, minimum 4 other participations.
const matching={},minControl=4;
for(const [type,values] of Object.entries(axes)){
 matching[type]={};
 for(const typ of ['coarse','precise','binHP','family','familyHP']){
  const strata={on:new Map(),off:new Map()};
  for(const r of values){
   const map=strata[r.mr],id=r[typ];
   let a=map.get(id);if(!a)map.set(id,a={n:0,w:0,k:new Map()});
   let b=a.k.get(r.key);if(!b)a.k.set(r.key,b={n:0,w:0});
   a.n++;a.w+=r.w;b.n++;b.w+=r.w;
  }
  const out=matching[type][typ]={on:{},off:{},cross:{}};
  for(const r of values){
   const a=strata[r.mr].get(r[typ]),b=a.k.get(r.key);
   if(a.n-b.n<minControl)continue;
   const o=out[r.mr][r.key]??={n:0,w:0,expected:0,keys:new Set,seeds:new Set};
   o.n++;o.w+=r.w;o.expected+=(a.w-b.w)/(a.n-b.n);o.keys.add(r[typ]);o.seeds.add(r.sd);
  }
  for(const d of ['on','off'])for(const b of Object.values(out[d])){
   b.lift=norm(100*(b.w-b.expected)/b.n);b.strata=b.keys.size;b.nSeeds=b.seeds.size;delete b.keys;delete b.seeds;
  }
  // Within the same class + covariate stratum, give both modes the same number
  // of effective observations (the smaller of the two counts).
  for(const [s,on] of strata.on){
   const off=strata.off.get(s);if(!off)continue;
   for(const [k,o] of on.k){
    const c=off.k.get(k);if(!c)continue;
    const b=out.cross[k]??={n:0,on:0,off:0,strata:0};
    const wt=Math.min(o.n,c.n);b.n+=wt;b.on+=wt*o.w/o.n;b.off+=wt*c.w/c.n;b.strata++;
   }
  }
  for(const b of Object.values(out.cross)){b.diff=norm(100*(b.on-b.off)/b.n);b.onP=norm(100*b.on/b.n);b.offP=norm(100*b.off/b.n);}
 }
}
for(const cats of Object.values(stats))for(const modes of Object.values(cats))for(const x of Object.values(modes))x.nSeeds=Object.keys(x.seeds).length;
console.log(JSON.stringify({runs,roster,params,counts:{pairs,stageRows},stats,matching}));
