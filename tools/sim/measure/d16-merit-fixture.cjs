'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const {makeScript}=require('../bot');
for(const on of [false,true]){
 const c=vm.createContext({});makeScript([], 'var MERIT_KNOBS='+JSON.stringify({on})+';').runInContext(c);
 const g=c.Game,defs=vm.runInContext('CAPTAIN_CHALLENGES',c);
 assert.equal(vm.runInContext('CAPTAIN_MERIT.on',c),on);
 const adv=defs.lightbearer.conds.find(x=>x.t==='adv');
 assert(adv);
 const before=Array.from({length:adv.min-1},()=>({adv:'fixture'}));
 g.state={mercs:[...before,{adv:'fixture',meritVet:1},{adv:null}]};
 const test=()=>g.evalCond(adv,'lightbearer');
 assert.equal(test().ok,false);assert(test().text.includes(`${adv.min-1}/${adv.min}`));
 assert.equal(test().text.includes('합류 보상 숙련병 제외'),on);
 g.state.mercs.push({adv:'fixture'});
 assert.equal(test().ok,true);
 console.log(JSON.stringify({on,threshold:adv.min,earnedBefore:before.length,markedAdvanced:1,reachedByNormalPromotion:true}));
}
