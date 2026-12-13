'use strict';
// node tools/sim/measure/d3-poison-betrayal.cjs [fixture output path]
// Artificial company/save ages; normal muster, seeded betrayal selection and engine.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {fixture,Battle,C:{Game:G,Stats}}=require('./d3-kit.cjs');
const output=process.argv[2];
for(const L of [20,16,25])for(const lvl of [5,7,9,6,8,10]){
 const own=fixture(['control','baseline',L]).g;
 const c=G.makeExtCompany();
 c.id=1002;c.level=22;c.size=5;c.maxSize=5;c.loyalty=20;c.name='검수용 장기 고용 외부단';
 c.captain={...c.captain,cls:'rogue',look:{...c.captain.look,cls:'rogue'}};
 G.state.companies.push(c);
 const orig=G.state.contracts.find(x=>!x.campaign&&!x.boss&&!x.story&&x.type!=='escort');
 const q={...orig,level:lvl,req:Math.round(Stats.nominalReq({...orig,level:lvl})),size:5};
 const co=G.ownCompanies()[0],units=[{companyId:co.id,memberIds:own.units.map(x=>x.id)},{companyId:c.id}];
 const m=G.muster(q,units,G.state.day,29),e=m.groups.find(x=>x.kind==='ext');
 assert(e?.units.some(u=>u.p?.some(p=>p.onHit?.dot)));
 for(let seed=1;seed<=240;seed++){
  const spec=G.battleBetrayalSpec({...m,seed},q,29,[c],true);
  if(!spec.groups.some(g=>g.betray))continue;
  const st=Battle.begin(spec);
  let before=[];
  try{
   while(!st.over){
    before=st.units.filter(u=>u.alive&&u.dots).map(u=>({u,hp:u.hp,stacks:u.dots.length,revived:!!u.revived,
      src:u.dots.map(x=>[x.src?.side,x.src?.g?.companyId,x.src?.g?.flipped])}));
    Battle.step(st);
   }
  }catch(error){
   const revived=before.filter(x=>!x.revived&&x.u.revived).map(({u,hp,stacks,src})=>({side:u.side,id:u.id,job:u.job,hp,stacks,src,after:u.hp,dots:u.dots}));
   assert(revived.length&&error.message.includes('length'));
   const report={L,lvl,id:q.id,mission:29,seed,t:+st.t.toFixed(2),revived,error:error.message,groups:spec.groups.map(g=>[g.kind,g.side,g.betray,g.units.length])};
   console.log(JSON.stringify(report));
   if(output)fs.writeFileSync(output,JSON.stringify({q,spec,report}));
   process.exit(0);
  }
 }
}
console.log(JSON.stringify({found:false}));
