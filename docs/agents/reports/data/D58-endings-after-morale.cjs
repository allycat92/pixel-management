'use strict';
// Run one pinned deterministic bot trial; stdout is one JSON record.
if(process.argv[2]==='summary'){
const fs=require('node:fs'),path=require('node:path');
const files=process.argv.slice(3).filter(x=>x.endsWith('.json'));
const all=files.map(f=>JSON.parse(fs.readFileSync(f)));
const keys=['salvation','liberation','conquest','hegemony','darkness','bankrupt','empty','running'];
const outcome=r=>r.ending||'running';
const q=(vs,p)=>{if(!vs.length)return null;const xs=vs.slice().sort((a,b)=>a-b),i=p*(xs.length-1),lo=Math.floor(i),hi=Math.ceil(i);return Number((xs[lo]+(xs[hi]-xs[lo])*(i-lo)).toFixed(2));};
const stat=vs=>[vs.length,q(vs,.1),q(vs,.5),q(vs,.9)];
const metrics={
 launched:r=>r.finalLaunches.length,returned:r=>r.finalReports.length,nonFinal:r=>r.otherCampaigns,
 activeCal:r=>r.activeCal.length,newCal:r=>r.newCal.length,
 calDays:r=>r.win.filter(d=>d.cal).length,captain0:r=>r.firstPoint.captains,captain1:r=>r.lastPoint.captains, captainDiff:r=>r.lastPoint.captains-r.firstPoint.captains,
 seated0:r=>r.firstPoint.seated,seated1:r=>r.lastPoint.seated,gold0:r=>r.firstPoint.gold,gold1:r=>r.lastPoint.gold,goldDiff:r=>r.lastPoint.gold-r.firstPoint.gold
};
const report={n:all.length,groups:{},pairs:{},perSeed:[]},table=r=>({...Object.fromEntries(Object.entries(metrics).map(([k,fn])=>[k,fn(r)])),top:r.lastPoint.factions[0],tw:r.tw?.length||0});
const valid=new Set;
for(const a of all){
 if(!['basic','scout'].includes(a.mode)||!['on','off'].includes(a.morale)||!keys.includes(outcome(a))||a.seed<1||a.seed>(a.mode==='basic'?50:20)||!Number.isInteger(a.seed)||a.nDays!==Math.min(a.day,30)||a.gold!==a.lastPoint.gold||a.win[0].day!==a.first||a.win.at(-1).day!==a.day)throw Error('invalid record '+JSON.stringify([a.mode,a.morale,a.seed,a.day,a.nDays,a.first]));
 const id=[a.mode,a.morale,a.seed].join('/');
 if(valid.has(id))throw Error('duplicate '+id);valid.add(id);
}
for(const mode of ['basic','scout']){
 const groups={};
 for(const m of ['off','on']){
  const rs=all.filter(r=>r.mode===mode&&r.morale===m).sort((a,b)=>a.seed-b.seed);
  const stats=ss=>({day:stat(ss.map(r=>r.day)),metrics:Object.fromEntries(Object.entries(metrics).map(([k,fn])=>[k,stat(ss.map(fn))]))});
  groups[m]=rs;
  report.groups[mode+'/'+m]={n:rs.length,finished:rs.filter(r=>r.ending).length,medianEnd:q(rs.filter(r=>r.ending).map(r=>r.day),.5),tw:rs.reduce((t,r)=>t+(r.tw?.length||0),0),finalReturns:rs.reduce((t,r)=>t+r.finalReports.length,0),wins:rs.flatMap(r=>r.finalReports).filter(x=>['great','success'].includes(x.out)).length,all:stats(rs.filter(r=>r.ending)),running:stats(rs.filter(r=>!r.ending)),outcomes:Object.fromEntries(keys.map(k=>[k,stats(rs.filter(r=>outcome(r)===k))]))};
 }
 const pairs=groups.off.flatMap(off=>{const on=groups.on.find(r=>r.seed===off.seed);return on?[{off,on}]:[];});
 const bothSame=pairs.filter(x=>x.off.ending&&x.off.ending===x.on.ending),both=pairs.filter(x=>x.off.ending&&x.on.ending),bothSalv=pairs.filter(x=>x.off.ending==='salvation'&&x.on.ending==='salvation'),by={};
 for(const {off,on} of pairs){const k=outcome(off)+' -> '+outcome(on);by[k]=(by[k]||0)+1;report.perSeed.push({mode,seed:on.seed,off:{ending:outcome(off),day:off.day,cause:off.cause,early:off.early,...table(off)},on:{ending:outcome(on),day:on.day,cause:on.cause,early:on.early,...table(on)}});}
 const change=rs=>Object.fromEntries(Object.entries(metrics).map(([k,fn])=>[k,stat(rs.map(({off,on})=>fn(on)-fn(off)))]));
 const date=rs=>{const vs=rs.map(({off,on})=>on.day-off.day); return {stat:stat(vs),later:vs.filter(x=>x>0).length,equal:vs.filter(x=>x===0).length,earlier:vs.filter(x=>x<0).length};};
 report.pairs[mode]={n:pairs.length,by,both:date(both),same:date(bothSame),salvation:date(bothSalv),sameMetrics:change(bothSame),salvationMetrics:change(bothSalv),allPairedMetrics:change(pairs)};
}
console.log(JSON.stringify(report,null,2));

process.exit(0);
}
const path=require('node:path');
const [root,mode,morale,raw,quiet]=process.argv.slice(2);
const seed=Number(raw);
if(!root||!['basic','scout'].includes(mode)||!['on','off'].includes(morale)||!Number.isInteger(seed)||seed<1||![undefined,'plain'].includes(quiet))throw Error('usage: node D58-endings-after-morale.cjs CHECKOUT basic|scout on|off SEED [plain]');
for(const key of Object.keys(process.env))if(key.startsWith('SIM_'))delete process.env[key];
process.env.SIM_ROOT=path.resolve(root);
process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
if(mode==='scout')process.env.SIM_SCOUT_KNOBS='{"on":true}';
if(morale==='off')process.env.SIM_MOR_KNOBS='{"on":0}';
const {run}=require(path.join(process.env.SIM_ROOT,'tools/sim/bot.js'));
const days=[],finalReports=[],otherCampaigns=[],launches=[];
let G;
function point(g){
 const s=g.state;
 const d={day:s.day,gold:s.gold,captains:s.mercs.filter(m=>g.isCaptain(m)).length,
   seated:g.ownCompanies().filter(c=>g.captainOf(c)).length,cal:s.calamity||null,
   totalWar:s.totalWar?.f&&!s.totalWar.end?s.totalWar.f:null,
   factions:g.aliveFactions().map(f=>[f,g.provincesOf(f).length,g.standing(f)]).sort((a,b)=>b[1]-a[1]).slice(0,1)};
 if(days.at(-1)?.day===d.day)days[days.length-1]=d;else days.push(d);
}
const opts={
 resolve:'battle',shadow:false,scoutBot:'base',onStart(g,ctx){
  G=g;
  if(quiet!=='plain'){
   const dispatch=g.dispatch;
   g.dispatch=function(id,units){
    const s=g.state,q=s.contracts.find(x=>x.id===id),n=s.missions.length;
    const ret=dispatch.call(this,id,units);
    if(q?.final&&s.missions.length>n)launches.push({day:s.day,q:id});
    return ret;
   };
  }
  const s=g.state;
  if(s.paceRule!==8||s.unitRule!==2||Boolean(s.scoutRule)!==(mode==='scout')||Number(ctx.Stats.MOR.ON)!==Number(morale==='on'))throw Error('wrong test settings');
 }
};
if(quiet!=='plain'){
 opts.onDay=point;
 opts.onReport=(r,g)=>{const q=r.quest;if(q.final)finalReports.push({day:g.state.day,key:q.id,out:r.outcome,hash:r.final?.raid?.hash??r.battle?.hash??null});else if(q.campaign)otherCampaigns.push({day:g.state.day,out:r.outcome,target:q.target});};
}
const r=run(seed,499,'all',opts),s=G.state;
if(s.day!==r.day||s.day>500||(!s.over&&s.day!==500))throw Error('unexpected observation limit');
if(quiet==='plain'){console.log(JSON.stringify(r));process.exit(0);}
point(G);
const first=Math.max(1,s.day-29), win=days.filter(d=>d.day>=first);
const inside=arr=>arr.filter(x=>x.day>=first&&x.day<=s.day);
const cal=(s.calamityLog||[]).map(x=>({key:x.key,day:x.day,end:x.end||null,endDay:x.endDay??null}));
const tw=(s.totalWars||[]).map(x=>({f:x.f,day:x.day,end:x.end||null,endDay:x.endDay??null}));
if(launches.length!==r.finalTries)throw Error('dispatch count differs from official bot');
const active=cal.filter(x=>x.day<=s.day&&(x.endDay===null||x.endDay>=first));
const sum={mode,morale,seed,day:r.day,ending:s.over||null,cause:s.ending?.cause??null,early:s.ending?.early??false,
 gold:r.gold,first,firstPoint:win[0],lastPoint:win.at(-1),nDays:win.length,finalLaunches:inside(launches),finalReports:inside(finalReports),otherCampaigns:inside(otherCampaigns).length,
 cal,activeCal:active.map(x=>x.key),newCal:inside(cal).map(x=>x.key),
 finalTries:r.finalTries,finalReturns:finalReports.length,tw,win,
 bot:r};
console.log(JSON.stringify(sum));
