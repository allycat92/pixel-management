# Q32 재현과 표 정의

- 정본 `0eb47779ea3406b6c102da1dd1780feebe662341`, Node 24.22.3. `tools/sim/bot.js`의 `run`과 의사결정은 그대로 사용. 표본은 시드 1~8, `run(seed, 364, 'all', {resolve:'battle', equipGuard:true, shadow:false})`. 새 게임 직후 첫 의뢰판도 실제 기본과 같도록 봇 사본에서만 `newGame('battle')`로 시작했다. 봇 옵션 `--resolve battle`에 해당하나 기본 CLI의 초기 의뢰 생성 순서와 장비 제한은 여기와 다르다. 게임 파일은 변경하지 않았다. 시뮬 봇 동작을 표본으로 삼았으며 사람의 매입/의뢰 선호를 가정하지 않았다.
- 체크아웃 밖에 아래 `q32.cjs`를 저장한다. 정본 루트에서 `Q32_ROOT=$PWD node /tmp/q32.cjs 1 365` (첫 숫자 1–8)로 다시 잰다. 봇은 1일부터 시작이므로 365일 도달에 364회 날짜를 넘긴다.
- `snapshots-30d.csv`는 **일 시작** 1·30·60·…·360·365일. 보드는 실제 표시 가능한 전체 목록과 구호·대장/특별 대원 이야기·보스·결전을 뺀 일반 목록을 각각 표시한다. 각 목록의 개수, 별별 개수, 최소/최대/산술 평균. 직속 등록 인원(예비 포함), 실제 배속 인원, 계약 부대 인원은 별도다. 평균 레벨은 길드에 등록된 인원만.
- `daily-state.csv.gz`는 매일 아침 상태. `gold-ledger.csv.gz`는 실제 잔고 델타이며, 급료·유지비·밀린 급료를 전액 낸 주만 세부 항목으로 정확히 나누고 부족 정산은 합산한다. 수입은 의뢰 입금(외부단 몫을 뗀 금액 포함), 이야기, 기타. 지출은 급료계(주급·유지비·밀린 급료), 장비, 영입, 계약금·재계약, 시설, 창설, 승급, 연회, 기타. `snapshots-30d.csv`에는 직전 체크포인트의 일 시작부터 해당 일 시작까지의 이동만 포함한다. 잔고 차와 수입−지출은 8판의 모든 일 구간에서 대조했다.
- `sustained-windows-and-purchases.json`: 1→31, 31→61 … 331→361처럼 정확히 30일씩 나눈다. 그 창과 이후 **완전한 창이 전부** 수입>지출인 첫 구간. 361→365는 짧아서 연속 창 판정에 포함하지 않는다. 시작/끝 시점 상점·숙소/등급/가격 조건을 담았고, 재계약 금액은 충성도 승인 미포함, 연회는 참석 인원 조건 미포함이다.
- `first-high-stars.json`: 11 이상이 처음 보인 날, 별·의뢰·종류·길드 등급, 재앙 여는 상한과 전투판정 일반 상한. 일 시작 및 그날 출격 전 의뢰판 새로 채운 뒤 모두 확인.
- 브라우저 그대로 새 게임 진행은 아래 보조 코드로 Chromium 1280×900에서 시드 1의 동일한 봇 의사결정을 재실행했다. 일상 관리에는 Game API, 날짜 넘김에는 실제 `#next-day` 클릭을 썼다. 각 체크포인트 사이 자동 모달은 UI 리스너를 분리해서 생략했고, 의뢰판 탭은 실제로 렌더링했다. `browser-seed1.json`은 이 별도 주행이며 Node 시드 1과 같다고 처리하지 않는다.
- 같은 저장 대조: `seed1-day200-save.json.gz`를 풀고 로컬 게임 origin의 `pixel-guild-save-v4` 키에 내용을 넣어 새로고침하면 200일 동일 상태가 열린다. 30·60·90·120·150·180·200일의 Node 직렬화 저장을 각각 이렇게 열어 금화·등급·별별 카드 개수를 실제 DOM에서 검산했다(`browser-same-save.json`). 저장 추출은 아래 모듈의 `run`에 `onAfterDay(G) { /* 원하는 일자에 JSON.stringify(G.state) */ }`를 달면 된다.

## q32.cjs

