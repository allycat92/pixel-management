'use strict';
// Usage in docs/reviews/expansion-balance.md. Keep raw logs outside tracked directories.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const dir=process.argv[2]||'.git/tmp',out=process.argv[3]||'docs/reviews';
const readLog=name=>fs.readFileSync(path.join(dir,name+'.jsonl'),'utf8').trim().split(/\r?\n/).map(l=>JSON.parse(l));
const runs=readLog('new-management').sort((a,b)=>a.i-b.i||a.policy.localeCompare(b.policy));
const raw=name=>readLog(name).sort((a,b)=>a.i-b.i).flatMap(x=>x.rows.map(r=>({...r,i:x.i})));
const raids=raw('raid-exp'),sieges=raw('siege-exp');
const group=(a,f)=>Object.entries(Object.groupBy(a,f)),sum=a=>a.reduce((s,x)=>s+x,0),avg=a=>+(sum(a)/a.length).toFixed(1),med=a=>{a.sort((x,y)=>x-y);return avg(a.slice(Math.floor((a.length-1)/2),Math.floor(a.length/2)+1))};
const rows=runs.flatMap(r=>[60,100].map(y=>{
 const ss=r.snapshots.slice(0,y),a=ss.at(-1),sw=sum(ss.slice(1).map((b,i)=>b.leaders.filter((id,k)=>id&&ss[i].leaders[k]&&id!==ss[i].leaders[k]).length));
 return {i:r.i,policy:r.policy,starter:r.starter,horizon:y,...a,leaders:a.leaders.join('/'),changes:sw,level:r.checkpoints.find(c=>c.year===y)?.level.toFixed(1),inactive:a.year-a.readyYears}
}));
const field=group(runs.flatMap(r=>r.fights),f=>f[1]).map(([kind,a])=>({kind,n:a.length,wins:sum(a.map(f=>f[4])),avg:avg(a.map(f=>f[3])),median:med(a.map(f=>f[3])),max:Math.max(...a.map(f=>f[3]))}));

const retry=readLog('retry-exp').sort((a,b)=>a.policy.localeCompare(b.policy)),small=[...raw('field-exp'),...raw('field-low')];
const rate=(a,b)=>+(100*a/b).toFixed(2);
const csv=(file,data)=>{
 const keys=Object.keys(data[0]);
 const encode=x=>JSON.stringify(String(x??'')).replaceAll('\\"','""');
 fs.writeFileSync(path.join(out,'expanded-'+file+'.csv'),[keys.join(','),...data.map(r=>keys.map(k=>encode(r[k])).join(','))].join('\n')+'\n');
};
function paired(a,b){
 const ref=new Map(b.map(r=>[r.i,r]));
 assert.equal(ref.size,a.length);
 assert.equal(new Set(a.map(r=>r.i)).size,a.length);
 let gain=0,loss=0;
 for(const r of a){
  const other=ref.get(r.i);
  assert.ok(other && (other.province||other.terrain)===(r.province||r.terrain));
  if(r.won>other.won)gain++;
  if(r.won<other.won)loss++;
 }
 // Exact two-sided binomial test on discordant pairs (McNemar).
 const n=gain+loss;
 let term=2**(-n),p=term;
 for(let i=0;i<Math.min(gain,loss);i++){term*=(n-i)/(i+1);p+=term;}
 return {gain,loss,deltaPP:rate(gain-loss,a.length),p:Math.min(1,+(2*p).toPrecision(6))};
}
function tactics(data,key,count,modes){
 const stats=[];
 for(const [target,list] of group(data,key)){
  const sets=Object.fromEntries(group(list,r=>r.label));
  assert.equal(Object.keys(sets).length,modes);
  for(const [label,a] of Object.entries(sets)){
   assert.equal(a.length,count);
   a.sort((a,b)=>a.i-b.i);
   assert.ok(a.every((r,i)=>r.i===i+1 && [0,1].includes(r.won) && r.seconds>0));
   const ref=['noRune','parts'].includes(label)?'phase':'auto',wins=sum(a.map(r=>r.won));
   stats.push({target,tier:a[0].tier||a[0].stage||30,level:[...new Set(a.map(r=>r.lv||r.level))].sort((a,b)=>a-b).join("/"),label,n:a.length,wins,winPct:rate(wins,a.length),
    seconds:avg(a.map(r=>r.seconds)),reference:ref,...paired(a,sets[ref]),
    brokenWins:a.filter(r=>r.broken&&r.won).length,breaches:a.filter(r=>r.breach).length,
    reserves:a.filter(r=>r.reserve).length,rivals:a.filter(r=>r.rival).length,
    order:a[0].cmd?.split('>').map(s=>s.split('/').slice(0,a[0].tier==='30'?2:3).join('/')).join('>'),results:a.map(r=>r.won?'W':'L').join('')});
  }
 }
 return stats;
}
assert.equal(runs.length,36);
assert.equal(retry.length,2);
for(const policy of ['home','branches']){
 const a=runs.filter(x=>x.policy===policy);
 assert.equal(new Set(a.map(r=>r.i)).size,18);
 for(const r of a){
  assert.equal(r.starter,runs.find(x=>x.i===r.i).starter);
  assert.ok(r.snapshots.at(-1).over||r.snapshots.at(-1).turns===400);
 }
}
const boss=tactics(raids,r=>r.enemy,36,10);
assert.equal(boss.length,240);
const war=[...tactics(sieges,r=>r.stage===4?'fort':'capital',40,10),...tactics(small,r=>r.type+r.level,40,6)];
assert.equal(war.length,44);
csv('raids',boss);
csv('wars',war);
if(sieges.every(r=>Object.hasOwn(r,'generalDownAt'))){
 csv('pursuit',sieges.map(r=>{
  assert.ok(r.aimTeams<=r.pursuitTeams);
  if(r.pursuitTeams)assert.ok(r.generalDownAt!=null);
  if(r.aimTeams)assert.ok(r.firstAim>=r.generalDownAt && r.firstAim<=r.seconds+.01);
  return {seed:r.i,stage:r.stage,province:r.province,order:r.label,won:r.won,seconds:r.seconds,
   generalDownAt:r.generalDownAt,reserveAt:r.relief?.at,reserveReason:r.relief?.reason,
   pursuitTeams:r.pursuitTeams,aimTeams:r.aimTeams,firstAim:r.firstAim};
 }));
}
// Historical logs only say that a reserve entered, not why. Never infer the cause from a later event.
const reserveTrials=sieges.filter(r=>r.label==='gate'||r.label==='general');
if(reserveTrials.some(r=>r.relief)){
 assert.ok(reserveTrials.every(r=>r.relief?.mode===r.label));
 csv('reserves',reserveTrials.map(({i,stage,province,label,won,seconds,signalAt,relief})=>{
  if(relief.reason===label)assert.ok(signalAt<=relief.at);
  return {seed:i,stage,province,label,won,seconds,signalAt,arrival:relief.at,front:relief.front,
   reason:relief.reason||'waiting',triggered:+(relief.reason===label)};
 }));
}
// Older audit logs always reported zero hires, even when the trainer recruited.
csv('economy',rows.map(({hires,...r})=>({...r,hires:r.scoutHires==null?null:hires})));
csv('actual-fights',field);
const details=runs.flatMap(r=>{const a=r.events.filter(e=>['calamity','ancient'].includes(e.kind));
assert.equal(a.length,r.advances.length);
return a.map((e,i)=>{const x=r.advances[i];
assert.equal(x.tier,e.kind);
assert.equal(x.year,e.year);
return {seed:r.i,policy:r.policy,...x,win:+e.win}})});

