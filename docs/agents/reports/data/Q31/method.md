# Q31 표본 만들기

정본 `8e4c8fe1f7e2343321ebedbd43c549e69d8b9468`. 게임 파일을 변경하지 않는다. 아래 JS를 체크아웃 바깥에 `sweep.cjs`로 저장하고 **해당 정본의 루트**에서 다음과 같이 실행한다. 출력은 스크립트 옆의 `main-<type>.json`이다.

```sh
for type in siege hunt escort explore magic defense raid sabotage rescue warDefense counterspy envoy battle; do
  node /tmp/sweep.cjs "$type" 30 main
done
```

- 종류마다 세계 시드 617000부터 증가. `Game.newGame('battle')` → CTX 시드로 고른 첫 대장 → 병영 1단계, 직속 1부대. 대장·용병 레벨업과 대원 생성은 게임 API로만 한다. 날짜 1–180일, 대장 및 대원 레벨·직업·피로·사기와 결속도를 격리 저장에서 바꿨다. 1~3명은 대장을 포함하거나 제외하는 편성이 모두 가능하고, 4명은 대장 포함. 수습 용병·지원군은 엔진이 붙인다.
- 일반 12종은 각 시드의 지방·세력과 ★1–10에서 `Game.makeContract`로 의뢰 1개를 만든다. 결전은 등급 E~S 중 하나를 고르고 실제 `Game.offerCampaign`으로 만든 의뢰를 사용한다. 보스·최종전·이야기 전용 의뢰는 표에 섞지 않았다.
- 의뢰별 같은 직속 부대에서 실제 선택 인원 1/2/3/4명을 순서대로 구성. `Game.muster` → `Game.forecast`의 등급별로 첫 30개를 선택하고, 칸 안에서 같은 전투 시드는 세지 않는다. 결과는 표본 선별에 쓰지 않는다. 여러 종류에 동일한 세계 시드를 재사용하므로 종류 간 같은 전투 입력·결과가 나올 수 있다. 자연 진행에서의 빈도는 측정하지 않았다.
- `risk`는 실제 파견 창과 같은 `Stats.timeRisk(spec)`. `Battle.run(spec)`의 `end === 'time'`을 제한 시간 도달, 그중 `Game.judge(...).won === false`를 시간 초과 패로 센다. 방어형(`rule=hold`)은 제한 시간 도달이 승리일 수 있으므로 별도 열로 구분. 비율은 해당 분모 기준 %이며 분모 0일 때는 빈 칸.
- `samples.csv.gz`는 4,680개 표본, `strata.csv`는 156개 집계 칸. 세 사례의 브라우저 재현은 `cases.json`의 별도 안내 참고.

