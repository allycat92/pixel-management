const fs=require('node:fs'),assert=require('node:assert/strict'),dir='docs/reviews/refined/';
const data=fs.readdirSync(dir).filter(f=>/^world100_(none|supply)\d+\.jsonl$/.test(f)).flatMap(f=>fs.readFileSync(dir+f,'utf8').split(/\r?\n/).filter(Boolean).map(x=>JSON.parse(x))).sort((a,b)=>a.seed-b.seed||b.mode.localeCompare(a.mode));
const sum=(a,k)=>a.reduce((v,r)=>v+(r[k]||0),0);
const med=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length?(b[(b.length-1)>>1]+b[b.length>>1])/2:null};
const primary=data.filter(d=>d.mode==='supply'),none=data.filter(d=>d.mode==='none');
assert.equal(primary.length,16);assert.equal(none.length,16);
const output=[];
const fmt=x=>x==null?'—':typeof x==='number'?x.toLocaleString('en-US'):x;
const emit=(...texts)=>output.push(...texts,'');
const table=(head,rows)=>emit('|'+head.join('|')+'|','|'+head.map(()=> '---').join('|')+'|',...rows.map(row=>'|'+row.map(fmt).join('|')+'|'));
const names={demons:'마왕군',deep:'심연의 무리',beasts:'마물 군단',blight:'뒤틀린 숲',dead:'망자 군단'};
const alive=d=>d.rows.length===100&&!d.end;
const after=d=>d.rows.filter(x=>x.cal);
const front=d=>d.rows.filter(x=>x.required>0);
const ratio=(n,d)=>d?Math.round(n/d*1000)/10+'%':'—';
const tag=d=>d.end==='darkness'?'암흑시대':d.end||'완주';
for(let i=0;i<16;i++){
 const a=primary[i],b=none[i];assert.equal(a.seed,i+1);assert.equal(b.seed,a.seed);
 assert.deepEqual(a.calamities[0],b.calamities[0]);
 const cut=a.calamities[0]?.day||101;
 const prior=d=>d.rows.filter(x=>x.year<cut).map(({mode,...x})=>x);
 assert.deepEqual(prior(a),prior(b),'pre-crisis seed '+a.seed);
 for(const d of [a,b]){
   assert.equal(d.rows[0].opening,450);
   for(const [n,r] of d.rows.entries()){
     assert.equal(r.year,n+1);
     assert.equal(r.opening+r.reward-r.payroll+r.other,r.cash);
     if(n)assert.equal(d.rows[n-1].cash,r.opening);
   }
 }
}
emit('# 신규 콘텐츠 반영 100년 경영과 전선 유지','',
 '게임 기준 커밋 b94be5b5. 시드 1~16을 두 번씩 사용했다. 매번 새 게임 450금, 퇴역 장교 출신 단장, 바렌으로 시작했다. 추가 자금이나 장비 지급, 봉인 강제 파괴, 전투 결과 지정 없이 계절과 전투를 계산했다. 화면과 자동 저장은 생략했다.',
 '매년 단원 육성, 숙련병 영입, 장비, 지부, 사범, 최대 20부대 확장과 후계 교육을 운영했다. 20년 재임 후 교육 조건을 만족하면 가문과 은퇴자를 교대로 승계한다. 서약, 은퇴자의 편지, 전통, 경쟁단 경비권과 특별 의뢰를 활용한다. 특별 의뢰는 연간 부대 수의 1/3을 올림한 횟수까지 시도한다. 위기에는 봉인 복구와 대방위전을 우선한다.',
 '보급군은 급여·유지비 3회분과 200금 중 큰 금액을 남기고 봄부터 겨울까지 보급을 재시도한다. 대조군도 방어에 출격하지만 보급비를 쓰지 않는다. 전선의 장기 유지가 목적이라 재앙 최종 결전은 시도하지 않았다. 공격대·유적 집중 파밍과 수동 외교 최적화는 포함하지 않았다.',
 '같은 시드의 대봉인 붕괴 전 연말 금고와 첫 재앙 발생 기록이 일치했다. '+data.flatMap(d=>d.rows).length+'개 연말 결산의 기초·기말 금고 연속성과 게임 내 수지 항등식을 대조했다. 기타 수지는 게임이 잔액 차이로 계산하며 보급비도 포함한다.');
