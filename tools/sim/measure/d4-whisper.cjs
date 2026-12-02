'use strict';
// SIM_ROOT=/checkout/of/phase node tools/sim/measure/d4-whisper.cjs [output spec path]
// Create a copied but rule-valid active lieutenant in a named-war fixture.
// A/B sides use actual muster/tbHeroUnit, same encounter seeds and declared levels.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=process.env.SIM_ROOT||path.resolve(__dirname,'../../..');
const {fixture,Battle,C:{Game:G,Stats}}=require(path.join(root,'tools/sim/measure/d3-kit.cjs'));
const fixtureOut=process.argv[2];let sample=null;
for(const cap of (process.env.D4_WHISPER_CAPS||'hexer,lancer,saintknight,huntress,runesmith,fieldmedic').split(',')){
 for(const side of ['foe','ally'])for(const star of [5,8,11]){
  const own=fixture(['control','baseline',star===5?13:star===8?20:29]).g;
  const h={kind:'lieutenant',cap,name:'검수용 '+cap,status:'active'};
  G.state.tiebreak={day:105,f:'church',seal:'holylight',power:1,heroes:[h],allies:['crown']};
  const orig=G.state.contracts[0];
  const q={...G.makeContract({province:orig.province,type:'battle',issuer:side==='foe'?'crown':'church',
    target:side==='foe'?'church':'crown',level:star,size:5,days:3})};
  if(side==='foe')q.tbHero=0;else q.tbAlly=0;
  const co=G.ownCompanies()[0],spec=G.muster(q,[{companyId:co.id,memberIds:own.units.map(u=>u.id)}]);
  const g=spec.groups.find(x=>x.tbHero===side),u=g?.units[0];assert.equal(u?.capKey,cap);
  const flat=spec.groups.flatMap(x=>x.units).indexOf(u);
  const r={engine:Battle.VER,cap,star,side,unit:{st:u.st,sk:u.sk?.map(x=>x.name)??null,p:u.p?.map(x=>x.name)??[],ult:u.ult??null},wins:0,fired:0,n:0,failures:[],noHeroUltWins:0,flips:[0,0],marksBeforeFire:[]};
  for(let seed=1;seed<=128;seed++){
   try{
    const inSpec={...spec,seed};
    const sr=Battle.run(inSpec),f=sr.ults?.find(x=>x.i===flat&&x.k===cap);
    const off=Battle.run({...inSpec,groups:spec.groups.map(o=>o===g?{...g,units:[{...u,ult:undefined},...g.units.slice(1)]}:o)});
    r.n++;r.wins+=+(sr.winner===0);r.fired+=+!!f;r.noHeroUltWins+=+(off.winner===0);
    r.flips[0]+=+(sr.winner===0&&off.winner!==0);r.flips[1]+=+(sr.winner!==0&&off.winner===0);
    if(f&&cap==='hexer'){
     const st=Battle.begin(inSpec),ticks=Math.round(f.t/.05);
     for(let i=0;i<ticks-1;i++)Battle.step(st);
     const caster=st.groups.flatMap(x=>x.units)[flat];
     const marked=st.units.filter(x=>x.alive&&x.side!==caster.side&&x.buffs.some(b=>b.key?.startsWith('mark:')&&caster.pv?.names.includes(b.key.slice(5))&&b.until>st.t)).length;
     r.marksBeforeFire.push([seed,f.t,marked]);
     if(!sample&&side==='foe'){sample={seed,star,q,spec:inSpec,marks:marked,record:sr};if(fixtureOut)fs.writeFileSync(fixtureOut,JSON.stringify(sample));}
    }
   }catch(e){r.failures.push([seed,e.message]);}
  }
  console.log(JSON.stringify(r));
 }
}
