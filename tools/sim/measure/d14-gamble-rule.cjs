'use strict';
// Nested unit fixture: invoke the canonical game tracker on a disposable state.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {makeScript}=require('../bot');
const ctx=vm.createContext({});
makeScript().runInContext(ctx);
const G=ctx.Game;
const rows=[];
function a({star,ref,mode,won=true,band=0,chance=.05,opening=0},expected) {
 const track={gambles:0,bigGambles:0,hardStreak:opening,streak:opening};
 const fake={state:{track,day:88},isCalamity:()=>false,boldStar:()=>10,rankIndex:()=>8};
 const mission={contract:{level:star},spec:{bm:mode==='battle'},est:{band},chance,...(ref==null?{}:{refStar:ref})};
 G.trackMission.call(fake,mission,won,0);
 const observed=[track.gambles,track.hardStreak,track.bigGambles];
 assert.deepEqual(observed,expected);
 rows.push({mode,star,ref,won,band,chance,opening,observed});
}
for (const mode of ['battle','roll']){
 a({star:4,ref:5,mode},[0,0,0]);
 a({star:5,ref:5,mode,band:4,chance:.96},[1,1,0]);
 a({star:6,ref:5,mode},[1,1,0]);
 a({star:7,ref:5,mode},[1,1,1]);
 a({star:7,ref:5,mode,won:false,opening:3},[0,0,0]);
 a({star:1,mode},[1,1,1]);
 a({star:5,mode,band:4,chance:.96},[0,0,0]);
}
console.log(JSON.stringify(rows));
const ext=[];
const g=Object.create(G);
g.log=()=>{};
g.captainMerit=()=>({pay:1});
g.rankIndex=()=>0;
g.challengeOf=()=>({ok:false,dead:false});
g.provinceOpen=()=>false;
g.state={day:88,track:{gambles:9,bigGambles:5},captains:{},phases:{},pendingReports:[]};
const phases=vm.runInContext('CAPTAIN_PHASES',ctx);
const key='shadowlord', ph=phases.find(x=>x.list.includes(key));
for(const p of phases){
 g.state.phases[p.key]='open';
 for(const k of p.list)g.state.captains[k]={status:'locked'};
}
const field=()=>g.state.captains[key], counts=()=>['gambles','bigGambles'].map(x=>g.capStat(x,key));
function expect(label,x){const result=counts();assert.deepEqual(result,x);ext.push({label,day:g.state.day,result});}
expect('locked preview',[0,0]);
g.state.phases[ph.key]='locked';g.rankIndex=()=>ph.rank;
g.checkCaptains();assert.equal(field().status,'challenge');assert.equal(field().open,88);
expect('on opening despite prior wins',[0,0]);
g.state.track={gambles:11,bigGambles:6};expect('after opening',[2,1]);
delete field().gb;expect('legacy open (missing gb)',[11,6]);
g.state.captains[key]={status:'foe',was:'locked'};
g.state.phases[ph.key]='locked';g.state.day=95;
expect('deputy preview before rumor',[0,0]);g.checkCaptains();
assert.equal(field().gb,null);assert.equal(field().was,'challenge');
g.state=JSON.parse(JSON.stringify(g.state));assert.equal(field().gb,null);
expect('null survives JSON roundtrip',[0,0]);
g.state.day=101;g.state.track={gambles:15,bigGambles:8};g.tbRestoreCaptain(key);
assert.equal(field().open,101);expect('returned from pre-rumor deputy',[0,0]);
g.state.track={gambles:18,bigGambles:9};expect('wins after return',[3,1]);
field().status='foe';field().was='challenge';
g.state.day=112;g.state.track={gambles:20,bigGambles:11};g.tbRestoreCaptain(key);
assert.equal(field().open,112);expect('returned from open challenge; keeps original base',[5,3]);
console.log(JSON.stringify(ext));
