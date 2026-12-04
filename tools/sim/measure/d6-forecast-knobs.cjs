'use strict';
// Capture a prior forecast without bringing any prior gameplay or world code into D6.
const vm=require('node:vm'),assert=require('node:assert/strict');
assert(process.env.SIM_ROOT,'SIM_ROOT must point to the D5 source checkout');
const {makeScript}=require('../bot');
const m=vm.createContext({console}); makeScript().runInContext(m);
const keys=['BM_CAL_LEAD','BM_CAL_ROLE','BM_CAL_HEAL','BM_CAL_ALLY','BM_CAL_OWNLV',
 'BM_CAL_ULT','BM_CAL_PASSIVE','BM_TIME_BIAS','BM_TIME_TAU','BM_TIME_K'];
const stats=Object.fromEntries(keys.map(k=>[k,m.Stats.KN[k]]));
assert(keys.every(k=>stats[k]!=null));
const fire=vm.runInContext('Object.fromEntries(Object.entries(CAPTAIN_ULT).map(([k,v])=>[k,{fire:v.fire}]))',m);
assert.equal(Object.keys(fire).length,33);
console.log(JSON.stringify({stats,ULT_KNOBS:{ult:fire}},null,2));
