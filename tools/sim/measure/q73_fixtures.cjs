'use strict';
// node q73_fixtures.cjs CURRENT OLD OUT
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), assert=require('node:assert/strict');
const [curr='.',old='legacy',out='fixtures']=process.argv.slice(2);
const roots=[curr,old].map(p=>path.resolve(p));const idx=path.join(path.resolve(out),'index.json');
fs.mkdirSync(out,{recursive:true});
const roster=[];
function boot(root,scout,seed=730001){
 process.env.SIM_ROOT=root;
 const {makeScript,mulberry}=require(path.join(root,'tools/sim/bot.js'));
 const m=Object.create(Math);m.random=mulberry(seed);
 let raw=null;const c=vm.createContext({Math:m,console,localStorage:{getItem(){return raw},setItem(k,v){raw=v},removeItem(){raw=null}}});
 makeScript(['battle.js']).runInContext(c);
 const v=s=>vm.runInContext(s,c);
 v(`UNIT_RULES.on=true; PACE_RULES.on=true;SCOUT_RULES.on=${scout}`);
 const G=c.Game;G.newGame('battle');G.chooseStarter(v('STARTER_CAPTAINS[0]'));
 const s=G.state;s.day=49;s.gold=250000;s.rep=305;s.rankGate=2;s.gate=2;s.home=v('homeProvince()');
 s.settings.battle=false;s.pendingReports=[];s.reportSlot=null;s.wars=[];s.guildName='검수 길드';
 for(const k of Object.keys(s.phases))s.phases[k]='open';
 for(const k of Object.keys(s.captains))if(!v('STARTER_CAPTAINS').includes(k))s.captains[k].status='locked';
 const unit=G.members(G.ownCompanies()[0]);for(const z of unit){z.level=100;z.fatigue=0;z.morale=100;}
 const cap=(key,status,vals={})=>Object.assign(s.captains[key],{status,ch:0,open:s.day-1,chName:v(`CAPTAIN_CHALLENGES.${key}.name`)},vals);
 const trial=(key,end=false)=>{const x=cap(key,'pursuing',{pAt:s.day-2,tAt:s.day-2});if(end){x.ch=v(`CAPTAINS.${key}.chapters.length`)-1;x.tp=G.capTrialSpec(key).need-1;}return x;};
 const ready=(key,day=s.day-1,extra={})=>cap(key,'challenge',{wait:day,open:Math.min(day,s.day-1)-2,...extra});
 const addMission=(key,plain=true)=>{
  const sp=plain?G.capTrialSpec(key):null;
  const province=sp?.province||s.home,type=sp?.type||'hunt',issuer=G.owner(province);
  const title=plain?'검수: 마지막 시험 결과 확인':'검수: 마지막 영입 의뢰';
  const q=G.makeContract({province,type,issuer,days:1,level:Math.max(4,G.boldStar()),size:3,reqSize:3,noDeadline:true,title});
  q.title=title;q.days=1;q.expires=99999;if(!plain)q.capStory={key,ch:s.captains[key].ch};
  s.contracts.unshift(q);return q;
 };
 return {G,s,v,cap,trial,ready,addMission,scout,seed};
}
function save(id,o,keys,extra={}){
 const {G,s,v,scout,seed}=o;
 assert.equal(!!s.scoutRule,scout);
 assert(!s.over);assert(!s.reportSlot);
 const meta={id,scout,seed,day:s.day,keys,names:Object.fromEntries(keys.map(k=>[k,v(`CAPTAINS.${k}.name`)])),...extra};
 fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify({meta,save:s}));roster.push(meta);
}
{
 const o=boot(roots[0],true),{G,s,cap,trial,ready,addMission}=o;
 trial('beastmaster',true);
 ready('bard',47);
 cap('windhunter','challenge',{open:34});
 cap('hexer','challenge');
 assert(G.challengeOf('windhunter').ok,JSON.stringify(G.challengeOf('windhunter')));
 const q=addMission('beastmaster');save('fifo',o,['beastmaster','bard','windhunter','hexer'],{contract:q.title});
}
{
 const o=boot(roots[0],true),{G,s,cap,trial,ready,addMission}=o;
 trial('saintknight',true);
 ready('pilgrim',44);
 ready('titan',47);s.factions.clans.standing=45;s.track.campaign=20;s.track.lastDeath=0;
 assert(G.capQueuedRivals('saintknight').includes('titan'));
 const q=addMission('saintknight');save('rival',o,['saintknight','titan','pilgrim'],{contract:q.title});
}
{
 const o=boot(roots[0],true),{G,s,v,ready,trial}=o;
 trial('beastmaster');ready('inquisitorlord',47);
 for(const p of G.provincesOf('church'))G.setOwner(p,'crown');
 G.destroyFaction('church','crown');s.pendingReports=[];
 assert(G.isDestroyed('church'));
 save('fallen-faction',o,['beastmaster','inquisitorlord']);
}
{
 const o=boot(roots[0],false),{G,s,v,ready,cap,addMission}=o;
 cap('saintknight','pursuing',{ch:v('CAPTAINS.saintknight.chapters.length')-1});
 ready('titan',47);
 const q=addMission('saintknight',false);save('basic',o,['saintknight','titan'],{contract:q.title});
}
{
 const o=boot(roots[1],true),{G,s,v,cap,addMission}=o;
 cap('shadowlord','challenge',{gb:{gambles:0,bigGambles:0}});cap('bard','challenge');s.track.gambles=2;
 assert(G.challengeOf('shadowlord').ok);assert(G.challengeOf('bard').ok);
 G.nextDay();assert.equal(s.captains.shadowlord.status,'pursuing');assert.equal(s.captains.bard.status,'pursuing');
 cap('windhunter','challenge',{open:s.day-4});
 const one=s.captains.shadowlord;one.ch=v('CAPTAINS.shadowlord.chapters.length')-1;one.tp=G.capTrialSpec('shadowlord').need-1;one.tAt=s.day-1;
 const q=addMission('shadowlord');
 s.pendingReports=[];
 save('legacy',o,['shadowlord','bard','windhunter'],{legacy:'11dffd5',contract:q.title});
}
{
 const o=boot(roots[0],true),{G,s,cap}=o;
 cap('shadowlord','challenge',{gb:{gambles:0,bigGambles:0}});
 cap('bard','challenge');s.track.gambles=2;
 assert(G.challengeOf('shadowlord').ok&&G.challengeOf('bard').ok);
 save('simultaneous',o,['shadowlord','bard']);
}
fs.writeFileSync(idx,JSON.stringify(roster,null,2));
console.log(JSON.stringify(roster,null,2));