const rises=primary.filter(d=>after(d).length),quiet=primary.filter(d=>!after(d).length),paired=rises.map(d=>none.find(x=>x.seed===d.seed));
const days=rises.map(d=>d.calamities[0].day);
const missed=d=>front(d).find(x=>x.required>x.paid);
const count=(a,f)=>a.filter(f).length;
const total=(a,k)=>sum(a.flatMap(front),k);
const atRisk=(d,n)=>after(d).length>=n||d.end==='darkness';
const covered=(d,n)=>after(d).length>=n&&after(d).slice(0,n).every(x=>x.occupied<d.threshold);
const earned=d=>d.rows.find(x=>x.full===20)?.year;
const goldNoWar=quiet.filter(alive).map(d=>d.cash);
const firstShortfall=d=>{
 const rows=front(d);
 let balance=0;
 for(const x of rows){
   balance+=x.net+x.cost-x.required*x.price;
   if(balance+rows[0].opening<0)return x.year;
 }
 return null;
};
emit('## 결과 요약','',
 '보급군 '+primary.length+'판 중 '+count(primary,alive)+'판이 100년을 마쳤다. 대봉인은 '+rises.length+'판에서 풀렸고, 발생 연도는 '+days.slice().sort((x,y)=>x-y).join('·')+'년차다. 미발생 '+quiet.length+'판을 뺀 조건부 중앙값은 '+med(days)+'년차다.',
 '재앙 발생판 중 보급군은 '+count(rises,alive)+'판, 미보급군은 '+count(paired,alive)+'판이 완주했다. 보급군이 감당한 전선은 '+total(rises,'paid')+'/'+total(rises,'required')+'건이다. 미보급군에서 단절 직후 함락된 건수는 '+total(paired,'fall')+'건이다. 관측 기간이 달라 양쪽 건수만으로 위험을 비교하지 않았다.',
 '보급군의 연말 체납은 '+count(primary.flatMap(d=>d.rows),r=>r.arrears>0)+'건이며 20부대 완편에 한 번이라도 도달한 판은 '+count(primary,earned)+'판이다. 재앙 없이 완주한 판의 최종 금고 중앙값은 '+fmt(med(goldNoWar))+'금이다.');
table(['대상','재앙 관측','100년 완주','10년 유지/관측','20년 유지/관측','단절 즉시 함락','전선 함락/수요'],[rises,paired].map((a,i)=>[
 i?'미보급':'보급',a.length,count(a,alive),...[10,20].map(n=>count(a,d=>covered(d,n))+'/'+count(a,d=>atRisk(d,n))),total(a,'fall'),total(a,'lost')+'/'+total(a,'required')
]));
const survivors=rises.filter(alive),timing=paired.map(d=>d.day-d.calamities[0].day);
emit('## 경영 판단','',
 '재앙 발생 후 완주한 '+survivors.length+'판의 최종 금고 중앙값은 '+fmt(med(survivors.map(d=>d.cash)))+'금이다. 재앙 없이 완주한 판과 경영 여력이 크게 갈렸다. 발생 시점과 기존 전력도 달라서 잔액 차이 전체를 보급비로 설명할 수는 없다.',
 '같은 시드에서 보급을 생략하면 재앙 발생 후 '+Math.min(...timing)+'~'+Math.max(...timing)+'년 만에 암흑시대로 끝났다. 저지 작전 5단계가 끝나도 전선 보급과 최종 결전은 남는다. 보급군도 완주 시 재앙군 점유지가 '+survivors.map(d=>d.rows.at(-1).occupied).sort((a,b)=>a-b).join('·')+'곳이어서 완주를 영토 안정으로 해석하기 어렵다.',
 '다음 점검에서는 재앙 등장 빈도와 보급 지속성을 분리할 필요가 있다. 현재 전쟁이 잦아들면 봉인 부담도 빠르게 줄어든다. 전선 비용 변경에 앞서 자연 발생 표본과 발생 직전 가용금, 완편 규모를 함께 비교하는 편이 좋다.');