```js
'use strict';
const fs=require('fs'), path=require('path'), Module=require('module');
const root=process.env.Q32_ROOT || process.cwd();
const fn=path.join(root,'tools/sim/bot.js');
const src=fs.readFileSync(fn,'utf8').replace('  G.newGame();','  G.newGame(battle ? \'battle\' : undefined);').replace('    if (s.over) break;','    if (s.over) break;\n    if (opts.onDay) opts.onDay(G, ctx);').replace('    // 의뢰: 이야기·보스·결전 우선, 그다음 보상순','    if (opts.onPreDispatch) opts.onPreDispatch(G,ctx);\n    // 의뢰: 이야기·보스·결전 우선, 그다음 보상순').replace('    if (!(rn in rankAt)) rankAt[rn] = s.day;','    if (!(rn in rankAt)) rankAt[rn] = s.day;\n    if (opts.onAfterDay) opts.onAfterDay(G,ctx);');
if(!src.includes('opts.onPreDispatch(G,ctx)')||!src.includes('opts.onAfterDay(G,ctx)'))throw Error('bot hooks missing');
const mod=new Module(fn,module);mod.filename=fn;mod.paths=module.paths;mod._compile(src,fn);
const {run}=mod.exports;
function metrics(G){
 const s=G.state,own=G.ownCompanies(),ext=G.extCompanies();
 const dist=(list)=>{const hist={};for(const c of list)hist[c.level]=(hist[c.level]||0)+1;const a=list.map(c=>c.level);return {n:a.length,min:a.length?Math.min(...a):null,max:a.length?Math.max(...a):null,avg:a.length?+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(4):null,hist};};
 return {day:s.day,gold:s.gold,rep:s.rep,rank:G.rank().name,own:own.length,ext:ext.length,ownAssigned:own.reduce((n,c)=>n+G.members(c).length,0),extHeads:ext.reduce((n,c)=>n+c.size,0),mercs:s.mercs.length,level:s.mercs.length?+(s.mercs.map(m=>m.level).reduce((a,b)=>a+b,0)/s.mercs.length).toFixed(4):null,caps:s.mercs.filter(m=>G.isCaptain(m)).length,weeklyWage:G.weeklyWageTotal(),weeklyUpkeep:G.weeklyUpkeepTotal(),backpay:G.backPayTotal(),all:dist(s.contracts),ordinary:dist(s.contracts.filter(q=>!q.campaign&&!q.story&&!q.capStory&&!q.boss&&!q.final&&!q.relief)),cal:s.calamity||null,calDay:s.calamityDay||null,calDefeated:!!s.calamityDefeated,late:G.lateGame(),capLimit:G.maxContractLevel(),bmMax:G.bmMaxLevel(),battleCap:G.battleCap(),over:s.over||null,stats:{...s.stats}};
}
function offers(G,C){
 const s=G.state;
 const item=(kind,name,price,can=true)=>({kind,name,price,available:!!can&&s.gold>=price});
 return [
  ...s.shop.map(x=>item('equipment',x.name,G.shopPrice(x))),
  item('other','약초',C.HERB_PRICE),
  ...s.recruits.map(m=>item('hire',m.name,G.hireCost(m),G.bedsUsed()<G.capacity())),
  ...['warrior','rogue','archer','mage','cleric'].flatMap(k=>[false,true].map(v=>item('hire',C.CLASSES[k].name+(v?' 숙련':' 신입'),G.unitHireCost(k,v),G.bedsUsed()<G.capacity()))),
  ...s.market.map(c=>item('contract',c.name,c.signFee)),
  ...G.extCompanies().map(c=>item('renew',c.name,G.renewCost(c))),
  ...Object.entries(C.FACILITIES).filter(([k,f])=>s.facilities[k]<f.max).map(([k,f])=>item('facility',f.name+' '+(s.facilities[k]+1),G.facilityCost(k))),
  item('company','용병단 창설',G.companyCost(),G.ownCompanies().length<G.maxCompanies()),
  ...Object.entries(C.PROVINCES).filter(([k])=>G.canBranch(k)).map(([k,p])=>item('branch',p.name,G.branchCost(k))),
  ...s.mercs.filter(m=>m.status!=='quest'&&G.canPromote(m)).map(m=>item('promotion',m.name+' 승급',C.PROMOTE_COST)),
  ...s.mercs.filter(m=>m.status!=='quest'&&G.canMaster(m)).map(m=>item('promotion',m.name+' 최상급 승급',C.MASTER_COST)),
  item('other','연회',G.feastCost(),G.feastReady())
 ];
}
function inspect(G,C){
 const daily={},events=[],first={};
 let last,ledgerLast,dayBuyable,pay=null;
 function trackBoard(tag){
  const s=G.state;
  for(const q of s.contracts){
   if(q.level<11)continue;
   const k=G.lateGame()?'late':'not_late';const group=q.campaign?'campaign':q.final?'final':q.boss?'boss':q.story?'story':q.capStory?'capStory':'ordinary'; // final also carries campaign, checked below
   const kind=q.final?'final':group;
   const record={day:s.day,phase:tag,id:q.id,title:q.title,level:q.level,type:q.type,kind,target:q.target,issuer:q.issuer,cal:s.calamity||null,calDay:s.calamityDay||null,calDefeated:!!s.calamityDefeated,capLimit:G.maxContractLevel(),bmMax:G.bmMaxLevel(),battleCap:G.battleCap(),rank:G.rank().name,aim:q.aim??null};
   for(const key of ['all',kind,k,'star'+q.level])if(first[key]==null)first[key]=record;
  }
 }
 function goldStart(){
  const s=G.state;let value=s.gold;const prev=G.weeklyPayday;
  G.weeklyPayday=function(...a){
   const wage=this.weeklyWageTotal(),upkeep=this.weeklyUpkeepTotal(),back=this.backPayTotal();
   pay={wage,upkeep,back,full:s.gold>=wage+upkeep+back};
   try{return prev.apply(this,a);}finally{pay=null;}
  };
  Object.defineProperty(s,'gold',{configurable:true,enumerable:true,get:()=>value,set(next){
   const delta=next-value;if(delta){
    const st=(new Error).stack.split('\n')[2]?.trim()??'',m=st.match(/^at (?:(?:Object|Game|g)\.)?(\w+)/)?.[1]??'unknown';
    let cat=m==='resolveMission'?'mission':(m==='applyChoice'||m==='applyEffects')?'story':m==='weeklyPayday'?'payroll':m==='buy'||m==='sell'?'equipment':m==='hire'||m==='hireUnit'?'recruit':m==='renewCompany'||m==='contractCompany'?'external':m==='upgrade'?'facility':m==='createCompany'?'company':m==='promote'||m==='promoteMaster'?'promotion':m==='feast'?'feast':m==='buyHerb'?'herb':m==='buildBranch'?'branch':m==='retaliate'?'retaliation':'other';
    events.push({day:s.day,delta,cat,source:m,...(cat==='payroll'&&pay?{payroll:{...pay}}:{})});
   }value=next;
  }});
  C=Object.assign(C,evalBotExtra(C));
 }
 function atStart(tag){
  trackBoard(tag);const m=metrics(G);
  daily[m.day]={...m,events:events.length,offers:offers(G,C)};
 }
 function early(){
  last=G.state.day;atStart('opening');
 }
 function pre(){trackBoard('before_dispatch');}
 function after(){
  const s=G.state;if(s.day!==last+1)throw Error('day gap '+last+' -> '+s.day);
  atStart('after_return');last=s.day;
 }
 return {goldStart,early,pre,after,daily,events,first};
};
function evalBotExtra(C){return require('vm').runInContext('({HERB_PRICE,CLASSES,PROVINCES,MASTER_COST})',C);}
if(require.main===module){
 const seed=Number(process.argv[2]), upto=Number(process.argv[3]||365);let m;
 const result=run(seed,upto-1,'all',{resolve:'battle',equipGuard:true,shadow:false,
   onStart(G,C){m=inspect(G,C);m.goldStart();},onDay(){m.early();},onPreDispatch(){m.pre();},onAfterDay(){m.after();}
 });
 const rows=Object.values(m.daily);for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],change=m.events.slice(a.events,b.events).reduce((d,v)=>d+v.delta,0);
  if(b.gold-a.gold!==change)throw Error('unbalanced day '+b.day);
 }
 fs.writeFileSync(path.join(__dirname,'sim-'+seed+'.json'),JSON.stringify({seed,rows,first:m.first,events:m.events,result}));
 console.log(JSON.stringify({seed,day:result.day,gold:result.gold,over:result.over,first:m.first.all,events:m.events.length,other:[...new Set(m.events.filter(e=>e.cat==='other').map(e=>e.source))]}));
}
module.exports={run,metrics,offers,src};

```

