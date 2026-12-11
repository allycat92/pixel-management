'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),z=require('node:zlib');
const [root,out,mode,mr,seed0,limit0]=process.argv.slice(2),seed=+seed0,limit=+(limit0||300);
if(!root||!out||!['basic','scout'].includes(mode)||!['on','off'].includes(mr)||!Number.isInteger(seed)||seed<1||limit<2)throw Error('usage: CHECKOUT OUT basic|scout on|off SEED [horizon=300]');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=path.resolve(root);
process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
if(mode==='scout')process.env.SIM_SCOUT_KNOBS='{"on":true}';
if(mr==='off')process.env.SIM_MOR_KNOBS='{"on":0}';
const {run,makeScript}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
const raw=fs.readFileSync, baseline=makeScript(['battle.js']), hooks=[];
function meter(u,key,v) {
 if(u.side!==0||u.g.kind!=='own'||u.recruit)return;
 let name=typeof v==='string'?v:null;
 if(v&&typeof v==='object'&&u.p){const p=u.p.find(p=>Object.values(p).includes(v));if(p)name=p.name;}
 if(!name&&u.p){const a=u.p.filter(p=>p[key]||(key==='drain'&&p.self?.drain)||(key==='stun-block'&&p.self?.stunImm));if(a.length===1)name=a[0].name;else if(u.p.length===1)name=u.p[0].name;}
 const k=name?key+'|'+name:key, d=u.d60||(u.d60=Object.create(null));d[k]=(d[k]||0)+1;
}
function inject(s,old,newCode,file){
 const at=s.indexOf(old);
 if(at<0||s.indexOf(old,at+old.length)>=0){hooks.push([file,'unmatched',old]);return s;}
 hooks.push([file,'applied',old]);return s.slice(0,at)+newCode+s.slice(at+old.length);
}
const obs=[
 ["if (!best) continue;\n      q.everyNext = t + sk.cd;","if (!best) continue;\n      D60obs(q,'periodic-barrage',q.pv.every); q.everyNext = t + sk.cd;"],
 ["q.smokeNext = st.t + sm.every;","D60obs(q,'smoke',sm); q.smokeNext = st.t + sm.every;"],
 ["if (missed || (dg > 0 && st.r() < dg)) {","if (missed || (dg > 0 && st.r() < dg)) { if(!missed)D60obs(t,'dodge');"],
 ["if (v) { if (v.vsBig && isBig(e)) d *= 1 + v.vsBig; else if (v.vsMon && e.mon) d *= 1 + v.vsMon; }","if (v) { if (v.vsBig && isBig(e)) { D60obs(u,'vsBig'); d *= 1 + v.vsBig; } else if (v.vsMon && e.mon) {D60obs(u,'vsMon'); d *= 1 + v.vsMon;} }"],
 ["if (v.vsBig && isBig(e)) d *= 1 + v.vsBig;\n        else if (v.vsMon && e.mon) d *= 1 + v.vsMon;","if (v.vsBig && isBig(e)) { D60obs(u,'vsBig'); d *= 1 + v.vsBig; }\n        else if (v.vsMon && e.mon) { D60obs(u,'vsMon'); d *= 1 + v.vsMon; }"],
 ["if (v.preferDmg && basic && isDiver(e, st.units.filter((a) => a.alive && !a.fled))) d *= 1 + v.preferDmg;","if (v.preferDmg && basic && isDiver(e, st.units.filter((a) => a.alive && !a.fled))) {D60obs(u,'preferDamage'); d *= 1 + v.preferDmg;}"],
 ["for (const l of v.lowHp) if (l.atk && ratio(u) <= l.at) a += l.atk;","for (const l of v.lowHp) if (l.atk && ratio(u) <= l.at) {D60obs(u,'low-HP-attack',l); a += l.atk;}"],
 ["if (u.pv) for (const l of u.pv.lowHp) if (l.dr && ratio(u) <= l.at) d += l.dr;","if (u.pv) for (const l of u.pv.lowHp) if (l.dr && ratio(u) <= l.at) {D60obs(u,'low-HP-protection',l); d += l.dr;}"],
 ["if (h.mark && (!h.one || primary)) {","if ((h.mark||h.hobble)&&(!h.one||primary)||h.slow||h.dot||h.antiheal||h.silence||h.weaken)D60obs(u,'hit-effect',h.name);\n      if (h.mark && (!h.one || primary)) {"],
 ["if (sk.drain && u.alive) {","if (sk.drain && u.alive) { if(u.pv?.self.drain&&sk===u.skills[0]&&dealt>0&&u.hp<u.maxHp)D60obs(u,'drain');"]
,
 ['function passiveStart(st) {','function passiveStart(st) {\n for(const u of st.units){if(u.side===0&&u.g.kind==="own"&&u.p)for(const p of u.p){const s=p.self;if(s&&(s.hp||s.atk||s.def))D60obs(u,"baked-stat",p.name);}}'],
 ['v.opening.forEach((o) => {','v.opening.forEach((o) => { D60obs(u,"opening",o);'],
 ['function summonOf(st, u, s, i) {','function summonOf(st, u, s, i) { D60obs(u,"summon",s);'],
 ["for (const k of AURA_KEYS) if (a[k]) put(q, a.name, k, k === 'aoe' ? a[k] - 1 : a[k]);","for (const k of AURA_KEYS) if (a[k]) put(q, a.name, k, k === 'aoe' ? a[k] - 1 : a[k]); D60obs(p,'aura-covered',a.name);"],
 ["if (e.side === p.side || dist(p, e) > d.r) continue;","if (e.side === p.side || dist(p, e) > d.r) continue; D60obs(p,'debuff-covered',d.name);"],
 ["const n = min(a.max || 99, p.g.downs);","const n = min(a.max || 99, p.g.downs); D60obs(p,'ally-down-aura',a.name);"],
 ["if (q) addBuff(st, u, { atk: q.pv.unstun.atk, dur: q.pv.unstun.dur }, 'unstun');","if (q) { D60obs(q,'unstun',q.pv.unstun); addBuff(st, u, { atk: q.pv.unstun.atk, dur: q.pv.unstun.dur }, 'unstun'); }"],
 ["q.tauntNext = t + (T.every || 10);","D60obs(q,'taunt',T); q.tauntNext = t + (T.every || 10);"],
 ["const part = dmg * min(0.35, gb.pv.guard.share);","const part = dmg * min(0.35, gb.pv.guard.share); if(part>0)D60obs(gb,'guard',gb.pv.guard);"],
 ["target.downAt = st.t;","target.downAt = st.t; if (target.d60Down==null)target.d60Down=st.t;"],
 ["st.ultLog.push({ u, key: u.ult.key, t: st.t });","st.ultLog.push({ u, key: u.ult.key, t: st.t }); if(st.mor)(st.d60Ult||(st.d60Ult=[])).push({u,t:st.t,before:st.mor.P.slice(),after:null});"],
 ["if (e.pv && e.pv.self.stunImm) return;","if (e.pv && e.pv.self.stunImm) { D60obs(e,'stun-block'); return; }"],
 ["if (w) { u.healed += heal(st, w, dealt * v.lifelink);","if (w) { D60obs(u,'lifelink'); u.healed += heal(st, w, dealt * v.lifelink);"],
 ["u.g.units.forEach((q) => { if (q.alive && !q.fled) addBuff(st, q, { atk: v.firstHit.atk, dur: v.firstHit.dur }, 'firstHit'); });","D60obs(u,'firstHit',v.firstHit); u.g.units.forEach((q) => { if (q.alive && !q.fled) addBuff(st, q, { atk: v.firstHit.atk, dur: v.firstHit.dur }, 'firstHit'); });"],
 ["if (u.pv && u.pv.healBuff) addBuff(st, a, { def: u.pv.healBuff.dr, dur: u.pv.healBuff.dur }, 'healBuff');","if (u.pv && u.pv.healBuff) { D60obs(u,'healBuff',u.pv.healBuff); addBuff(st, a, { def: u.pv.healBuff.dr, dur: u.pv.healBuff.dur }, 'healBuff'); }"],
 ["else if (u.empower > 0) { u.empower--; mul = u.pv.afterSpecial.dmgMul; }","else if (u.empower > 0) { D60obs(u,'afterSpecial',u.pv.afterSpecial); u.empower--; mul = u.pv.afterSpecial.dmgMul; }"],
 ["u.lowShield = true; setShield(u, u.maxHp * l.shield);","u.lowShield = true; D60obs(u,'low-shield',l); setShield(u, u.maxHp * l.shield);"],
 ['q.reviveUsed = true;','q.reviveUsed = true; D60obs(q,"revive",q.pv.revive);'],
 ['u.warded = true; setShield(u, u.maxHp * w.shield);','u.warded = true; D60obs(q,"ward",w); setShield(u, u.maxHp * w.shield);'],
 ['if (k.atk) { const n = u.killN','D60obs(u,"onKill",k); if (k.atk) { const n = u.killN']
];
let instr;
try{
 fs.readFileSync=function(f,...args){
  const s=raw.call(this,f,...args);
  if(typeof f!=='string'||typeof s!=='string')return s;const file=path.basename(f);
  if(file==='battle.js')return obs.reduce((t,[a,b])=>inject(t,a,b,file),s);
  if(file==='morale.js')return inject(s,'const nu = heir || aideU;','const nu = heir || aideU; if(nu&&vs===0&&g.kind==="own")(st.d60Succ||(st.d60Succ=[])).push([g.id,nu.id,nu.job||nu.cls,nu.aide||0,heir?1:0,st.t,S.P.slice()]);',file);
  return s;
 };
 instr=makeScript(['battle.js'],'const D60obs = '+meter.toString()+';');
}finally{fs.readFileSync=raw;}
if(hooks.some(h=>h[1]!=='applied'))throw Error(JSON.stringify(hooks.filter(h=>h[1]!=='applied')));
const ref=vm.createContext({console,localStorage:{setItem(){},getItem(){return null;},removeItem(){}}});baseline.runInContext(ref);ref.Game.devWorld=2;ref.Game.newGame("battle");
const round=(x,p=2)=>+x.toFixed(p),K=(spec,hash)=>spec.seed+':'+hash+':'+(spec.groups||[]).length;
const rows=[],seen=new WeakSet,traces=new Map();let checks=0,missing=0,roster,params;
function summarize(st,rec,spec){
 const gs=st.groups.filter(g=>g.side===0&&g.kind==='own');
 const units=gs.flatMap(g=>g.units.filter(u=>!u.recruit).map(u=>({
  id:u.id,k:u.capKey||null,hero:u.heroKey||null,job:u.job||u.cls,base:u.cls,lv:u.level||null,leader:!!u.leader,aide:u.aide||0,ultReady:!!u.ult,
  down:u.d60Down??null,stood:!!(u.alive&&!u.fled&&!g.routed),damage:Math.round(u.dealt),heal:Math.round(u.healed),kills:u.kills,
  ps:u.p?.map(x=>x.name)||[],used:u.d60||null,g:g.id
 })));
 const succ=st.d60Succ||[];
 if(!st.mor)for(const g of gs){const n=g.d60Legacy;if(n)succ.push(n);}
 const ult=(st.ultLog||[]).filter(x=>x.u.side===0&&x.u.g.kind==='own').map(x=>{
  const q=(st.d60Ult||[]).find(a=>a.u===x.u&&a.t===x.t);
  return {id:x.u.id,k:x.u.capKey||null,job:x.u.job||x.u.cls,g:x.u.g.id,t:round(x.t),pre:q?.before||null,post:q?.after||q&&st.mor.P.slice()||null,sample:q?round((q.at??st.t)-q.t):null};
 });
 const enemy=spec.groups.filter(g=>g.side===1).map(g=>{
  const shape=g.units.map(u=>u.mon||u.capKey||u.arch||u.cls||'?').sort().join('+');return g.kind+':'+shape;
 }).sort().join('/');
 const hp=spec.groups.filter(g=>g.side===1).reduce((t,g)=>t+g.units.reduce((s,u)=>s+(u.st?.hp||0),0),0);
 return {hash:rec.hash,win:rec.winner===0,end:rec.end,t:rec.t,enemy,hp:Math.round(hp),units,succ,ult,mor:rec.mor||null};
}
const r=run(seed,limit-1,'all',{script:instr,resolve:'battle',shadow:false,scoutBot:'base',onStart(g,ctx){
 if(g.state.paceRule!==8||g.state.unitRule!==2||Boolean(g.state.scoutRule)!==(mode==='scout')||Number(ctx.Stats.MOR.ON)!==Number(mr==='on'))throw Error('wrong cohort');
 roster=vm.runInContext('({captains:Object.fromEntries(Object.entries(CAPTAINS).map(([k,c])=>[k,{name:c.name,title:c.title,start:STARTER_CAPTAINS.includes(k)}])),jobs:Object.fromEntries([CLASSES,ADV_CLASSES,MASTER_CLASSES].flatMap((a,i)=>Object.entries(a).map(([k,c])=>[k,{name:c.name,tier:i}])))})',ctx);
 params={MOR:ctx.Stats.MOR};
 const B=ctx.Battle;
 B.run=function(spec){
  const st=B.begin(spec);
  while(!st.over){
   B.step(st);
   if(st.d60Ult)for(const a of st.d60Ult)if(!a.after&&st.t+1e-9>=a.t+3){a.after=st.mor.P.slice();a.at=st.t;}
   if(!st.mor)for(const g of st.groups){const u=g.heir;if(g.kind==='own'&&u&&u.alive&&!g.d60Legacy)g.d60Legacy=[g.id,u.id,u.job||u.cls,u.aide||0,1,st.t,null];}
  }
  const rec=B.record(st);
  if(checks<3){const std=ref.Battle.run(spec);if(JSON.stringify(std)!==JSON.stringify(rec))throw Error('record changed '+JSON.stringify([seed,checks,...Object.keys(rec).filter(k=>JSON.stringify(std[k])!==JSON.stringify(rec[k])).map(k=>[k,std[k],rec[k]])]));checks++;}
  traces.set(K(spec,rec.hash),summarize(st,rec,spec));return rec;
 };
},onReport(r,g,ctx){
 if(!r.quest||seen.has(r))return;seen.add(r);
 const stages=r.final?[...r.final.duels.map((b,i)=>['duel',i,b]),['raid',0,r.final.raid]]:[['report',0,r.battle]];
 for(const [stage,i,b] of stages){
  if(!b?.spec)continue;
  const k=K(b.spec,b.hash);let t=traces.get(k);
  if(!t){ctx.Battle.run(b.spec);t=traces.get(k);missing++;}
  if(!t||t.hash!==b.hash)throw Error('archive mismatch');
  if(t.units.length)rows.push({d:g.state.day,q:r.quest.id,quest:r.quest.type,star:r.quest.level,issuer:r.quest.issuer,opponent:r.quest.target||r.quest.enemy||null,stage,i,result:r.outcome,...t});
  traces.delete(k);
 }
}});
if(checks<3)throw Error("unverified run");
fs.mkdirSync(out,{recursive:true});
const file=path.join(out,mode+'-'+mr+'-'+seed+'.json.gz'),dest=file+'.tmp';
fs.writeFileSync(dest,z.gzipSync(JSON.stringify({schema:2,mode,mr,seed,limit,day:r.day,over:r.over,checks,missing,hooks,roster,params,rows,bot:r}),{level:3}));fs.renameSync(dest,file);
console.log(JSON.stringify({mode,mr,seed,battles:rows.length,day:r.day,checks,missing}));