emit('## 보급 완료와 영토 보존','',
 '요구액을 전액 낸 해와 미납이 있는 해를 나눴다. 재앙군의 전선 밖 진격도 가능하므로 점유지 수를 따로 기록했다. 수요가 없는 해는 제외했다. 종료 직전에는 암흑시대 판정이 보급 정산보다 먼저 일어날 수 있다.');
table(['보급군 내 구분','연도 수','보급 대상지 합계','보급 완료','단절 즉시 함락','연말 전선 함락'],[true,false].map(paid=>{
 const rows=rises.flatMap(front).filter(x=>(x.paid===x.required)===paid);
 return [paid?'전액 보급':'일부 또는 전부 미납',rows.length,sum(rows,'required'),sum(rows,'paid'),sum(rows,'fall'),sum(rows,'lost')];
}));
table(['시드','첫해 점유','10년 뒤','20년 뒤','최종 점유','재앙 저지 5단계 완료 연말','미보급군 종료 시 금고'],rises.map((d,i)=>{
 const r=after(d);
 return [d.seed,r[0].initial,r[9]?.occupied,r[19]?.occupied,r.at(-1).occupied,r.find(x=>x.stage===5)?.year,paired[i].cash];
}));
emit('## 전선에 필요한 현금','',
 '등장 시 금고에서 실제 순증감을 따라가되 미지급분까지 전액 낸다고 가정한 계산이다. 첫 적자 연도는 예비비까지 다 써도 현금이 음수가 되는 시점이다. 전선을 지키면 다음 해의 비용과 보상도 달라질 수 있어 실제 대체 플레이 결과로 볼 수 없다.');
table(['시드','등장 연도','부대/완편','당시 금고','요구 총액','실제 보급','미지급','첫 가상 적자','최종 점유'],rises.map(d=>{
 const r=front(d),start=after(d)[0],need=r.reduce((n,x)=>n+x.required*x.price,0),before=d.rows.find(x=>x.year===start.year-1);
 return [d.seed,start.year,before?before.teams+'/'+before.full:'—',start.opening,need,sum(r,'cost'),need-sum(r,'cost'),firstShortfall(d),d.rows.at(-1).occupied];
}));
emit('## 보급군의 경영 추이','',
 '각 연도 결산이 남은 판만 포함한다. 중도 종료한 판의 잔액을 이후 연도로 이월하지 않았다. 완편은 대장 포함 5명으로, 부상자도 포함한다.');
table(['연말','결산 수','금고 중앙값','최소','최대','부대 중앙값','완편 중앙값','체납 판'],[1,10,20,40,60,80,100].map(y=>{
 const rows=primary.map(d=>d.rows[y-1]).filter(Boolean),g=rows.map(r=>r.cash);
 return [y,rows.length,med(g),g.length?Math.min(...g):null,g.length?Math.max(...g):null,med(rows.map(r=>r.teams)),med(rows.map(r=>r.full)),rows.filter(r=>r.arrears).length];
}));
emit('## 자연 발생과 시드별 결과','',
 '소봉인과 대봉인을 분리했다. 균열과 공명은 새 재앙 등장으로 세지 않았다. 연말 결산 직후 게임 달력은 이듬해 봄이다. 등장 시 금고는 해당 연도 봄 경영 시작 전 금고다.');
table(['시드','첫 소봉인','대봉인','재앙','등장 시 금고','전선 보급비','보급군 종료','마지막 금고','미보급 종료'],primary.map((d,i)=>{
 const c=d.calamities[0],n=none[i],less=Object.values(d.seals).filter(z=>z.result==='scourge').map(z=>z.day);
 return [d.seed,less.length?Math.min(...less):null,c?.day,names[c?.key],after(d)[0]?.opening,sum(d.rows,'cost'),alive(d)?'100년 완주':tag(d)+' '+d.day+'년',d.cash,alive(n)?'100년 완주':tag(n)+' '+n.day+'년'];
}));
emit('## 전선 손실과 보급','',
 '전선 한 곳을 한 해 유지하는 수요를 한 건으로 집계했다. 함락은 해당 연도 시작 시 보급 대상이던 지역 중 다음 봄 재앙군이 점유한 건수다. 단절 직후 함락은 실제 보급 정산 직전과 직후의 소유권 변화다. 다른 전쟁으로 이미 소유권이 바뀐 지역, 수도 보호 등으로 두 수치는 다를 수 있다. 점유 규모는 대륙 전체 재앙군 영토다.');
