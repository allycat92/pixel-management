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
