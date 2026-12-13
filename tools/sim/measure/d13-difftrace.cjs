'use strict';
// Trace D12-axis vs D13-stock mismatches on exactly the stored candidates.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {make}=require('./d13-kit-helpers.cjs');
const [pool,previous,current]=process.argv.slice(2);
const src=new Map();
const {classes,mergePassives,passive}=make('stock');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
for(const n of fs.readdirSync(pool).filter(x=>x.startsWith('specs-')&&x.endsWith('.jsonl'))){
 for(const line of fs.readFileSync(path.join(pool,n),'utf8').trim().split('\n')){
  for(const x of JSON.parse(line).pools)src.set(x.seed+'/'+x.id,x.spec);
 }
}
function collect(key,axis){
 const left=read(path.join(previous,'axis-'+key+'-'+axis+'.json')).results;
 const right=read(path.join(current,'offers-'+key+'.json')).results;
 assert.equal(left.length,right.length);
 const rows=[];
 for(let j=0;j<left.length;j++){
  const a=left[j],b=right[j];
  assert.equal(a.seed+'/'+a.id,b.seed+'/'+b.id);assert.equal(a.sameKey,b.sameKey);
  if(a.sameKey)continue;
  const id=a.seed+'/'+a.id,s=src.get(id),i=s.groups.findIndex(g=>g.side===0&&g.kind==='own'&&g.units[0]?.capKey);
  const u=s.groups[i].units[0],p=mergePassives(u.p)?.self??{hp:1,atk:1,def:1};
  const cl=classes[key],st={...u.st,hp:u.st.hp/p.hp,atk:u.st.atk/p.atk,def:u.st.def/p.def};
  function pass(input,ph){
   const c={st:input,p:[{...cl.lead.p,self:{...cl.lead.p.self,hp:ph}}]};passive(c);return c.st;
  }
  let body=null;
  if(key==='shadowqueen'){
   const start=pass(st,1.25),normalized={...start,hp:start.hp/1.25};
   body=[pass(normalized,1.35),pass(st,1.35)];
  }
  if(a.arms.solo.hash===b.arms.stock.hash)continue;
  const others=s.groups.flatMap((g,gi)=>g.units.filter((v,k)=>gi!==i||k!==0).map(v=>[g.side,v.ult?.key??null]).filter(x=>x[1]));
  rows.push({id,body,others,changed:a.arms.solo.on!==b.arms.stock.on||a.arms.solo.fire!==b.arms.stock.fire,band:a.band!==b.band});
 }
 return rows;
}
console.log(JSON.stringify({shadowqueen:collect('shadowqueen','1.35'),khan:collect('khan','0.35')}));
