#!/usr/bin/env node
'use strict';
/* Read-only source inventory. Usage:
   node --expose-internals D54-term-consistency.cjs /path/to/checkout --tsv
   node --expose-internals D54-term-consistency.cjs /path/to/checkout --terms
   node --expose-internals D54-term-consistency.cjs /path/to/checkout --summary
   Optional ACORN_MODULE points to an externally installed Acorn (v8+, node_modules/acorn).
*/
const fs=require('node:fs'),path=require('node:path');
let ac;
try {ac=require(process.env.ACORN_MODULE||'acorn');} catch {
 try{ac=require('internal/deps/acorn/acorn/dist/acorn');}
 catch(e){throw Error('Acorn required: use Node --expose-internals or set ACORN_MODULE to Acorn v8+');}
}
const ROOT=path.resolve(process.argv[2]||process.cwd()), mode=process.argv[3]||'--summary';
const F={
 mood:['전투 사기','사기 게이지','사기 막대','개인 사기','의욕','사기'],
 formation:['용병 계약단','외부 용병단','길드 소속','직속 용병단','용병단','부대','무리','직속','용병대'],
 support:['명소 원군','지원 부대','지원군','원군','마을 병사','수습 용병','수습','신병','편승','아군 영웅'],
 geography:['지역 보스','영지','지방','지역'],
 locator:['길드 지부','지부','본거지','스카우트 거점','스카우팅 거점','거점'],
 payday:['정산일','정산 날','정산','주급날','주급일','주급'],
 defer:['유예 주간','유예','미룬 주급','밀린 주급','주급 빚','체불','미지급','못 받은 주급','못 준 주급','주급을 미뤘','주급을 미루','주급을 미룬'],
 combat:['사천왕 결전','최종 결전','결전','공략전','방어전','토벌전','각개 전투','토벌'],
 retreat:['질서 있게 후퇴','질서 있는 후퇴','후퇴','퇴각','물러남','물러났','물러나','물러날','철수'],
 rout:['패주','달아남','달아났','달아나','무너짐','무너졌','무너져','전멸'],
 command:['용병대장','대리 부관','지휘 승계','후계자','부관','우두머리','부대장','대장','지휘자','승계자'],
 job:['영입 의뢰','일반 의뢰','보통 의뢰','의뢰','임무','출격','파견','귀환'],
 status:['길드 등급','계약 등급','등급','명성','평판','평판도','신뢰','맹우','장악도','지배력','세력 장악도'],
 recovery:['회복 기간','부상량','부상 일수','부상','복귀 예정','복귀'],
 outcome:['대실패','대참패','대참사','실패','완수','대성공','성공'],
};
const groups=Object.fromEntries(Object.entries(F).flatMap(([k,vs])=>vs.map(v=>[v,k])));
const terms=Object.keys(groups).sort((a,b)=>b.length-a.length||a.localeCompare(b,'ko'));
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const rx=new RegExp('(?<![가-힣])(?:'+terms.map(esc).join('|')+')','gu'), hang=/[가-힣]/u;
const names=['js/content.js','js/data.js','js/classes.js','js/worlds/v2.js'];
function files(dir){
 return fs.readdirSync(dir).sort().flatMap(n=>{const p=path.join(dir,n),t=fs.statSync(p);return t.isDirectory()?files(p):n.endsWith('.js')?[p]:[]});
}
function key(x){return x?.type==='Identifier'?x.name:String(x?.value??'');}
function category(file,ctx,line){
 // Story data are inventoried separately, never bulk-rewrite them. Remaining content tables
 // are also separated because one file contains both game names and mechanics descriptions.
 if(ctx.some(k=>/^(say|dialogue|dialog|trialLine|trialAfter|trialRelax|trialFail|lines|voice|intro|outro|lore|epilogue|endingLine|endingTitle|line|bark|name|short|unitName)$/i.test(k))&&
    (names.includes(file)||file==='js/captains.js'||file==='js/faction.js'||file==='js/contract.js'||file==='js/evil_path.js'))return 'protected-candidate';
 if(names.includes(file))return 'content-table';
 if(/^(\s*throw |\s*console\.|.*new Error\()/.test(line))return 'diagnostic-candidate';
 return 'operating-copy';
}
const strings=[],hits=[],countFile={};
for(const f of files(path.join(ROOT,'js'))){
 const file=path.relative(ROOT,f).split(path.sep).join('/'), source=fs.readFileSync(f,'utf8'), sourceLines=source.split('\n');
 let ast;
 try{ast=ac.parse(source,{sourceType:'script',ecmaVersion:'latest',locations:true,allowHashBang:true});}catch(e){throw Error(file+' '+e.message);}
 const add=(node,text,ctx,template)=>{
  if(typeof text!=='string'||!hang.test(text))return;
  const pl=node.loc.start.line,field=ctx.slice(-6).join('.');
  const cat=category(file,ctx,sourceLines[pl-1]||'');
  const row={file,line:pl,col:node.loc.start.column+1,cat,field,text,template};strings.push(row);countFile[file]=(countFile[file]||0)+1;
  const raw=source.slice(node.start,node.end),indices=new Map();
  for(const m of text.matchAll(rx)){
   const tail=text.slice(m.index+m[0].length);
   if((m[0]==='대장'&&/^간/.test(tail))||(m[0]==='의뢰'&&/^(주|판)/.test(tail))||(m[0]==='등급'&&/^표/.test(tail)))continue;
   const q=raw.indexOf(m[0],indices.get(m[0])||0);
   if(q>=0)indices.set(m[0],q+m[0].length);
   const l=pl+(q<0?0:raw.slice(0,q).split('\n').length-1);
   hits.push({...row,line:l,term:m[0],group:groups[m[0]]});
  }
 };
 function walk(x,ctx){
   if(!x?.type)return;
   if(x.type==='Property'||x.type==='PropertyDefinition'){
     if(x.computed)walk(x.key,ctx);
     walk(x.value,ctx.concat(key(x.key)));
     return;
   }
   if(x.type==='VariableDeclarator'){walk(x.init,ctx.concat(key(x.id)));return;}
   if(x.type==='Literal'){if(!x.regex)add(x,x.value,ctx,false);return;}
   if(x.type==='TemplateLiteral'){
     x.quasis.forEach(q=>add(q,q.value.cooked,ctx,true));x.expressions.forEach(q=>walk(q,ctx));return;
   }
   if(x.type==='FunctionDeclaration'){walk(x.body,ctx.concat(key(x.id)));return;}
   for(const k of Object.keys(x)){
    if(['loc','start','end','range','type','raw'].includes(k))continue;
    if(Array.isArray(x[k]))x[k].forEach(q=>walk(q,ctx));
    else walk(x[k],ctx);
   }
 }
 walk(ast,[]);
}
const sites=rs=>new Set(rs.map(x=>x.file+':'+x.line)).size;
if(mode==='--tsv'){
 console.log('group\tterm\tclass\tfile\tline\tcol\tfield\tcopy');
 for(const z of hits)console.log([z.group,z.term,z.cat,z.file,z.line,z.col,z.field,z.text.replace(/\s+/g,' ').trim()].join('\t'));
}else if(mode==='--strings'){console.log(JSON.stringify(strings));}
else if(mode==='--terms'){
 const set=process.argv[4]||'';
 for(const z of hits.filter(q=>!set||set.split(',').includes(q.term)||set.split(',').includes(q.group)))console.log(z.file+':'+z.line,z.cat,z.term,'|',z.text.replace(/\s+/g,' ').trim());
}else{
 const cnt={};
 for(const [g,vs] of Object.entries(F)){
  cnt[g]={total:sites(hits.filter(h=>h.group===g)),operating:sites(hits.filter(h=>h.group===g&&h.cat==='operating-copy')),terms:{}};
  for(const t of vs){
   const r=hits.filter(h=>h.term===t);
   cnt[g].terms[t]={raw:sites(r),ops:sites(r.filter(h=>h.cat==='operating-copy')),occ:r.length,sources:Object.fromEntries([...new Set(r.filter(h=>h.cat==='operating-copy').map(h=>h.file))].map(f=>[f,sites(r.filter(h=>h.file===f&&h.cat==='operating-copy'))]))};
  }
 }
 const types={};for(const z of strings)types[z.cat]=(types[z.cat]||0)+1;
 console.log(JSON.stringify({files:files(path.join(ROOT,'js')).length,withKorean:Object.keys(countFile).length,strings:strings.length,hits:hits.length,types,countFile,cnt},null,2));
}
