'use strict';
// Role-shell benchmark at a fixed L20: mirrored opponents, paired seeds.
// "Even" is the native forecast of the stock, ultimate-off fixture.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {fixture}=require('./d3-kit.cjs'),{make,pilots,outliers}=require('./d6-kit-helpers.cjs');
const [key,role,level='20',n0='64']=process.argv.slice(2),lv=+level,n=+n0;
const patterns={balanced:['warrior','archer','cleric','mage'],heal:['warrior','archer','cleric','cleric'],
 melee:['warrior','warrior','rogue','cleric'],ranged:['warrior','archer','mage','mage']};
assert(patterns[role]&&[...pilots,...outliers,'control'].includes(key)&&n>=12);
const custom={other:patterns[role].map((c,i)=>[i,c])};
const shell=fixture(['control','baseline',lv],true,custom);
const real=key==='control'?shell:fixture(['captain',key,lv],true,custom);
const own={...real.g,units:real.g.units.map(u=>({...u}))};
const foe={...shell.g,side:1,kind:'foe',name:'reference',companyId:65536,units:shell.g.units.map(u=>({...u,ult:undefined}))};
const modes=key==='control'?['stock']:pilots.includes(key)?['stock','oldpilot','solo']:['stock','solo'];
const ctx=Object.fromEntries(modes.map(m=>[m,make(m,key)]));
const base={...real.spec,rule:'field',terrain:'plains',limit:90,groups:[own,foe]};
const raw=(f)=>({...base,groups:[own,{...foe,units:foe.units.map(u=>({...u,st:{...u.st,hp:Math.max(1,Math.round(u.st.hp*f))}}))}]});
function sample(mode,z,on,seeds,offset=0){
 const c=ctx[mode];let spec=c.normalize(raw(z),0);
 if(!on){const g=spec.groups[0];spec={...spec,groups:[{...g,units:g.units.map((u,i)=>i===0?{...u,ult:undefined}:u)},spec.groups[1]]};}
 let w=0,fire=0,down=0;
 for(let i=1;i<=seeds;i++){
  const r=c.Battle.run({...spec,seed:i+offset});w+=+(r.winner===0);fire+=+r.ults.some(u=>u.k===key&&u.i===0);
  down+=+(r.winner!==0);
 }
 const est=c.Stats.forecast(spec);return {z,w,n:seeds,fire,R:est.R,band:est.band};
}
const offNorm=raw(1);offNorm.groups[0]={...own,units:own.units.map((u,i)=>i===0?{...u,ult:undefined}:u)};
function chooseFactors(){
 const grid=[];
 // Heal-heavy rosters can make the time penalty non-monotone in foe HP.
 // Search the entire plausible band instead of assuming monotonicity.
 for(let n=35;n<=420;n++){
  const z=n/100,rs=raw(z);rs.groups[0]=offNorm.groups[0];
  const est=ctx.stock.Stats.forecast(rs);
  if(est.band===2)grid.push({z,R:est.R});
 }
 const chosen=[];
 for(const target of [.955,1,1.035]){
  const opts=grid.filter(x=>!chosen.includes(x.z)).sort((a,b)=>
   Math.abs(a.R-target)-Math.abs(b.R-target) || Math.abs(1-a.z)-Math.abs(1-b.z));
  if(opts.length)chosen.push(opts[0].z);
 }
 return chosen;
}
function fit(mode,on){
 let a=.08,b=4;
 for(let i=0;i<6;i++){const z=(a+b)/2,r=sample(mode,z,on,12);if(r.w>=6)a=z;else b=z;}
 let l=sample(mode,Math.max(.01,(a+b)/2-.11),on,n),r=sample(mode,Math.min(6,(a+b)/2+.11),on,n);
 for(let i=0;i<7&&!(l.w>=n/2&&r.w<=n/2);i++){
  if(l.w<n/2){r=l;l=sample(mode,Math.max(.005,l.z-.16-i*.10),on,n);}
  else {l=r;r=sample(mode,Math.min(8,r.z+.16+i*.10),on,n);}
 }
 const v=l.w>=n/2&&r.w<=n/2?(r.w===l.w?(l.z+r.z)/2:l.z+(r.z-l.z)*(l.w-n/2)/(l.w-r.w)):null;
 return {v:v==null?null:+v.toFixed(4),left:l,right:r};
}
if(process.env.D6_ANCHOR){
 const h=JSON.parse(fs.readFileSync(process.env.D6_ANCHOR,'utf8'));
 assert(h.key===key&&h.role===role&&h.lv===lv&&h.method==='grid-0.35-4.20');
 const center=h.out.stock.off.v;
 assert(center>0);
 const f=[.92,1,1.08].map(q=>+(q*center).toFixed(4)),arms={};
 for(const m of modes)arms[m]=f.map((z,j)=>({off:sample(m,z,false,48,2001+48*j),on:sample(m,z,true,48,2001+48*j)}));
 console.log(JSON.stringify({key,role,lv,center,f,arms}));process.exit(0);
}
const factors=key==='control'?[]:chooseFactors();
const out={};
for(const m of modes){
 out[m]={off:fit(m,false),on:key==='control'?null:fit(m,true),
   even:factors.map((z,j)=>({off:sample(m,z,false,48,100+48*j),on:sample(m,z,true,48,100+48*j)}))};
}
if(key!=='control')assert(out.stock.even.every(x=>x.off.band===2),JSON.stringify({key,role,even:out.stock.even}));
console.log(JSON.stringify({key,role,lv,n,factors,out,method:'grid-0.35-4.20'}));
