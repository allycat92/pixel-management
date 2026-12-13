#!/usr/bin/env node
'use strict';
// Recreate baseline tables from the per-seed JSON. node tools/sim/measure/d36_summarize.cjs [out]
const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(process.argv[2]||'/tmp/d36');
const rs=fs.readdirSync(dir).filter(f=>/^(stock|pace|scout)-\d+\.json$/.test(f)).map(f=>JSON.parse(fs.readFileSync(path.join(dir,f))));
if(!rs.length)throw Error('no completed seeds');
const arms=['stock','pace','scout'],labels={stock:'기본',pace:'새 규칙',scout:'스카우팅'},names=['무모','열세','백중','우세','압도'],ends=['retreat','rout','time','wipe'];
const star=n=>n<=3?'1–3':n<=6?'4–6':n<=9?'7–9':'10+';
const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
const avg=(a,b)=>b?(a/b).toFixed(1):'—';
const count=(a,v)=>a.filter(v).length;
const sum=(a,f)=>a.reduce((z,r)=>z+f(r),0);
const board=rs.flatMap(s=>s.results.map(x=>({...x,seed:s.seed,arm:s.arm})));
const live=rs.flatMap(s=>s.live.map(x=>({...x,seed:s.seed,arm:s.arm})));
const stats=x=>{
 const n=x.length,m=sum(x,r=>r.members),d=sum(x,r=>r.death),i=sum(x,r=>r.inj);
 return [n,pct(count(x,r=>r.win),n),pct(count(x,r=>r.outcome==='great'),n),avg(sum(x,r=>r.t||0),n),...ends.map(k=>pct(count(x,r=>r.end===k),n)),m,i+' ('+pct(i,m)+')',d+' ('+pct(d,m)+')'];
};
const line=x=>console.log('| '+x.join(' | ')+' |');
const head=(a=[])=>{
 const k=[...a,'N','승','대성공','초 평균','후퇴','패주','시간','전멸','직속 인·전','부상','전사'];
 line(k);line(k.map(()=> '---'));
};
console.log('### 진행량');
console.log('');
line(['판','씨앗','실제 진행 일 합','최종 도달 일 범위','240일까지','조기 엔딩','게시판 단일/사천왕','실제 출격 단일/사천왕']);
line(Array(8).fill('---'));
for(const k of arms){
 const zs=rs.filter(x=>x.arm===k), ds=zs.map(x=>x.reached);
 const os=zs.map(x=>x.seed).sort((a,b)=>a-b);
 if(!zs.length)continue;
 const e=zs.filter(x=>x.finish).reduce((a,x)=>(a[x.finish]=(a[x.finish]||0)+1,a),{});
 const z0=board.filter(x=>x.arm===k),z1=live.filter(x=>x.arm===k);
 line([labels[k],os.length+'개 ('+os[0]+'–'+os.at(-1)+')',ds.reduce((a,b)=>a+b,0),Math.min(...ds)+'–'+Math.max(...ds),count(ds,x=>x===240),Object.entries(e).map(([k,v])=>k+' '+v).join(', ')||'없음',
  count(z0,x=>!x.multi)+' / '+count(z0,x=>x.multi),count(z1,x=>!x.multi)+' / '+count(z1,x=>x.multi)]);
}
const clashes=live.filter(r=>r.shadowHash!=null&&r.shadowHash!==r.hash);
const paired=live.filter(x=>x.shadowHash!=null);
const div=paired.filter(x=>x.shadowOutcome!==x.outcome);
const probes=rs.reduce((a,r)=>Object.entries(r.errors).reduce((a,[k,n])=>(a[k]=(a[k]||0)+n,a),a),{});
console.log('');
console.log('복제-실제 출격 동일 의뢰·날짜·편성 대조 '+paired.length+'건: 해시 차이 '+clashes.length+'건, 결과 등급 차이 '+div.length+'건. 분기에서 출격/정산 실패 '+(Object.keys(probes).length?Object.entries(probes).map(([k,n])=>k+' '+n).join(', '):'0건')+'.');
console.log('');
console.log('### 게시판 복제 전투: 판 × 내부 구간 (사천왕 제외)');
console.log('');head(['판','구간']);
for(const k of ['all',...arms])for(let i=0;i<5;i++){
 const x=board.filter(q=>(k==='all'||q.arm===k)&&q.band===i&&!q.multi);
 line([k==='all'?'합산':labels[k],names[i],...stats(x)]);
}
console.log('');
console.log('### 게시판 복제 전투: 별 × 내부 구간 (3판 합산, 사천왕 제외)');
console.log('');head(['별','구간']);
for(const st of ['1–3','4–6','7–9','10+'])for(let i=0;i<5;i++){
 const x=board.filter(q=>!q.multi&&star(q.star)===st&&q.band===i);
 line([st,names[i],...stats(x)]);
}
console.log('');
console.log('### 별 구간별 판 비교 (사천왕 제외)');
console.log('');head(['판','별']);
for(const arm of arms)for(const st of ['1–3','4–6','7–9','10+']){
 const x=board.filter(q=>!q.multi&&q.arm===arm&&star(q.star)===st);
 line([labels[arm],st,...stats(x)]);
}
console.log('');
console.log('### 주 승리 조건 × 내부 구간 (3판 합산, 사천왕 제외)');
console.log('');head(['승리 조건','구간']);
for(const [rule,label] of [['field','적 제압(field)'],['hold','버티기(hold)']])for(let i=0;i<5;i++){
 const x=board.filter(q=>!q.multi&&q.band===i&&q.rule===rule);
 line([label,names[i],...stats(x)]);
}
console.log('');
console.log('### 실제 보낸 전투 (선택 편향 분리, 사천왕 제외)');
console.log('');head(['판','구간']);
for(const k of ['all',...arms])for(let i=0;i<5;i++){
 const x=live.filter(q=>(k==='all'||q.arm===k)&&q.band===i&&!q.multi);
 line([k==='all'?'합산':labels[k],names[i],...stats(x)]);
}
console.log('');
console.log('### 사천왕은 각개전과 토벌전이 묶여 별도');
console.log('');
line(['출처','판','의뢰 수','최종 승/대성공','과정 합 초 평균','개별 전투 수','후퇴/패주/시간/전멸','직속 부상/전사']);
line(Array(8).fill('---'));
for(const origin of ['board','live'])for(const k of arms){
 const x=(origin==='board'?board:live).filter(q=>q.arm===k&&q.multi),stages=x.flatMap(q=>q.stages);
 line([origin==='board'?'게시판 복제':'실제 완료',labels[k],x.length,count(x,r=>r.outcome==='great'||r.outcome==='success')+' / '+count(x,r=>r.outcome==='great'),
   avg(sum(stages,t=>t.t||0),x.length),stages.length,ends.map(e=>count(stages,z=>z.end===e)).join(' / '),sum(x,r=>r.inj)+' / '+sum(x,r=>r.death)]);
}
console.log('');
console.log('### 크게 어긋나는 실제 사례 5개 (게시판 복제, 사천왕 제외)');
console.log('');
const xs=board.filter(x=>!x.multi);
const cmp=(a,b)=>a.seed-b.seed||a.day-b.day||a.id-b.id;
const winners=xs.filter(q=>q.win&&q.band<=1).sort((a,b)=>a.R-b.R||cmp(a,b));
const losers=xs.filter(q=>!q.win&&q.band>=3).sort((a,b)=>b.R-a.R||cmp(a,b));
let picks=[];
for(const [list,n] of [[winners,2],[losers,3]]){
 const seen=new Set();
 for(const x of list){
  if(seen.has(x.arm+':'+x.type))continue;
  picks.push(x);seen.add(x.arm+':'+x.type);
  if(seen.size===n)break;
 }
}
line(['판·시드·출격→귀환','의뢰 (★/ID/영지)','내부 구간/R','결과·끝·초','편성 ID; 전투 시드; 해시','직속 쓰러짐/부상/전사']);
line(Array(6).fill('---'));
for(const r of picks){
 line([labels[r.arm]+' '+r.seed+' · D'+r.day+'→'+r.returnDay,r.q+' (★'+r.star+' #'+r.id+' / '+r.p+')',names[r.band]+' / '+r.R,
   (r.win?'승':'패')+' '+r.outcome+' / '+r.end+' / '+r.t,r.units.map(x=>x.join(':')).join(', ')+'; '+r.simSeed+'; '+r.hash,r.down+'/'+r.inj+'/'+r.death]);
}