table(['시드','운영','관측 연수','보급/수요','단절 직후 함락','전선 함락','방위 승/귀환','저지 단계','최종 점유','체납 연수'],data.map(d=>{
 const r=front(d);
 return [d.seed,d.mode==='supply'?'보급':'미보급',after(d).length,sum(r,'paid')+'/'+sum(r,'required'),sum(r,'fall'),sum(r,'lost'),(d.wins.defense||0)+'/'+(d.counts.defense||0),after(d).at(-1)?.stage,d.rows.at(-1).occupied,d.rows.filter(r=>r.arrears).length];
}));

emit('## 재앙 전후의 자금 흐름','',
 '각 판의 등장 직전 최대 10년과 등장 후 종료까지의 연간 순증감 평균이다. 재앙 미발생판에는 마지막 10년의 연평균만 표시한다.');
const avg=(r,k)=>r.length?Math.round(sum(r,k)/r.length):null;
table(['시드','직전 연평균 순증감','이후 연평균 보상','이후 급여·관리','이후 보급비','이후 순증감','첫 미납 연도','최저 잔액'],primary.map(d=>{
 const y=after(d),before=d.rows.filter(r=>!r.cal).slice(-10);
 return [d.seed,avg(before,'net'),avg(y,'reward'),avg(y,'payroll'),avg(y,'cost'),avg(y,'net'),missed(d)?.year,y.length?Math.min(...y.map(x=>x.cash)):null];
}));
emit('## 같은 기간의 전선 비교','',
 '등장한 해부터 10개 또는 20개 연말 결산을 관측한 경우를 비교한다. 유지는 재앙군 점유가 암흑시대 기준에 이르지 않은 상태로 정의했다. 영토 손실이 전혀 없다는 뜻은 아니다. 해당 기간이 되기 전에 암흑시대로 끝난 판은 유지 실패로 포함한다. 암흑시대가 다음 봄 판정되므로 점유가 이미 한계에 이른 경우 역시 유지 실패다.');
function horizon(d,n){
 const r=after(d),sample=r.slice(0,n);
 if(!r.length)return '미발생';
 if(sample.some(x=>x.occupied>=d.threshold)||r.length<n&&d.end==='darkness')return '한계 도달';
 if(r.length<n)return '관측 부족';
 return sample.at(-1).occupied+'곳 점유';
}
table(['시드','보급 10년','미보급 10년','보급 20년','미보급 20년'],primary.map((d,i)=>[d.seed,horizon(d,10),horizon(none[i],10),horizon(d,20),horizon(none[i],20)]));
emit('## 신규 콘텐츠 사용량','',
 '보급군 기준으로 출격 후 실제 귀환한 의뢰만 합산했다. 동일 사건의 재도전을 포함한다.');