## 브라우저 독립 진행용 browser.cjs

위 파일 옆에 저장하고 그 폴더에서 Playwright의 Chromium을 사용한다. 정본을 `python3 tools/serve.py 18439`로 실행한 뒤 `Q32_ROOT=<정본 경로> node browser.cjs`.

```js
const {chromium}=require('playwright');
const {run,metrics,src}=require('./q32.cjs');const fs=require('fs'),d=__dirname;
const ex=src.slice(src.indexOf('function mulberry('),src.indexOf('// opts.script:'))+'\n'+src.split('\n').filter(l=>l.startsWith('const BAND_NAMES = ')||l.startsWith('const dayBandOf = ')).join('\n');
let body=run.toString();
const i=body.indexOf('  const rnd = mulberry(seed);'),j=body.indexOf('  const G = ctx.Game;');
if(i<0||j<i)throw Error('cannot transform run');
body=body.replace('function run(', 'function* run(');
const i2=body.indexOf('  const rnd = mulberry(seed);'),j2=body.indexOf('  const G = ctx.Game;');
body=body.slice(0,i2)+'  const rnd=mulberry(seed); Math.random=rnd; const battle=true, SHADOW=false; const ctx={Game, Stats, STARTER_CAPTAINS, MASTERS,FACILITIES,PROMOTIONS,PROMOTE_COST,CALAMITY_DARKNESS};\n'+body.slice(j2);
body=body.replace('    G.nextDay();',`    const priorDay=G.state.day;
    document.querySelector('#next-day').click();
    if(G.state.day!==priorDay+1)throw Error('Next day button did not advance');`);
body=body.replace('    if (opts.onAfterDay) opts.onAfterDay(G,ctx);','    yield metrics(G);');
(async()=>{const b=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 const p=await b.newPage({viewport:{width:1280,height:900}}),warnings=[];p.on('pageerror',e=>warnings.push(e.message));p.on('console',m=>{if(['warning','error'].includes(m.type()))warnings.push([m.type(),m.text()]);});
 await p.goto('http://127.0.0.1:18439/',{waitUntil:'domcontentloaded'}); await p.waitForFunction(()=>typeof UI!=='undefined'&&typeof Battle!=='undefined'&&!!Game.state);
 await p.locator('.starter-card button').first().click();
 await p.evaluate(code=>{Game.state.reportSlot=null;Game.state.pendingReports=[];UI.closeModal();Game.listeners=[]; (0,eval)(code);}, ex+'\nconst metrics='+metrics.toString()+';\n' +body+'\nwindow.q32runner=run(1,199,"all",{resolve:"battle",equipGuard:true,shadow:false});');
 const out=[];let prev=1;
 for(const day of [30,60,90,120,150,180,200]){
   const actual=await p.evaluate(({steps})=>{let v;for(let i=0;i<steps;i++){const a=q32runner.next();if(a.done)throw Error('browser stopped');v=a.value;}UI.setTab('contracts');return v;},{steps:day-prev});prev=day;
   const ui=await p.evaluate(()=>{const numbers=[...document.querySelectorAll('#panel .quest-card .stars')].map(e=>Number(e.textContent.replace(/[^0-9]/g,'')));return {day:document.querySelector('#day').textContent,gold:Number(document.querySelector('#gold').textContent.replace(/[^0-9-]/g,'')),rank:document.querySelector('#rank').textContent,n:numbers.length,starMin:Math.min(...numbers),starMax:Math.max(...numbers),numbers};});
   await p.screenshot({path:d+'/browser-day'+day+'.jpg',type:'jpeg',quality:68});
   if(day===200){await p.locator('[data-tab=companies]').click();await p.screenshot({path:d+'/browser-companies200.jpg',type:'jpeg',quality:68});await p.locator('[data-tab=shop]').click();await p.screenshot({path:d+'/browser-shop200.jpg',type:'jpeg',quality:68});}
   out.push({actual,ui});fs.writeFileSync(d+'/browser.json',JSON.stringify({out,warnings}));
   console.log(JSON.stringify({actual,ui,warnings}));
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});

```
