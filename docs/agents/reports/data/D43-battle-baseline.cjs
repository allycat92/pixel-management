#!/usr/bin/env node
'use strict';
// D43: read-only battle/roll QA harness. Run from a checkout of either compared engine.
// node docs/agents/reports/data/D43-battle-baseline.cjs --mode both --from 1 --count 30 --days 300 --out d43.json
// --root (or SIM_ROOT) selects the checkout containing BOTH the bot and game. No dependencies.
// Results are mission-level. Roll shows the frozen shadow band, not an actual tactical battle.
// MOR_KNOBS/SIM_MOR_KNOBS are not interpreted/injected by this collector. The native bot
// may choose to read either on a later engine; on the baseline they are inert.
const fs = require('node:fs'), path = require('node:path');
const args = process.argv.slice(2), value = (k,d) => {const i=args.indexOf(k);return i<0?d:args[i+1];};
const root=path.resolve(value('--root',process.env.SIM_ROOT||path.join(__dirname,'../../../..')));
process.env.SIM_ROOT=root;
const mode=value('--mode','both'), from=Number(value('--from',1)), count=Number(value('--count',30)), days=Number(value('--days',300));
if (!['both','battle','roll'].includes(mode)||![from,count,days].every(n=>Number.isSafeInteger(n)&&n>0)) throw Error('invalid mode/seed/count/days');
const out=value('--out',null), merge=value('--merge',null), bot=merge?null:require(path.join(root,'tools/sim/bot.js'));
const outcomes=new Set(['great','success','fail','disaster']);
const isWon=r=>r.outcome==='great'||r.outcome==='success';
const series=[];
const modes=mode==='both'?['roll','battle']:[mode];
function collapse(B, b) {
  if (!b.spec || !b.end || ['wipe','time'].includes(b.end)) return null;
  if (!B || !B.begin || !B.step || !B.record) return {error:'missing replay API'};
  // Replay this exact frozen loss; use unrounded HP and the engine's own group leader.
  const st=B.begin(b.spec);
  for(let steps=0;!st.over && steps<100000;steps++) B.step(st);
  if(!st.over) return {error:'replay did not finish'};
  const check=B.record(st);
  if(check.hash!==b.hash || check.end!==b.end || check.winner!==b.winner) return {error:'replay mismatch'};
  const g=st.groups.filter(x=>x.side===0 && !x.betray && ['own','ext'].includes(x.kind));
  const standing=g.flatMap(x=>x.units.filter(u=>u.alive&&!u.summon&&!u.recruit));
  const down=g.map(x=>x.captain).filter(u=>u&&!u.alive&&!u.summon&&!u.recruit&&u.downAt>=0);
  const recent=down.filter(u=>st.endT>=u.downAt-1e-7&&st.endT-u.downAt<=3+1e-7);
  const h=standing.map(u=>Math.max(0,u.hp/u.maxHp));
  const avg=h.length?h.reduce((a,v)=>a+v,0)/h.length:null;
  const minimum=h.length?Math.min(...h):null;
  return {standing:h.length,avg,min:minimum,down:recent.map(u=>({name:u.named||null,own:u.g.kind==='own',before:+(st.endT-u.downAt).toFixed(2)})),
    unfair:recent.length>0&&avg!=null&&avg>=.7,all70:recent.length>0&&minimum!=null&&minimum>=.7};
}
if(!merge)for(const resolve of modes)for(let seed=from;seed<from+count;seed++){
  const data=[], frozen=new Map();
  const run=bot.run(seed,days,'all',{
    resolve, shadow:false,
    onStart(G){
      // Capture launch band in both modes; do not modify the frozen input or RNG.
      const old=G.freezeMission;
      if (typeof old==='function') G.freezeMission=function(m,...xs){
        const ret=old.call(this,m,...xs);
        if(m.est)frozen.set(m.contract.id,{R:m.est.R,band:m.est.band,start:m.startDay});
        return ret;
      };
    },
    onReport(r,G,ctx){
      if(!r.quest||!outcomes.has(r.outcome))return;
      const q=r.quest, f=frozen.get(q.id)||{}, b=resolve==='battle'?r.battle:null;
      // Final campaign reports may store the raid or last duel as report.battle.
      // Measure that representative record; do not count extra duels as missions.
      const boss=Boolean(q.boss), specialBoss=q.final?'final':q.boss?'regional':q.scourge?'scourge':null;
      data.push({id:q.id,d:r.day||G.state.day,start:f.start||null,title:q.title,type:q.type,boss,specialBoss,
        stage:r.final?.raid?'raid':(r.final?.duels?.length?'last-duel':null),tier:r.outcome,
        gold:r.gold,offered:q.reward,band:b?.band??f.band??null,R:b?.R??f.R??null,
        t:b?.t??null,end:b?.end??null,hash:b?.hash??null,replay:b&&!isWon(r)?collapse(ctx.Battle,b):null});
    }
  });
  series.push({seed,mode:resolve,limit:days,seen:data.length,completed:run.completed,failed:run.failed,
    day:run.day,over:run.over,rank:run.rank,sDay:run.rankAt?.S??null,ending:run.w2?.ending??null,
    endings:run.w2?.endings??[],engineByBand:run.battle?.byBand??null,reports:data});
}
if(merge){
 const seen=new Set();
 for(const f of fs.readdirSync(merge).filter(x=>x.endsWith('.json')).sort()){
  const o=JSON.parse(fs.readFileSync(path.join(merge,f),'utf8'));
  if(o.schema!==1||!Array.isArray(o.series))throw Error('unsupported result file: '+f);
  for(const r of o.series){
   if(!modes.includes(r.mode)||r.seed<from||r.seed>=from+count)continue;
   const key=r.mode+':'+r.seed;
   if(r.limit!==days||seen.has(key))throw Error('wrong deadline or duplicate seed: '+key);
   seen.add(key);series.push(r);
  }
 }
 if(series.length!==modes.length*count)throw Error('missing results: '+series.length+'/'+(modes.length*count));
 series.sort((x,y)=>modes.indexOf(x.mode)-modes.indexOf(y.mode)||x.seed-y.seed);
}
const bands=['무모','열세','백중','우세','압도'];
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const median=xs=>{const a=xs.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2);return !a.length?null:a.length%2?a[i]:(a[i-1]+a[i])/2;};
const tally=xs=>xs.reduce((o,k)=>(o[k]=(o[k]||0)+1,o),{});
const within=(r,lim)=>r.d<=lim; // the stock bot starts on D1 and can step onto D(limit+1)
function metrics(rs){
 const losses=rs.filter(r=>!isWon({outcome:r.tier})), wins=rs.length-losses.length;
 const values=(xs,k)=>xs.map(x=>x[k]).filter(Number.isFinite);
 return {n:rs.length,wins,losses:losses.length,great:rs.filter(r=>r.tier==='great').length,disaster:rs.filter(r=>r.tier==='disaster').length,
   lossWipe:losses.filter(r=>r.end==='wipe').length,medianT:median(values(rs,'t')),medianLossT:median(values(losses,'t')),
   lossEnd:tally(losses.map(r=>r.end||'not-recorded')),meanGold:mean(values(rs,'gold')),meanLossGold:mean(values(losses,'gold')),
   meaningfullyReplayed:losses.filter(r=>r.replay&&!r.replay.error).length,
   replayErrors:losses.map(r=>r.replay?.error).filter(Boolean),
   recentLeaderDown:losses.filter(r=>r.replay?.down?.length).length,
   unfair:losses.filter(r=>r.replay?.unfair).length,unfairAll70:losses.filter(r=>r.replay?.all70).length};
}
function summaries(rows){
 return Object.fromEntries(['battle','roll'].map(m=>{
  const games=rows.filter(r=>r.mode===m), reports=games.flatMap(g=>g.reports.filter(r=>within(r,g.limit)));
  const byBand=Object.fromEntries([...bands,'unknown'].map((b,i)=>[b,metrics(reports.filter(r=>i===5?r.band==null:r.band===i))]));
  const boss=Object.fromEntries(['regional','scourge','final'].map(b=>[b,metrics(reports.filter(r=>r.specialBoss===b))]));
  const byEnd=tally(games.map(g=>g.over&&g.day<=g.limit?g.over:'open'));
  return [m,{n:games.length,all:metrics(reports),byBand,boss,byEnd,highLoss:reports.filter(r=>r.band>=3&&['fail','disaster'].includes(r.tier)).length,
    sDays:games.map(g=>g.sDay).filter((n,i)=>Number.isFinite(n)&&n<=games[i].limit),
    endingDays:Object.fromEntries(Object.keys(byEnd).filter(k=>k!=='open').map(k=>[k,games.filter(g=>g.over===k&&g.day<=g.limit).map(g=>g.day)])),
    seasonReportDelta:games.map(g=>g.seen-g.completed-g.failed),
  }];
 }));
}
const result=JSON.stringify({schema:1,bands,summary:summaries(series),series});
if(out){const tmp=out+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,result+'\n');fs.renameSync(tmp,out);}
else console.log(result);
