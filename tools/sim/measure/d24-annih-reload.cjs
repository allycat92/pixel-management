'use strict';
const vm=require('node:vm'),{makeScript,mulberry}=require('../bot');
function trial(reload){
 let raw;
 const M=Object.create(Math);M.random=mulberry(12);
 const ctx=vm.createContext({console,Math:M,localStorage:{setItem(k,v){raw=v},getItem(){return raw??null}}});
 makeScript([], 'var PACE_KNOBS={on:true,rule:5};').runInContext(ctx);
 return vm.runInContext(`(()=>{Game.newGame(); Game.chooseStarter(STARTER_CAPTAINS[0]);
 Game.state.day=100;Game.annihStart('crown');
 const sameBefore=Game.state.annih===Game.state.annihs[0];
 if(${reload}){Game.save();if(!Game.load())throw Error('load');}
 const sameAfter=Game.state.annih===Game.state.annihs[0];
 Game.state.day=108;
 const protectedAtStart=!Game.annihOpen(CAPITALS.crown,'church');
 const list=Game.provincesOf('crown').filter(p=>p!==CAPITALS.crown);
 list.slice(2).forEach(p=>Game.setOwner(p,'church'));
 const opensWhenReduced=Game.annihOpen(CAPITALS.crown,'church');
 Game.setOwner(CAPITALS.crown,'church');Game.annihDaily();
 const s=Game.state, record=a=>({end:a.end,endDay:a.endDay??null,loser:a.loser??null});
 return {protectedAtStart,opensWhenReduced,reload:${reload},sameBefore,sameAfter,current:record(s.annih),history:record(s.annihs[0]),
    capital:Game.owner(CAPITALS.crown),destroyed:Game.isDestroyed('crown'),active:Game.annihActive()};
 })()`,ctx);
}
const active=trial(false),reload=trial(true);
console.log(JSON.stringify({active,reload},null,2));
if(!reload.protectedAtStart||!reload.opensWhenReduced||!reload.destroyed||reload.active||JSON.stringify(reload.current)!==JSON.stringify(reload.history))process.exitCode=1;
