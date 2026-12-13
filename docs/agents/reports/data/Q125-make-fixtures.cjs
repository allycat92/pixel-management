#!/usr/bin/env node
'use strict';
// node Q125-make-fixtures.cjs WORKTREE OUTPUT BASIC|SCOUT [pace=1|0] [seeds=1,3,8]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const [wtArg,out0,mode,pace='1',sids='1,3,8']=process.argv.slice(2),W=path.resolve(wtArg),out=path.resolve(out0);
const pin=cp.execFileSync('git',['-C',W,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),label=pin.slice(0,7),short=path.basename(W);
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_ROOT=W;
const scout=mode==='scout';if(pace==='1')process.env.SIM_PACE_KNOBS=process.env.SIM_UNIT_KNOBS='{"on":true}';
if(scout)process.env.SIM_SCOUT_KNOBS='{"on":true}';
const botPath=path.join(W,'tools/sim/bot.js');
const bot=require(botPath),hasOnDay=/if \(opts\.onDay\)/.test(fs.readFileSync(botPath,'utf8'));
if(typeof bot.run!=='function')throw Error('no bot.run export on '+pin);
fs.mkdirSync(out,{recursive:true});
const tried=[],count={},ret=[];
const goals=['431f25b','ab0dec5'].includes(short)?['D20','D120','D280','inflight']:['D20','D120','D280','inflight','captain','final','grace'];
const sum=s=>crypto.createHash('sha256').update(s).digest('hex');
let G,ctx,seed;
function fixture(g,name,extra={}){
 if(count[name])return;
 const s=g.state;if(!s||s.over||s.day<2)return;
 // A native bot snapshot is a serialized stock Game.state; saving on dispatch or day-open reproduces the same JSON.
 const str=JSON.stringify(s);
 if(!str||JSON.parse(str).day!==s.day)throw Error('bad state');
 const file=label+'-'+mode+'-'+name+'-s'+seed+'-d'+s.day+'.json';
 fs.writeFileSync(path.join(out,file),str);
 const cap=Object.entries(s.captains||{}).filter(([k,x])=>['pursuing','visiting','trial','ready','held'].includes(x.status)||x.trial||x.event||x.talkAt||x.eventAt).map(([k,x])=>[k,x.status,x.ch||x.chapter||0]);
 const m=(s.missions||[]).map(m=>({id:m.id||m.mid||m.contract?.id,title:m.contract?.title,ret:m.returnDay||m.due||m.endDay,captain:m.contract?.capStory||null,final:!!(m.contract?.final||m.contract?.kings),bm:!!m.spec?.bm,mor:!!(m.spec?.mr||m.spec?.mor),rseed:m.rseed??null}));
 count[name]={file,pin,mode,world:s.world??null,version:s.version,seed,tag:name,day:s.day,bytes:Buffer.byteLength(str),md:sum(str),cap,m,grace:s.graceUntil??null,resolve:s.resolve??null,pace:s.paceRule??null,scout:s.scoutRule??null,unit:s.unitRule??null,...extra};
}
function sample(g,hook){
 const s=g.state,ms=s.missions||[],cl=Object.values(s.captains||{});
 if([20,120,280].includes(s.day)&&(hook==='onDay'||hook==='beforeNextDay'))fixture(g,'D'+s.day,{hook});
 if(ms.length&&s.day>=22)fixture(g,'inflight',{hook});
 if(ms.some(m=>m.contract?.capStory)||cl.some(c=>c.status==='pursuing'||c.trial&&c.status!=='joined'&&c.status!=='lost'))fixture(g,'captain',{hook,captainInFlight:ms.some(m=>m.contract?.capStory)});
 if(ms.some(m=>m.contract?.final||m.contract?.kings)||s.reportSlot?.item?.quest?.final)fixture(g,'final',{hook});
 if((s.graceUntil||0)>=s.day&&s.day>=15)fixture(g,'grace',{hook});
}
for(seed of sids.split(',').map(Number)){
 if(goals.every(g=>count[g]))break;
 try{
  const r=bot.run(seed,369,'all',{resolve:'battle',shadow:false,equipGuard:true,world:['431f25b','ab0dec5'].includes(short)?1:2,onStart(g,x){
   G=g;ctx=x;
   if(scout&&!g.state.scoutRule)throw Error('expected scout flag');
   if(['431f25b','ab0dec5'].includes(short)&&g.state.world===2)throw Error('expected retired world 1');
   if(!hasOnDay){const advance=g.nextDay;g.nextDay=function(...a){sample(this,'beforeNextDay');return advance.apply(this,a);};}
   const fn=g.dispatch;
   g.dispatch=function(...a){const n=this.state.missions?.length||0;const v=fn.apply(this,a);if((this.state.missions?.length||0)>n)sample(this,'dispatch');return v;};
  },onDay(g){sample(g,'onDay');},onReport(r,g){if(r.quest?.final||r.quest?.kings)sample(g,'report');}});
  tried.push([seed,r.day||G?.state?.day,r.over||G?.state?.over,Object.keys(count)]);
 }catch(e){tried.push([seed,'error',String(e?.stack||e).slice(0,1800)]);}
}
const met={pin,label,mode,goals,tried,found:count,missing:goals.filter(g=>!count[g])};
fs.writeFileSync(path.join(out,label+'-'+mode+'-meta.json'),JSON.stringify(met,null,2));
console.log(label,mode,Object.keys(count).join(','),'missing',met.missing.join(','));
