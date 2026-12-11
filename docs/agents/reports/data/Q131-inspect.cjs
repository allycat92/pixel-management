'use strict';
const fs=require('node:fs'),path=require('node:path');
const [corpusDir,battleDir,moreDir,nameDir]=process.argv.slice(2);
const load=(d,n)=>JSON.parse(fs.readFileSync(path.join(d,n+'.json'),'utf8'));
const D=load(corpusDir,'screens'),L=load(corpusDir,'log'),init=load(corpusDir,'init'),network=load(corpusDir,'errors');
const B=[...(battleDir?load(battleDir,'battle').cases:[]),...(moreDir?load(moreDir,'battle').cases:[])];
const names=nameDir?load(nameDir,'names'):[];
const rx=/\$\{[^{}\n]+\}|(?<!\$)\{[^{}\n]{1,65}\}|\b(?:undefined|NaN|null)\b|\[object Object\]|\\[nr](?=[^\w]|$)/u;
const flags=[],unexpected=[],coverage={};
const classify=(id,area,t)=>{if(t&&rx.test(t))flags.push({id,area,text:t});};
for(const x of D){
 const k=x.id.split(':').slice(0,2).join(':');coverage[k]=(coverage[k]||0)+1;
 if(x.error)unexpected.push([x.id,x.error]);
 const t=x.texts||[];
 for(const [i,y] of t.entries()){
  if(typeof y==='string')classify(x.id,'body',y);
  else for(const [area,v] of Object.entries(y))classify(x.id,area,v);
  if(typeof y==='object'&&x.expectedSpeakers?.[i]!==undefined&&x.expectedSpeakers[i].trim()!==y.name.trim())flags.push([x.id,'speaker mismatch',x.expectedSpeakers[i],y.name]);
  if(typeof y==='object'&&y.body===''&&x.expectedSpeakers?.[i])flags.push([x.id,'empty spoken body',y.name]);
  if(i&&typeof y==='object'&&y.body&&y.body===t[i-1]?.body&&y.name===t[i-1]?.name)flags.push([x.id,'same adjacent line',y.name,y.body]);
 }
 classify(x.id,'choice-prompt',x.prompt);
 for(const q of x.choice||[])classify(x.id,'choice-option',q);
}
for(const x of L)classify(x.id,'log',x.dom);
for(const x of B){
 if(x.error)unexpected.push([x.label,x.error]);
 for(const j of x.phases)classify(x.label,'battle phase',j.say);
 for(const l of (x.text||'').split('\n'))classify(x.label,'report',l);
}
const choices=D.filter(x=>x.prompt).length;
const en={M:['이','을','은','과','으로'],L:['이','을','은','과','로'],A:['가','를','는','와','로'],강철단:['이','을','은','과','으로'],푸른새:['가','를','는','와','로'],팀7:['이','을','은','과','로'],팀2:['가','를','는','와','로']};
const josa=names.flatMap(x=>x.ri.map(([pair,rt,a],i)=>en[x.n][i]===a?null:{name:x.n,pair,shown:rt,want:x.n+en[x.n][i]}).filter(Boolean));
console.log(JSON.stringify({counts:{screen:D.length,dialogueLines:D.reduce((a,x)=>a+x.texts.filter(t=>typeof t==='object').length,0),choices,options:D.reduce((a,x)=>a+(x.choice?.length||0),0),log:L.length,battles:B.filter(x=>x.kind==='final').length,phases:B.reduce((a,x)=>a+x.phases.length,0),regularReports:B.filter(x=>x.kind==='report').length,names:names.length},coverage,flags,unexpected,josa,fixtureErrors:init.errors,network},null,2));