table(['의뢰','귀환','승리','승률'],Object.entries({court:'왕위 계승전',protector:'독립 보장',rep:'평판',trail:'원정',pack:'군락',crisis:'재앙 저지',seal:'봉인 복구',defense:'대방위전'}).map(([key,label])=>{
 const n=sum(primary.map(d=>d.counts),key),w=sum(primary.map(d=>d.wins),key);return [label,n,w,ratio(w,n)];
}));
emit('## 봉인과 전선의 해석','',
 '연도 모드에서 대봉인은 특정 연도에 일괄 해제되지 않는다. 수호 세력의 멸망, 수도 상실과 영토 급감, 반란 등은 초반에도 발생할 수 있다. 50년차부터 전쟁 중 시작 영지의 10% 이상을 잃은 수호 세력에는 부담도 쌓인다. 부담은 연간 최대 12씩 증가하고 전쟁·손실 조건이 사라지면 12씩 줄어든다. 100에 도달하면 붕괴 판정에 들어간다. 길드 등급으로 봉인 파괴를 막는 조건은 연도 모드에서 꺼져 있다.',
 '보급비를 지불한 전선도 전투 결과로 밀릴 수 있다. 미지급 전선은 연말 장악도 100을 잃으며 수도 보호 등 예외가 있다. 미보급 직후 함락은 연도별 소유권 변화 전체와 별개로 집계했다. 보급군은 예비비까지 동원하는 운영의 상한이 아니다.',
 '아래는 대봉인 발생 전후 10년을 같은 길이로 자른 비교다. 재앙 이후 10년이 지나지 않은 판은 제외했다. 순증감에는 보급비 외에도 영입과 장비 구매 등 경영 활동 전체가 들어 있다.');
table(['시드','재앙 직전 10년 순증감','직후 10년 순증감','직후 10년 보급비','직후 10년 보상','직후 10년 급여·관리'],rises.filter(d=>after(d).length>=10&&d.calamities[0].day>10).map(d=>{
 const y=after(d).slice(0,10),prev=d.rows.filter(r=>!r.cal).slice(-10);
 return [d.seed,sum(prev,'net'),sum(y,'net'),sum(y,'cost'),sum(y,'reward'),sum(y,'payroll')];
}));
emit('## 육성과 연대기','',
 '완편은 부상자를 포함한다. 해산과 이탈로 기록이 남지 않은 인물은 서약 수에서 빠질 수 있다. 전통 수는 채택 중인 전통만 센다.');
table(['시드','첫 20부대','첫 20부대 완편','최종 완편','최종 단장 세대','서약 결말','은퇴자 결실','전통','개척지'],primary.map(d=>[d.seed,d.rows.find(r=>r.teams===20)?.year,earned(d),d.rows.at(-1)?.full,d.rows.at(-1)?.gen,d.completed,d.letters,d.laws,d.sites]));
emit('## 해석 범위','',
 '암흑시대 기준은 재앙군 점유 '+primary[0].threshold+'곳이다. 달력 101년 봄은 100년의 마지막 겨울 결산 시점이다. 100년 안에 재앙이 발생하지 않은 판은 전선 방어 성공 사례로 세지 않았다. 관측 기간이 짧은 완주판은 이후 장기 유지까지 입증하지 않는다. 같은 시드를 사용한 두 정책은 독립 표본 32개가 아니라 16쌍이다.',
 '연도별 자료는 [결산 CSV](world100.csv)에 있다. required, paid는 연초 전선 수요와 겨울 보급 완료 건수다. initial, occupied는 연초와 연말 재앙군 점유 지역 수다. full은 완편 수, gen은 단장 세대다. 시드별 원자료에는 각 의뢰의 수행 수, 승리 수, 봉인과 결과를 남겼다.',
 '저장소 루트에서 PowerShell 7로 재현할 수 있다.','~~~powershell',
 'node tools/sim/corps_balance.js 8 100 1 --fixed --director=mixed --educate --world > docs/reviews/refined/world100_supply1.jsonl',
 'node tools/sim/corps_balance.js 8 100 1 --fixed --director=mixed --educate --world --neglect > docs/reviews/refined/world100_none1.jsonl',
 'node tools/sim/corps_balance.js 8 100 9 --fixed --director=mixed --educate --world > docs/reviews/refined/world100_supply9.jsonl',
 'node tools/sim/corps_balance.js 8 100 9 --fixed --director=mixed --educate --world --neglect > docs/reviews/refined/world100_none9.jsonl',
 'node tools/sim/world_summary.js','~~~');
const fields=Object.keys(primary[0].rows[0]);
fs.writeFileSync(dir+'world100.csv',[fields.join(','),...data.flatMap(d=>d.rows.map(r=>fields.map(f=>r[f]).join(',')))].join('\n')+'\n');
fs.writeFileSync(dir+'world100.md',output.join('\n'));
