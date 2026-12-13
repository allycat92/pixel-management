'use strict';
// QA only: the instrumented text is compiled in a disposable VM, never written to the checkout.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const [root,out,rawSeed,mode="basic"]=process.argv.slice(2),seed=Number(rawSeed);
if(!root||!out||!['basic','scout'].includes(mode)||!Number.isInteger(seed)||seed<1)throw Error('CHECKOUT OUTPUT SEED');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=path.resolve(root);
process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
if(mode==='scout')process.env.SIM_SCOUT_KNOBS='{"on":true}';
const {makeScript,run}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
const ctrl=makeScript(['battle.js']), read=fs.readFileSync;
const inject=(s,f,t)=>{if(!s.includes(f)||s.indexOf(f)!==s.lastIndexOf(f))throw Error('anchor '+f);return s.replace(f,t);};
const fx=`
  const D62KEYS = new Set(Object.keys(CAPTAINS));
  function d62Watch(st,u,live,way) {
    if (u.side!==0 || u.g.kind!=='own' || !D62KEYS.has(u.capKey) || u.ultUsed) return null;
    const o=u.d62||(u.d62={check:0,met:0,passed:0,rejected:0,stun:0,inactive:0,final:0,
      main:0,backup:0,foes:0});
    const l=live||st.units.filter(v=>v.alive&&!v.fled);
    if (way !== 'final') o.check++;
    const cond=trigMet(st,u,l);
    if (cond) {
      if(way==='final')o.final++;
      else {
        o.met++;
        if(cond.fb)o.backup++;else o.main++;
        if(!u.alive||u.fled||u.g.routed)o.inactive++;
        else if(u.stunUntil>st.t)o.stun++;
      }
    }
    return o;
  }
`;
let script;
try {
 fs.readFileSync=function(f,...args){let s=read.call(this,f,...args);
  if(typeof f!=='string'||typeof s!=='string'||path.basename(f)!=='battle.js')return s;
  s=inject(s,'  function tryUlt(st, u, live) {',fx+'\n  function tryUlt(st, u, live) {\n    const o=d62Watch(st,u,live,"try");');
  s=inject(s,'    return fireUlt(st, u, ctx === true ? {} : ctx, live);','    if(o)o.passed++;\n    const result=fireUlt(st, u, ctx === true ? {} : ctx, live);\n    if(o&&!result)o.rejected++;\n    return result;');
  s=inject(s,'      if (u.ultUsed || !u.alive || u.fled || u.g.routed) continue;\n      live = live || st.units.filter','      if (u.ultUsed || !u.alive || u.fled || u.g.routed) {d62Watch(st,u,live,"skip"); continue;}\n      live = live || st.units.filter');
  s=inject(s,'    st.ultPoke = false;\n    let live = null;','    st.d62Last=()=>{for(const u of st.ultUnits)d62Watch(st,u,null,"final");};\n    st.ultPoke = false;\n    let live = null;');
  return s;
 };
 script=makeScript(['battle.js']);
} finally {fs.readFileSync=read}
const ref=vm.createContext({console,localStorage:{setItem(){},getItem(){return null;},removeItem(){}}});ctrl.runInContext(ref);ref.Game.devWorld=2;ref.Game.newGame('battle');
const keys=new Set(vm.runInContext('Object.keys(CAPTAINS)',ref));
const rows=[], traces=new Map(), seen=new WeakSet();let controls=0, missing=0, ui=null;
const hashes=[];
const k=(s,h)=>s.seed+':'+h+':'+s.groups.length;
const result=run(seed,299,'all',{script,resolve:'battle',shadow:false,scoutBot:'base',
 onStart(g,c) {
  if(g.state.paceRule!==8||g.state.unitRule!==2||Boolean(g.state.scoutRule)!==(mode==='scout')||!c.Stats.MOR.ON)throw Error('wrong cohort');
  const B=c.Battle;
  B.run=s=>{
   const st=B.begin(s);
   while(!st.over)B.step(st);
   if(st.d62Last)st.d62Last();
   const r=B.record(st);
   if(controls<3){
    const bare=ref.Battle.run(s);
    if(JSON.stringify(bare)!==JSON.stringify(r))throw Error('changed baseline: '+s.seed+':'+controls);
    controls++;
   }
   const snapshot = (st.ultUnits||[]).filter(u=>u.side===0&&u.g.kind==='own'&&keys.has(u.capKey)).map(u=>({
     key:u.capKey,id:u.id,cast:!!u.ultUsed,castT:u.ultT??null,down:!u.alive,hp:u.hp,battleT:st.t,
     end:r.end,...(u.d62||{check:0,met:0,passed:0,rejected:0,stun:0,inactive:0,final:0,main:0,backup:0})
   }));
   traces.set(k(s,r.hash),snapshot);
   return r;
  };
 },
 onReport(r,g){
  if(!r.quest||seen.has(r))return;seen.add(r);
  const arr=r.final?[...r.final.duels,r.final.raid]:[r.battle];
  for(const [idx,b] of arr.entries()){
   if(!b?.spec)continue;
   const K=k(b.spec,b.hash), a=traces.get(K);
   if(!a){missing++;continue;}
   const stage=r.final?(idx===r.final.duels.length?'raid':'duel'):'report';
   hashes.push([b.hash,b.spec.seed,stage]);
   for(const x of a)rows.push({seed,day:g.state.day,quest:r.quest.id,stage,star:r.quest.level,stageSeed:b.spec.seed,w:b.winner===0,...x});
   if(!ui&&stage==='report'&&a.some(x=>x.cast&&x.castT>=1&&x.castT<10&&x.battleT-x.castT>0.8)){ui=JSON.parse(JSON.stringify(r));}
   traces.delete(K);
  }
 }
});
if(controls!==3||missing||(!result.over&&result.day!==300))throw Error(JSON.stringify({controls,missing,day:result.day}));
const tmp=out+'.tmp';fs.writeFileSync(tmp,JSON.stringify({mode,seed,controls,missing,day:result.day,terminal:result.over,rows,hashes,ui}));fs.renameSync(tmp,out);
console.log(JSON.stringify({seed,controls,missing,rows:rows.length,casts:rows.filter(x=>x.cast).length}));
