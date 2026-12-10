'use strict';
const fs=require('node:fs');
const all=process.argv.slice(2).filter(p=>p.endsWith('.json')).map(p=>JSON.parse(fs.readFileSync(p)));
if(!all.length)throw Error('No completed samples');
const roster=all[0].roster;
const median=xs=>{if(!xs.length)return null;xs=xs.slice().sort((a,b)=>a-b);const i=Math.floor(xs.length/2);return xs.length%2?xs[i]:(xs[i-1]+xs[i])/2;};
const dist=xs=>xs.length?[xs.length,Math.min(...xs),median(xs),Math.max(...xs)]:[0,null,null,null];
const summary={cohorts:{},roster,keys:{},maxBusy:0,violations:[],sameDay:[],faction:{},detailed:[]};
const seen=new Set;
for(const a of all){
 const id=a.cohort+'-'+a.seed;if(seen.has(id))throw Error('duplicate '+id);seen.add(id);
 const o=summary.cohorts[a.cohort]??={n:0,days:[],over:{},starts:0,rumors:0,visits:0,joins:0,whispers:0,heads:0};
 o.n++;o.days.push(a.day);o.over[a.over||'D500']=(o.over[a.over||'D500']||0)+1;
 if(JSON.stringify(roster)!==JSON.stringify(a.roster))throw Error('roster changed '+id);
 const perDay={};
 for(const x of a.passes){
  const [d,t,k]=x; (perDay[d]??=[]).push([t,k]);
  if(t==='rumor')o.rumors++;else if(t==='visit')o.visits++;else if(t==='join')o.joins++;else if(t==='whisper-start')o.whispers++;
 }
 for(const [d,p] of Object.entries(perDay)){
  const starts=p.filter(x=>['visit','rumor','whisper-start'].includes(x[0]));
  if(new Set(starts.map(x=>x[1])).size>1)summary.sameDay.push({id,d,p});
 }
 for(const v of a.violations)summary.violations.push([id,...v]);
 for(const k of Object.keys(roster)){
  const h=a.history[k];if(!h?.length)throw Error('missing captain '+k);
  const end=h.at(-1), tasks=a.passes.filter(x=>x[2]===k), e=t=>tasks.find(x=>x[1]===t)?.[0]??null;
  const ownStart=roster[k].start&&h.some(x=>x.status==='joined');if(ownStart)o.starts++;
  const rumor=e('rumor')??h.find(x=>x.rumor!=null)?.rumor??null, visit=e('visit'), join=e('join')??(ownStart?1:null), whStart=e('whisper-start'), ready=h.find(x=>x.ready!=null)?.ready??null, open=h.find(x=>x.opened!=null)?.opened??null, met=h.find(x=>x.met!=null)?.met??null;
  const began=rumor!=null||visit!=null||whStart!=null;
  const st=x=>x.stage+(["trial","chapter-board","chapter-unposted","mission"].includes(x.stage)?":"+x.ch:"");
  const entered=h.findLastIndex((x,i)=>st(x)===st(end)&&(i===0||st(h[i-1])!==st(x)));
  const stageSince=h[entered]?.day??end.day;
  const byDays=h.reduce((L,x,i)=>{const dd=(h[i+1]?.day??a.day+1)-x.day;L[x.stage]=(L[x.stage]||0)+dd;return L;},{});
  const g=summary.keys[k]??={basic:[],scout:[]};
  g[a.cohort].push({seed:a.seed,endDay:a.day,ending:a.over,open,ready,rumor,met,visit,join,whStart,began,stage:end.stage,why:end.why,posted:end.posted,inFlight:end.inFlight,tAt:end.tAt,ch:end.ch,since:stageSince,days:a.day-stageSince,byDays,gaps:Object.values(a.gaps).filter(x=>x.key===k),everFoe:h.some(x=>x.status==='foe')});
 }
 for(const v of a.dialogs){
  if(/^소문 —/.test(v.title))o.heads++;
 }
}
for(const modes of Object.values(summary.keys))for(const [m,rs] of Object.entries(modes)){
 const ds=k=>dist(rs.map(r=>r[k]).filter(x=>x!==null));
 const failures=rs.filter(r=>r.began&&r.join===null);
 const stageDist=Object.fromEntries([...new Set(failures.map(x=>x.stage))].map(k=>[k,dist(failures.filter(x=>x.stage===k).map(x=>x.days))]));
 modes[m]={n:rs.length,dates:Object.fromEntries(['open','ready','rumor','met','visit','join','whStart'].map(k=>[k,ds(k)])),neverRumor:rs.filter(r=>r.rumor===null).length,foe:rs.filter(r=>r.everFoe).length,stageDist,failures:failures.map(r=>[r.seed,r.stage,r.days,r.since,r.endDay,r.why,r.ch]),rows:rs};
}
console.log(JSON.stringify(summary,null,2));
