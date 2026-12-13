'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const [mode,arm,seedRaw]=process.argv.slice(2), seed=Number(seedRaw);
assert(['battle','roll'].includes(mode)&&Number.isInteger(seed)&&seed>0);
const ok=/^(P3|R4|R4K1|R5|R5K1|C50|C75|A(?:22|24|26)M(?:60|75))$/.test(arm);assert(ok);
const rule=arm==='P3'?3:arm.startsWith('R4')?4:5, days=mode==='battle'?500:400;
process.env.SIM_PACE_KNOBS=JSON.stringify({on:true,rule});
const {run}=require('../bot.js');
const m=/^A(\d+)M(\d+)$/.exec(arm), wk=m?{at:+m[1],overMul:+m[2]/100}:arm.startsWith('C')?{capShare:+arm.slice(1)/100}:{};
const knobs=arm.endsWith('K1')?JSON.parse(fs.readFileSync(require('path').join(__dirname,'d24-current-candidate.json'),'utf8')):undefined;
const result={mode,arm,seed,rule,days,wk,knobs:knobs||{},cal:[],reports:[],dispatch:[],field:{}};
let G,S;
const keyOf=c=>!c?.campaign?.champ||c.final?null:c.campaign.capital?(c.campaign.lead?'capitalLead':'capitalSupport'):(c.campaign.lead?'lead':'support');
const stats=c=>{const k=keyOf(c);return k?(result.field[k]??={offered:{},taken:{},won:{},n:0,loss:0,first:[] }):null};
const inc=(d,x)=>d[x]=(d[x]||0)+1;
const seen=new Set(), offerBands=new Map(), counterFields=new Set();
const alternatives={
 support:{C0:{},AllyDown:{CHAMP_ALLY:1.15},AllyUp:{CHAMP_ALLY:1.45},CaptainDown:{CHAMP_K:[1.45,2.2]},HeroDown:{CHAMP_KH:1.75}},
 lead:{C0:{},LvDown:{CHAMP_LV:[27,39]},LvUp:{CHAMP_LV:[33,45]},CaptainDown:{CHAMP_K:[1.45,2.2]},HeroDown:{CHAMP_KH:1.75}},
 capital:{C0:{},CapDown:{CAP_K:1.3},CapUp:{CAP_K:1.7},CaptainDown:{CHAMP_K:[1.45,2.2]},HeroDown:{CHAMP_KH:1.75}}
};
const probe=(q,u,sp,e,G,ctx)=>{
 if(arm!=='R5'||seed>24)return;
 const k=keyOf(q);
 if(!k||counterFields.has(k))return; counterFields.add(k);
 const K=vm.runInContext('Stats.KN',ctx),B=vm.runInContext('Battle',ctx);
 const w={k,day:G.state.day,id:q.id,rank:G.rank().name,slots:q.campaign.slots,
 champs:sp.groups.map(g=>[g.kind,g.side,g.champ?g.units.filter(x=>x.unique).length:0]),variants:{}};
 (result.counter??=[]).push(w);
 for(const [key,patch] of Object.entries(alternatives[k.startsWith('capital')?'capital':k])){
  const orig=Object.fromEntries(Object.keys(patch).map(x=>[x,K[x]]));
  try{
   Object.assign(K,patch);
   const spec=key==='C0'?sp:G.muster(q,u), est=key==='C0'?e:G.forecast(spec), r=B.run(spec);
   w.variants[key]=[est.band,+est.R.toFixed(4),r.winner===0,r.t,r.end];
  }finally{Object.assign(K,orig);}
 }
};
const lv=()=>G.ownCompanies().map(co=>{const x=G.members(co).filter(u=>!G.isCaptain(u));return {id:co.id,size:x.length,avg:x.length?x.reduce((a,u)=>a+u.level,0)/x.length:null};}).filter(x=>x.size>0).sort((a,b)=>b.avg-a.avg||a.id-b.id).slice(0,5);
const r=run(seed,days,'default',{resolve:mode,knobs,shadow:false,onStart(g,ctx){
 G=g;S=g.state;assert.equal(S.paceRule,rule);
 vm.runInContext('Object.assign(HEGEMON_WAR,'+JSON.stringify(wk)+')',ctx);
 const dispatch=g.dispatch, rise=g.riseCalamity, finish=g.endGame;
 g.dispatch=function(id,u){const q=S.contracts.find(c=>c.id===id),n=S.missions.length;const ret=dispatch.call(this,id,u);if(q?.final&&S.missions.length>n)result.dispatch.push({day:S.day,target:q.target,groups:u.length,kings:!!q.kings,left:q.kings?Array.from(this.kingsOpen(q.target)):null});
 if(rule===5&&S.missions.length>n&&q?.campaign&&!q.final){
  const row=stats(q);row.n++;const mi=S.missions.at(-1), sp=mi.spec;
  const band=offerBands.get(q.id)??'roll';
  inc(row.taken,band);
  if(row.first.length<4)row.first.push({day:S.day,id:q.id,rank:this.rank().name,units:u.length,slots:q.campaign.slots,enemy:(sp?.groups||[]).filter(g=>g.side===1).flatMap(g=>g.units.filter(x=>x.unique)).length,ally:(sp?.groups||[]).filter(g=>g.side===0).flatMap(g=>g.units.filter(x=>x.unique)).length});
 }
 return ret;};
 g.riseCalamity=function(key,r,o){
  const by=o?.by??null, w=(S.annihs||[]).filter(a=>a.f===by||a.r===by).at(-1);
  result.cal.push({day:S.day,key,by,seal:o?.seal?.key,ready:!!(S.sealReady||this.sealReadyNow()),lv:lv(),war:w?{f:w.f,r:w.r,start:w.day,end:w.end,loser:w.loser??null}:null,bypass:!!this.annihSeal(by)});
  return rise.call(this,key,r,o);
 };
 g.endGame=function(key,info){if(key==='salvation')result.salvLv=lv();return finish.call(this,key,info);};
},onBattleOffer(q,u,sp,e,G,ctx){probe(q,u,sp,e,G,ctx);const x=rule===5&&stats(q);if(x)offerBands.set(q.id,e.band);if(x&&!seen.has(q.id)){seen.add(q.id);inc(x.offered,e.band);}},
onReport(q){const x=rule===5&&stats(q.quest);if(x){const win=['success','great'].includes(q.outcome);if(win)inc(x.won,q.battle?.band??'roll');else x.loss++;}
if(q.quest?.final||q.final)result.reports.push({day:S.day,target:q.quest?.target??q.final?.cal??null,outcome:q.outcome,joined:q.final?.joined?.length??null,injuries:q.members?.filter(x=>x.injury>0).length??0,deaths:q.members?.filter(x=>x.dead).length??0});}});
assert.equal(r.finalTries,result.dispatch.length);
result.wars=(S.annihs||[]).map(a=>({...a,state:a.end||(a.paused?'paused':'running'),eventDay:a.endDay||a.paused||null}));
result.ending=r.w2?.ending??null;result.over=r.over;result.day=r.day;result.finalTries=r.finalTries;result.ready=S.sealReady??null;result.gold=r.gold;
assert(rule>=5||result.wars.length===0);
console.log(JSON.stringify(result));
