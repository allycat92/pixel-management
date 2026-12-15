'use strict';
// node tools/sim/measure/d3-kit.cjs list | node tools/sim/measure/d3-kit.cjs run <index[,index...]>
// Enemy HP only. A fixed fully promoted four-class shell; candidate occupies its actual role.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {mulberry}=require('../bot.js');
const math=Object.create(Math);math.random=mulberry(7417);
const root=path.resolve(__dirname,'../../..');
const files=['data.js','classes.js','worlds/v2.js','world.js','content.js','game.js','company.js','faction.js','contract.js','evil_path.js','captains.js','stats.js','muster.js','battle.js'];
let src=files.map(f=>fs.readFileSync(path.join(root,'js',f),'utf8')).join('\n');
const dotGuard=process.env.D3_DOT_GUARD==='1';
if(dotGuard){
 // Test-only A/B experiment for the stock poison revival crash, not a source edit.
 const needle='for (const d of u.dots) if (u.alive) damage(st, u, d.per * PT * DT, false, d.src, DOT_HIT);\n      if (!u.dots.length) u.dots = null;';
 assert(src.includes(needle));
 src=src.replace(needle,'for (const d of u.dots) { if (!u.dots || !u.alive) break; damage(st, u, d.per * PT * DT, false, d.src, DOT_HIT); }\n      if (u.dots && !u.dots.length) u.dots = null;');
}
const bundle=vm.compileFunction(src+'\nreturn {Game,Battle,Stats,PROMOTIONS,MASTERS,CAPTAINS,HEROES,ELITE_AIDE,CLASS_SKILLS,ADV_CLASSES,MASTER_CLASSES,ELITE_AIDE_MAX,skillRate,HERO_CLASSES,FACTION_TRAITS,FACTIONS};',['Math','localStorage']);
const c=bundle(math,{setItem(){},getItem(){return null;}});
const {Game:G,Battle,Stats}=c,C=c;
G.newGame();
const names=Object.keys(C.CAPTAINS);
const cases=[['control','baseline'],...names.map(n=>['captain',n]),...Object.keys(C.HEROES).map(n=>['hero',n]),
 ...Object.keys(C.ELITE_AIDE).map(n=>{const cs=C.FACTIONS[n].soldier.classes;return ['elite',n,cs.includes('warrior')?'warrior':cs[0]];}),
 ...Object.entries(C.ADV_CLASSES).filter(([k,v])=>C.PROMOTIONS[v.base]?.some(o=>o.key===k)).map(([k,v])=>['adv',k,v.base]),
 ...Object.entries(C.MASTER_CLASSES).map(([k,v])=>['master',k,v.base])];
const jobs=cases.flatMap(a=>[10,20,30].map(l=>[...a,l])).concat(cases.map(a=>[...a,5]));

