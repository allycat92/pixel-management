#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),p=require('node:path');
const [fixtures='fixtures',results='results']=process.argv.slice(2);
const read=(d,q)=>fs.readdirSync(d).filter(q).map(f=>[f,JSON.parse(fs.readFileSync(p.join(d,f),'utf8'))]);
const metas=read(fixtures,x=>x.endsWith('-meta.json')).map(x=>x[1]);
const fileCount=fs.readdirSync(fixtures).filter(x=>x.endsWith('.json')&&!x.endsWith('-meta.json')).length;
const rows=read(results,x=>x.endsWith('.json')).map(x=>x[1]);
const valid=rows.filter(x=>!x.rejected&&x.loaded?.day===x.old.day);
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0);
const group=(xs,fn)=>xs.reduce((tot,x)=>{const k=fn(x);tot[k]=(tot[k]||0)+1;return tot;},{});
const missing=(o,l)=>o.filter(x=>!l.includes(x));
const ids=(s,k)=>(s?.[k]||[]).map(x=>x[0]);
const bugs=[];
const tracked=x=>({
 file:x.file,hash:x.hash,day:x.old.day,js:x.js,HTTP:x.http?.slice(0,4),tabs:x.tab.filter(z=>z[5].length),
 failure:x.failure||null,reject:x.rejected||null,expected:!!x.rejectExpected,backup:x.backupExact,
 anomalies:x.anomalies,odd:x.oddInitial||[],beforeMerc:x.old.m.length,afterMerc:x.loaded?.m?.length,
 lostMerc:missing(ids(x.old,'m'),ids(x.loaded,'m')),lostCompany:missing(ids(x.old,'co'),ids(x.loaded,'co')),lostMission:missing(ids(x.old,'mi'),ids(x.loaded,'mi')),
 negativeOpen:x.loaded?.gold<0,negativeAfter:x.days.filter(z=>z[2]<0).length,
 missionModeDiff:(x.loaded?.mi||[]).filter(m=>{const o=x.old.mi.find(k=>m[0]===k[0]);return o&&(o[4]!==m[4]||o[5]!==m[5]||o[6]!==m[6]);}).map(x=>x.slice(0,7)),
 reload:x.reload.filter(y=>y.diff.some(z=>!['pending','slot'].includes(z))||y.rejected||y.saveErr),
 initialInvariant:x.initialInvariant||null
});
const hist=metas.map(m=>{
 const r=rows.filter(x=>x.file.startsWith(m.label+'-'+m.mode+'-'));return {label:m.label,mode:m.mode,tried:m.tried.map(x=>x.slice(0,3)),fixtures:Object.fromEntries(Object.entries(m.found).map(([k,x])=>[k,[x.seed,x.day,!!x.captainInFlight]])),missing:m.missing,seen:r.length,full:r.filter(x=>x.days.length===30&&!x.failure&&!x.anomalies.length).length,ended:r.filter(x=>x.terminal).map(x=>[x.file,x.terminal]),fail:r.filter(x=>x.failure||x.js.length||x.anomalies.length||x.rejected&&!x.rejectExpected).length};
});
for(const x of rows){
 const r=tracked(x);
 if(x.rejectExpected)continue;
 const clean=!(r.failure||r.reject||r.js.length||r.HTTP.length||r.tabs.length||r.anomalies.length||r.odd.length||r.lostMerc.length||r.lostCompany.length||r.lostMission.length||r.reload.length||r.initialInvariant?.missingMood?.length||r.initialInvariant?.awayWithoutMission?.length||r.missionModeDiff.length||r.negativeOpen||r.negativeAfter);
 if(!clean)bugs.push(r);
}
const resol=valid.flatMap(x=>x.modals).filter(x=>x[2]!=null);
console.log(JSON.stringify({fixtureCount:fileCount,seen:rows.length,originModes:metas.length,valid:valid.length,
 good30:valid.filter(x=>x.days.length===30&&!x.failure&&!x.anomalies.some(y=>y[0]==='next-day')).length,
 ended:valid.filter(x=>x.terminal).length,expectedRejected:rows.filter(x=>x.rejectExpected).length,
 days:sum(valid,x=>x.days.filter(z=>z[1]===z[0]+1).length),tabs:sum(valid,x=>x.tab.filter(z=>z[2]&&z[3]).length),
 reloads:sum(valid,x=>x.reload.length),sameBytes:sum(valid,x=>x.reload.filter(z=>z.byte).length),
 newDispatch:sum(valid,x=>x.dispatch||0),modalTypes:group(resol,x=>x[2]),odd:group(valid.flatMap(x=>x.oddInitial||[]),x=>x[1]),
 summaries:hist,bugs},null,2));