```js
'use strict';
const fs=require('node:fs'),vm=require('node:vm');
const {makeScript}=require(require('node:path').join(process.cwd(),'tools/sim/bot.js'));
const extra=new vm.Script('Object.assign(this,{FACTIONS,PROVINCES,QUEST_TYPES})');
const compiled=makeScript(['battle.js']);
const ctx=vm.createContext({console,localStorage:{getItem:()=>null,setItem(){},removeItem(){}}});
compiled.runInContext(ctx);extra.runInContext(ctx);
const {Game:G,Stats:S,Battle:B,FACTIONS:F,PROVINCES:P,QUEST_TYPES:T,STARTER_CAPTAINS:C}=ctx;
const type=process.argv[2], limit=Number(process.argv[3]??30), mode=process.argv[4]??'main';
if(!T[type])throw Error('unknown type '+type);
const classes=['warrior','rogue','archer','mage','cleric'];
const provinces=Object.keys(P), factions=Object.keys(F).filter(k=>!F[k].neutral&&!F[k].calamity);
const seen=new Set(), rows=[], cases=[], cells={};
let tries=0;const choose=(r,x)=>x[Math.floor(r()*x.length)];
function fixture(seed){
  const r=S.rng(seed);ctx.simRandom=r;vm.runInContext('Math.random=this.simRandom',ctx);
  G.shadowBattle=false;G.newGame('battle');
  G.chooseStarter(choose(r,C));const s=G.state, co=G.ownCompanies()[0], cap=G.captainOf(co);
  s.reportSlot=null;s.pendingReports=[];s.gold=10000;s.rep=3200;s.facilities.barracks=1;
  const mature=mode==='stress';
  s.day=mature?150:1+Math.floor(r()*180);
  const lvl=mature?4+Math.floor(r()*15):1+Math.floor(r()*(type==='battle'?22:13));
  while(cap.level<lvl+1)G.levelUp(cap,true);
  s.mercs=[cap];
  for(let i=0;i<3;i++){const m=G.makeUnit(choose(r,classes),Math.max(1,lvl+Math.floor(r()*5)-2));m.companyId=co.id;s.mercs.push(m);}
  for(const m of s.mercs){m.fatigue=Math.floor(r()*(mature?72:45));m.morale=(mature?60:65)+Math.floor(r()*(mature?41:36));}
  co.cohesion=(mature?25:20)+Math.floor(r()*(mature?76:71));
  const qtype=T[type];let c;
  if(type==='battle'&&!mature){
    s.rep=choose(r,[80,260,600,1100,1900,3200]);
    const begin=s.nextId;
    for(const w of [...s.wars]) G.offerCampaign(w);
    const choices=s.contracts.filter(q=>q.id>=begin&&q.type===type&&q.campaign);
    if(choices.length)c=choose(r,choices);
    if(!c)return null;
  }else{
    const star=mature?3+Math.floor(r()*7):1+Math.floor(r()*10);
    let province=choose(r,provinces),issuer=G.owner(province),target=null;
    if(qtype.cat==='conflict'||qtype.cat==='diplomacy'||qtype.cat==='campaign'){
      target=factions.includes(issuer)?issuer:choose(r,factions);issuer=choose(r,factions.filter(f=>f!==target));
    }
    c=G.makeContract({province,issuer,target,type,level:star});
  }
  if(G.deadTarget(c))return null;
  s.contracts=[c];
  const units=s.mercs.slice(1); if(Math.floor(r()*3)===0)units.push(cap);else units.unshift(cap);
  return {s,c,cap,units,co};
}
for(let i=0;i<(type==='battle'?9000:2500);i++){
  if(mode==='main'&&Object.keys(cells).length===12&&Object.values(cells).every(n=>n>=limit))break;
  if(mode==='stress'&&cases.length>=limit)break;
  const seed=(mode==='stress'?730000:617000)+i;
  const x=fixture(seed);tries++;if(!x)continue;
  for(let n=1;n<=4;n++){
    if(mode==='stress'&&n>3)break;
    const send=[{companyId:x.co.id,memberIds:x.units.slice(0,n).map(m=>m.id)}];
    const spec=G.muster(x.c,send),{R,band}=G.forecast(spec),k=`${n}/${band}`;
    if(spec.heads!==n||!spec.bm)throw Error('heads or mode mismatch');
    if(band<(mode==='stress'?3:2)||(mode==='main'&&(cells[k]??0)>=limit))continue;
    const id=[type,n,band,spec.seed];if(seen.has(id.join('/')))continue;seen.add(id.join('/'));
    const risk=S.timeRisk(spec),rec=B.run(spec),j=G.judge(spec,rec,G.partyMods(G.unitParts(send).allMembers));
    const row={type,kind:spec.kind,rule:spec.rule,worldSeed:seed,battleSeed:spec.seed,day:x.s.day,contractId:x.c.id,title:x.c.title,province:x.c.province,issuer:x.c.issuer,target:x.c.target,star:x.c.level,heads:n,band,R,risk,killTime:+S.killTime(spec.groups).toFixed(2),win:j.won,timeout:rec.end==='time',end:rec.end,time:rec.t,hash:rec.hash};
    if(mode==='main'){rows.push(row);cells[k]=(cells[k]??0)+1;}
    if(!row.win&&row.timeout&&band>=3)cases.push({row,contract:x.c,send,spec,save:JSON.stringify(x.s),result:rec});
    if(mode==='stress'&&cases.length>=limit)break;
  }
}
fs.writeFileSync(__dirname+'/'+mode+'-'+type+'.json',JSON.stringify({tries,cells,rows,cases}));
console.log(type, mode,tries,rows.length,Object.entries(cells).filter(([k,n])=>n<limit),cases.length, cases.slice(0,4).map(c=>[c.row.worldSeed,c.row.heads,c.row.band,c.row.risk,c.row.hash]));

```

## 브라우저 재현

같은 정본을 로컬 `python3 tools/serve.py`로 실행. 빈 브라우저 프로필의 그 origin에 `cases.json` 각 항목의 `save`를 `JSON.stringify`해 `pixel-guild-save-v4` 키에 넣고 새로고침한다. 의뢰 카드의 의뢰 번호/제목과 `send`의 부대·선택 인원을 맞춰 출격한다. 저장된 `Game.state.missions[0].spec`은 동봉한 `spec`과 바이트가 같다. 해당 일자까지 날짜를 넘기고 4×로 관전을 끝까지 본다. `Battle.record(Battle.last())`와 귀환 보고서 해시는 `row.hash`와 같다. 세 항목 모두 시험용 저장이며 자연 진행 영입 사례가 아니다.