csv('actual-raids',details);
csv('events',runs.flatMap(r=>group(r.events,e=>e.kind).map(([kind,a])=>({
 seed:r.i,policy:r.policy,kind,first:a[0].year,firstWin:a.find(e=>e.win)?.year,count:a.length,wins:a.filter(e=>e.win).length
}))));
csv('management',[...runs,...retry].map((r,i)=>{
 const {localYears,projects,...m}=r.metrics,last=r.snapshots.at(-1);
 return {i:r.i,policy:r.policy,mode:i>=36?'retry':'standard',year:last.year,over:last.over,net:last.net,jobs:last.jobs,...m,...projects,
  ...Object.fromEntries(['capital','mountain','coast','forest','frontier'].map(k=>[k,localYears[k]||0]))};
}));
if(fs.existsSync(path.join(dir,'control.jsonl'))){
 const controls=readLog('control');
 assert.equal(controls.length,36);
 assert.equal(runs.length,36);
 assert.equal(new Set(runs.map(r=>r.i+'-'+r.policy)).size,36);
 csv('investment',runs.map(r=>{
  const c=controls.find(c=>c.i===r.i&&c.policy===r.policy);
  assert.equal(c.starter,r.starter);
  assert.equal(c.metrics.labGold+c.metrics.campusGold,0);
  const a=r.snapshots.at(-1),b=c.snapshots.at(-1);
  for(const x of [a,b])assert.ok(x.over||x.year===100);
  return {seed:r.i,policy:r.policy,starter:r.starter,lab:r.metrics.labGold,campus:r.metrics.campusGold,
    year:a.year,controlYear:b.year,over:a.over,controlOver:b.over,net60:r.snapshots[59]?.net,control60:c.snapshots[59]?.net,
    net:a.net,control:b.net,delta:a.over||b.over?null:a.net-b.net,jobs:a.jobs,controlJobs:b.jobs,
    fallen:a.fallen,controlFallen:b.fallen};
 }));
}
console.log('validated',raids.length,sieges.length,small.length,runs.length,retry.length);
