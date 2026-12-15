'use strict';
// SIM_ROOT=<B0 or P1 checkout> node d2-company5-runs.cjs <roll|battle> <start> <end>
const assert=require('node:assert/strict');
const {run,makeScript}=require('../bot.js');
const [resolve,lo,hi,rollKnobs]=process.argv.slice(2);
assert(['roll','battle'].includes(resolve));
const knobs=rollKnobs&&JSON.parse(rollKnobs);
function withRollKnobs(){
 const fs=require('fs'),path=require('path'),vm=require('vm');
 const root=process.env.SIM_ROOT||path.resolve(__dirname,'../../..');
 const files=['data.js','classes.js','worlds/v2.js','world.js','content.js','game.js','company.js','faction.js','contract.js','evil_path.js','captains.js','stats.js','muster.js'];
 let src=files.map(f=>fs.readFileSync(path.join(root,'js',f),'utf8')).join('\n');
 for(const [key,value] of Object.entries(knobs)){
  assert(['AIDE_ROLL_MUL','SQUAD_POWER','EXT_MEMBER_MUL'].includes(key)&&Number.isFinite(value));
  const pat=new RegExp('const '+key+' = [0-9.]+;');
  assert(pat.test(src));src=src.replace(pat,'const '+key+' = '+value+';');
 }
 return new vm.Script(src+'\nObject.assign(this,{Game,PROMOTIONS,PROMOTE_COST,STARTER_CAPTAINS,MASTERS,FACILITIES,Stats});');
}
const primary=process.env.D2_FOE_PRIMARY==='1';
const rewardCut=process.env.D2_REWARD75?Number(process.env.D2_REWARD75):1;
assert(rewardCut>0&&rewardCut<=1);
const stat=process.env.D2_STAT?JSON.parse(process.env.D2_STAT):null;
const script=knobs?withRollKnobs():makeScript(resolve==='battle'?['battle.js']:[],stat?'var STAT_KNOBS = '+JSON.stringify(stat)+';':'');
for(let seed=+lo;seed<=+hi;seed++){
 const injuries={faces:0,wounds:0,days:0};
 const repriced=new WeakSet();
 const dates={},aid={},early={slots:0,unique:0,unfit:0,unfitUnique:0,under3:0},seen=new Set(),fights=[],docs={n:0,w:0},lmProbe=[];
 let dispatched=0,heads=0,dh=0,dn=0,eh=0,en=0,last,capacityWage=null;
 const won=o=>o==='success'||o==='great';
 const era=d=>d<=30?'1-30':d<=90?'31-90':d<=180?'91-180':'181+';
 const capture=g=>{let s=g.state,cs=g.ownCompanies();return {gold:s.gold,wage:g.weeklyWageTotal(),upkeep:g.weeklyUpkeepTotal(),rep:s.rep,companies:cs.length,size:cs.reduce((n,c)=>n+g.members(c).length,0)/Math.max(1,cs.length),ext:g.extCompanies().map(c=>c.size)};};
 const r=run(seed,365,'default',{
  resolve,script,shadow:false,
  onStart(g,ctx){
   const dispatch=g.dispatch,next=g.nextDay;
   g.dispatch=function(id,units){const before=this.state.missions.length,v=dispatch.call(this,id,units);
    if(this.state.missions.length>before){dispatched++;units.forEach(u=>{if(u.memberIds){dh+=u.memberIds.length;dn++;heads+=u.memberIds.length;}
       else{const n=this.company(u.companyId).size;eh+=n;en++;heads+=n;}});}
    return v;};
   g.nextDay=function(){const st=this.state,day=st.day,co=this.ownCompanies();
    if(day<=30){
     const n=Math.max(0,...co.map(c=>this.members(c).length));
     for(const card of st.contracts.filter(c=>!(c.campaign||c.story||c.capStory||c.boss||c.final))){
      early.slots++;early.unfit+=+(card.size>n);early.under3+=+(card.size>4);
      if(!seen.has(card.id)){seen.add(card.id);early.unique++;early.unfitUnique+=+(card.size>n);}
     }
    }
    if(this.aideOf){const h=aid[era(day)]??=[0,0,0,0];
      for(const c of co){const a=this.aideOf(c);h[!a?0:a.hero?2:a.elite?3:1]++;}
    }
    const v=next.call(this); last=capture(this);
    if([30,60,90,120,180,365].includes(st.day))dates[st.day]=last;
    return v;
   };
  },
  onDay(g){
   if(rewardCut!==1&&g.state.day>=75)for(const c of g.state.contracts){
    if(repriced.has(c)||c.boss||c.final||c.story||c.capStory||c.relief||c.lmFeather)continue;
    repriced.add(c);c.reward=Math.max(1,Math.round(c.reward*rewardCut));
   }
  },
  onReport(x,g,{Stats,Battle}){
   for(const m of x.members){injuries.faces++; injuries.wounds+=+(m.injury>0); injuries.days+=m.injury||0;}
   const c=x.quest, b=x.battle, st=g.state, kind=Stats.kindOf(c), spec=b?.spec;
   const rs=spec?.groups.filter(z=>z.kind==='foe'&&z.landmark).length??0, ls=spec?.groups.filter(z=>z.kind==='support'&&z.landmark).length??0;
   const under=!!(spec?.need!=null&&spec.heads<spec.need);
   const gate=under&&st.day<=31&&x.outcome==='success'&&x.members.length&&x.members.every(m=>!m.down);
   let onlyHead=false, paired=null;
   if(gate||spec&&(c.boss||c.final||rs)){
    const rec=Battle.run(spec);
    assert.equal(rec.hash,b.hash);
    if(gate){const v=Stats.judge({...spec,heads:spec.need},rec,g.partyMods(x.members.map(m=>st.mercs.find(u=>u.id===m.id)).filter(Boolean)));
     onlyHead=v.outcome==='great';}
    if(spec&&(c.boss||c.final||rs)){
     const groups=spec.groups.map(o=>o.kind==='foe'&&o.units.length>=4&&((c.boss||c.final)?(!primary||o.units[0].boss):o.landmark)?{...o,units:o.units.slice(0,-1)}:o);
     paired=Battle.run({...spec,groups}).winner===0;
    }
   }
   fights.push([st.day,c.level,kind,+won(x.outcome),b?.band??null,x.outcome,x.gold,x.members.length,+under,+onlyHead,rs,ls,paired,b?.hash??null,c.size??null,b?.t??null,c.reward??null]);
  }
 });
 console.log(JSON.stringify({seed,r,dates,last,early,aid,dispatched,heads,dh,dn,eh,en,fights,injuries}));
}
