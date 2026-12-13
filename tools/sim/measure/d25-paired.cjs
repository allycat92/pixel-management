'use strict';
const assert=require('node:assert/strict');
const [mode,arm,seed0]=process.argv.slice(2),seed=+seed0,days=400;
assert(['battle','roll'].includes(mode)&&['U0','U1','U2','U2c','U2h'].includes(arm)&&seed>=1);
process.env.SIM_PACE_KNOBS='{"on":true}';
const kk={U1:{on:true,v:1},U2:{on:true},U2c:{on:true,count:[100,0,0],catW:{none:1}},U2h:{on:true,roll:{n:3,die:40.34,center:66}}};
if(kk[arm])process.env.SIM_UNIT_KNOBS=JSON.stringify(kk[arm]);else delete process.env.SIM_UNIT_KNOBS;
const {run}=require('../bot.js');
let S;
const row={mode,arm,seed,days,hire:{total:0,ordinary:0,ordinaryCost:0,n:0},offer:[],hired:[],starter:[],recruitBtn:[],gold:{},wage:{},t3b:null,inj:0,dead:0};
const seen=new Set();
const verifyNeutral=(G,m)=>{if(arm==='U2c')assert.equal(G.traitsOf(m).length,0);};
const record=(G,m,cost)=>({grade:G.unitApt(m),gv:m.gv??null,trait:m.trait??null,trait2:m.trait2??null,trait3:m.trait3??null,level:m.level,cost,day:S.day});
const r=run(seed,days,'default',{resolve:mode,shadow:false,onStart(g){
 S=g.state;assert.equal(S.paceRule,5);assert.equal(S.unitRule||0,arm==='U0'?0:arm==='U1'?1:2);
 const newHire=g.hireUnit;g.hireUnit=function(cls,veteran){
  const cost=this.unitHireCost(cls,veteran),before=S.gold;
  const m=newHire.call(this,cls,veteran);
  if(m&&typeof m==='object'&&S.mercs.includes(m)){
   assert.equal(before-S.gold,cost);verifyNeutral(this,m);
   row.hire.total+=cost;row.hire.n++;row.hire.ordinary++;row.hire.ordinaryCost+=cost;
   const v={...record(this,m,cost),source:'recruit-button',cls,veteran,appraisal:this.hireCost(m)};
   row.hired.push(v);row.recruitBtn.push(v);
  }
  return m;
 };
 const f=g.hire;g.hire=function(id){
  const m=S.recruits.find(x=>x.id===id), value=m?this.hireCost(m):null;
  if(m&&this.isOrdinaryUnit(m)&&!seen.has(id)){seen.add(id);row.offer.push(record(this,m,value));}
  const a=f.call(this,id);
  if(m&&S.mercs.some(x=>x.id===id)){
   row.hire.total+=value;row.hire.n++;
   if(this.isOrdinaryUnit(m)){row.hire.ordinary++;row.hire.ordinaryCost+=value;verifyNeutral(this,m);row.hired.push({...record(this,m,value),source:'offer',cls:m.cls});}
  }
  return a;
 };
},onDay(g){
 if(S.day===1&&!row.starter.length)row.starter=S.mercs.filter(m=>g.isOrdinaryUnit(m)).map(m=>record(g,m,null));
 if(arm==='U2c'&&S.day===1){for(const m of S.mercs.filter(x=>g.isOrdinaryUnit(x)))assert.equal(g.traitsOf(m).length,0);}
 if(S.day===90||S.day===200){row.gold[S.day]=S.gold;row.wage[S.day]=g.weeklyWageTotal();}
 for(const m of S.recruits)if(g.isOrdinaryUnit(m)&&!seen.has(m.id)){seen.add(m.id);row.offer.push(record(g,m,g.hireCost(m)));}
 if(row.t3b==null){const a=g.ownCompanies().map(c=>g.members(c).filter(m=>!g.isCaptain(m))).filter(x=>x.length);
  if(a.length===5&&a.every(x=>x.reduce((s,m)=>s+m.level,0)/x.length>=50))row.t3b=S.day;
 }
},onReport(q){for(const x of q.members||[]){row.inj+=+(x.injury>0);row.dead+=+!!x.dead;}}});
row.gold.final=r.gold;row.wage.final=r.wage;row.day=r.day;row.over=r.over;row.ending=r.w2?.ending??null;row.rank=r.rankAt;row.fallen=r.fallen;
console.log(JSON.stringify(row));
