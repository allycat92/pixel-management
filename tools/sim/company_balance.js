'use strict';
// node tools/sim/company_balance.js [seeds] [workers] [level] [stars] [members]
const assert=require('node:assert/strict'),vm=require('node:vm');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {makeScript,mulberry}=require('./bot.js');
const plans=['spread','center','wing','reserve','focus','guard'];
function trial(seed,script,{level,stars,members}){
 const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),
  localStorage:{getItem(){return null},setItem(){},removeItem(){}}});
 script.runInContext(ctx);
 const G=ctx.Game,specs=[];
 G.yearTurns=true;G.newGame('battle');
 const caps=ctx.STARTER_CAPTAINS;
 G.chooseStarter(caps[(seed-1)%caps.length]);
 const [issuer,target]=seed%2?['crown','north']:['north','crown'];
 const small=G.makeContract({province:'frost',issuer,target,type:'siege',level:stars});
 const cp={id:G.state.nextId++,attacker:target,defender:issuer,slots:stars>=7?3:2};
 const big=G.campaignCard(cp,'frost','defense',issuer,target,stars);
 const rng=mulberry(33441+seed);
 G.state.facilities.barracks=4;
 assert.equal(G.maxCompanies(),5);
 const party=[];
 for(let i=0;i<5;i++){
  const co=i?G.createCompany(true):G.ownCompanies()[0];
  function add(m){G.enlist(m);G.assign(m.id,co.id);assert.equal(m.companyId,co.id);}
  if(i){
   add(G.makeCaptain(caps[(seed-1+i*2)%caps.length],1,rng));
   for(const cls of ['warrior','cleric','archer'])add(G.makeUnit(cls,1,rng,{gv:60}));
  }
  if(members===5)add(G.makeUnit('mage',1,rng,{gv:60}));
  const list=G.availableMembers(co);
  assert.equal(list.length,members);
  for(const m of list){
   const targetLevel=Math.max(m.level,level); // Keep the starter captain's initial level.
   while(m.level<targetLevel){
    if(G.atCap(m)&&G.canPromote(m)){
     const options=ctx.PROMOTIONS[m.cls];
     G.applyPromotion(m,options[(seed+i)%options.length].key);
    }
    assert.ok(!G.atCap(m));
    G.levelUp(m,true,rng);
   }
   assert.equal(m.level,targetLevel);
  }
  co.cohesion=30;
  party.push({companyId:co.id,memberIds:list.map(m=>m.id)});
 }
 // Only raise the allied muster ceiling inside this sandbox. Keep enemy group generation intact.
 const original=G.muster,needle='const OWN_MAX = c.kings ? KINGS_SLOTS : MAX_GROUPS;';
 assert.ok(original.toString().includes(needle));
 const muster=vm.runInContext('({'+original.toString().replace(needle,'const OWN_MAX = 5;')+'}).muster',ctx);
 for(const card of [small,big]){
  let enemy;
  for(let count=1;count<=5;count++){
   const selected=party.slice(0,count);
   const spec=muster.call(G,card,selected);
   if(count<=3) assert.equal(JSON.stringify(spec),JSON.stringify(original.call(G,card,selected)));
   const size=card===small?30:50;
   assert.equal(spec.armySize,size);
   const own=spec.groups.filter(g=>g.kind==='own');
   assert.equal(own.length,count);
   assert.ok(own.every(g=>g.units.length===members));
   for(const side of [0,1])assert.equal(spec.groups.filter(g=>g.side===side).flatMap(g=>g.units).length,size);
   const signature=JSON.stringify([spec.seed,spec.ground,spec.groups.filter(g=>g.side===1)]);
   if(enemy)assert.equal(signature,enemy);
   enemy=signature;
   const wins=[];
   for(const plan of plans){
    const copy=JSON.parse(JSON.stringify(spec));
    copy.groups.filter(g=>g.kind==='own').forEach((g,j)=>{
     const spread=['center','left','right','left','right'][j];
     g.deployment=plan==='center'?'center':plan==='wing'?'left':
      plan==='reserve'&&j===count-1?'reserve':spread;
     if(plan==='focus'||plan==='guard')for(const u of g.units)u.tactics.directive=plan;
    });
    if(count===1&&plan==='center'){wins.push(wins[0]);continue;}
    const result=ctx.Battle.run(copy);
    wins.push(Number(result.winner===0));
   }
   specs.push({size,count,wins});
  }
 }
 return specs;
}

if(!isMainThread){
 const script=makeScript(['battle.js']);
 const {first,step,n}=workerData;
 for(let i=first;i<=n;i+=step)parentPort.postMessage({seed:i,rows:trial(i,script,workerData)});
}else{
 const [n=108,workers=4,level=1,stars=3,members=4]=process.argv.slice(2).map(Number);
 assert.ok([n,workers,level,stars,members].every(v=>Number.isInteger(v)&&v>0));
 assert.ok([4,5].includes(members)&&workers<=24);
 const samples=[];
 console.log({n,workers,level,stars,members,plans});
 for(let i=1;i<=Math.min(workers,n);i++){
  const w=new Worker(__filename,{workerData:{first:i,step:workers,n,level,stars,members}});
  w.on('exit',code=>assert.equal(code,0));
  w.on('message',({seed,rows})=>{
   samples.push({seed,rows});
   if(samples.length%18===0)console.log('completed',samples.length);
   if(samples.length!==n)return;
   assert.equal(new Set(samples.map(s=>s.seed)).size,n);
   for(let k=0;k<10;k++){
    const {size,count}=rows[k];
    const all=samples.map(s=>s.rows[k].wins);
    const wins=plans.map((p,j)=>all.reduce((a,r)=>a+r[j],0));
    const flips=all.filter(r=>r.includes(0)&&r.includes(1)).length;
    const directives=all.filter(r=>r[4]!==r[0]||r[5]!==r[0]).length;
    let gain=0,loss=0;
    if(count>1)for(const s of samples){
     const d=s.rows[k].wins[0]-s.rows[k-1].wins[0];
     gain+=+(d>0);loss+=+(d<0);
    }
    console.log(JSON.stringify({size,count,wins,flips,directives,gain,loss}));
   }
  });
 }
}