function level(m,n){while(m.level<n)G.levelUp(m,true);m.exp=0;m.fatigue=0;m.morale=67;m.equip={weapon:null,armor:null,trinket:null};return m;}
function top(cls,L,specific){
 let m=G.makeUnit(cls,1);
 const adv=specific?Object.keys(c.MASTERS).find(a=>c.MASTERS[a].some(x=>x.key===specific)):c.PROMOTIONS[cls][0].key;
 assert(c.PROMOTIONS[cls].some(x=>x.key===adv));const master=specific||c.MASTERS[adv][0].key;
 // Fixture keeps the same top kit at every benchmark L, even below legal promotion thresholds.
 level(m,L);G.applyPromotion(m,adv);G.applyMaster(m,master);return m;
}
function fixture(job,enabled=true,custom={}){
 math.random=mulberry(7417);
 const [role,key,arg]=job;const L=job.at(-1);
 G.newGame(); G.setResolve('battle');
 const s=G.state;const co=G.ownCompanies()[0];s.mercs=[];
 const leader=level(G.makeNamedCaptain(role==='captain'?key:'blademaster',2),L);
 leader.trait='none';
 const base=['warrior','archer','cleric','mage'].map(x=>top(x,L));
 if(custom.other)custom.other.forEach(([i,cls,key])=>{base[i]=top(cls,L,key);});
 if(role==='hero'){const m=G.makeHero(key);m.role='unit';m.level=1; // reconstructed below without relying on hire level
  const H=C.HERO_CLASSES[m.hcls];Object.assign(m,{str:H.base.str,dex:H.base.dex,int:H.base.int,maxHp:H.base.hp,grow:{str:0,dex:0,int:0,hp:0}});
  base[0]=level(m,L);}
 if(role==='elite'){
   assert(C.FACTIONS[key].soldier.classes.includes(arg));
   const m=top(arg,L,job.length>4?job[3]:undefined);
   const trait=C.FACTION_TRAITS[key];
   m.elite=key;m.trait=trait;m.str+=2;m.dex+=2;m.int+=2;m.maxHp+=6;
   base[0]=m;
 }
 if(role==='master')base[0]=top(arg,L,key);
 if(role==='adv'){const m=level(G.makeUnit(arg,1),L); G.applyPromotion(m,key); base[0]=m;}
 co.leaderId=leader.id;co.aideId=base[0].id;
 for(const m of [leader,...base]){m.companyId=co.id;s.mercs.push(m);}
 const card=s.contracts.find(x=>x.type!=='escort'&&x.level===1)||s.contracts[0];
 const kit=G.kitOf;
 const tested=role==='captain'?leader.id:base[0].id;
 let spec;
 try{
   if(!enabled)G.kitOf=function(m,c){const k=kit.call(this,m,c);if(m.id!==tested)return k;
     return {...k,p:role==='master'?k.p.slice(0,1):[]};};
   spec=G.muster(card,[{companyId:co.id,memberIds:s.mercs.map(m=>m.id)}]);
 } finally {G.kitOf=kit;}
 const g=spec.groups.find(x=>x.kind==='own'); assert.equal(g.units.length,5);
 const candidate=role==='captain'?g.units[0]:g.units.find(x=>x.aide);
 assert(candidate&&((role==='elite'||role==='hero')?candidate.aide===1:true));
 return {spec,g,candidate};
}
// Each arm faces the same P2 five-slot enemy (D2 promoted shell); seed matched. The
// metric is enemy-team HP at 50% win, not slot power. Passive-off removes only the
// tested slot's passive (master keeps advanced), before static stat baking.
function mine(job,L){
 const opp=fixture(['control','baseline',L]).g;
 const other={...opp,side:1,kind:'foe',name:'reference',companyId:65536};
 const n=+(process.env.KIT_N||80), ret={};
 for(const enabled of [true,false]){
  const {spec,g,candidate}=fixture(job,enabled), observations={};
  const input={...spec,rule:'field',terrain:'plains',limit:90,groups:[g,other]};
  function probe(x,count){
   x=+x.toFixed(3);const key=x+'/'+count;if(key in observations)return observations[key];
   const enemy={...other,units:other.units.map(u=>({...u,st:{...u.st,hp:Math.max(1,Math.round(u.st.hp*x))}}))};
   let wins=0;for(let seed=1;seed<=count;seed++){
    const probe={...input,seed,groups:[g,enemy]};
    try{wins+=+(Battle.run(probe).winner===0);}catch(e){
     const st=Battle.begin(probe);
     let before=[];
     try{while(!st.over){
       before=st.units.filter(u=>u.alive&&u.dots).map(u=>({u,hp:u.hp,stack:u.dots.length,revived:!!u.revived}));
       Battle.step(st);
     }}catch(again){
       const changed=before.filter(x=>!x.revived&&x.u.revived).map(({u,hp,stack})=>({
         side:u.side,job:u.job,name:u.named||u.look?.cls,hp,stack,after:u.hp,dots:u.dots}));
       console.error(JSON.stringify({job,enabled,factor:x,seed,t:+st.t.toFixed(2),newlyRevived:changed,error:again.message}));
       if(process.env.D3_CRASH_SPEC)fs.writeFileSync(process.env.D3_CRASH_SPEC,JSON.stringify(probe));
     }
     throw e;
    }
   }
   return observations[key]=wins;
  }
  let lo=.1,hi=3.75;
  for(let i=0;i<6;i++){const x=(lo+hi)/2;if(probe(x,16)>=8)lo=x;else hi=x;}
  let a=Math.max(.02,(lo+hi)/2-.10),b=(lo+hi)/2+.10,wa=probe(a,n),wb=probe(b,n);
  for(let i=0;i<7&&!(wa>=n/2&&wb<=n/2);i++){
   if(wa<n/2){b=a;wb=wa;a=Math.max(.005,a-.13-i*.10);wa=probe(a,n);}
   else{a=b;wa=wb;b+=.13+i*.10;wb=probe(b,n);}
  }
  const val=wa>=n/2&&wb<=n/2?(wa===wb?(a+b)/2:a+(b-a)*(wa-n/2)/(wa-wb)):null;
  ret[enabled?'on':'off']={value:val===null?null:+val.toFixed(3),observations,cls:candidate.cls,job:candidate.job,static:candidate.st,names:candidate.p?.map(x=>x.name)||[]};
 }
 return {job,testOnlyDotGuard:dotGuard,...ret};
}
module.exports={fixture,Battle,C,top};
if(require.main!==module)return;
if(process.argv[2]==='list'){console.log(JSON.stringify(jobs));return;}
assert.equal(process.argv[2],'run');
for(const i of process.argv[3].split(',').map(Number)){const job=jobs[i];assert(job);console.log(JSON.stringify({i,...mine(job,job.at(-1))}));}
