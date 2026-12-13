'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const {makeScript}=require('../bot');
const config={pilot:require('./d14-drafts.json').pilot,outliers:{}};
const axes={
 purifier:{p30:{ult:{trig:[['and',['cluster',3,30],['allyLow',.30]]]}},p25:{ult:{trig:[['and',['cluster',3,30],['allyLow',.25]]]}}},
 crusader:{fear08:{ult:{fear:.8}},aura08:{ult:{fear:.8},p:{aura:[{r:40,dr:.08}]}},kill08:{p:{onKill:{groupAtk:{atk:.08}}}}},
 arbalest:{ranged06:{p:{aura:[{r:'group',atk:.06,ranged:true},{r:40,regen:.004}]}},ult10:{ult:{dmg:1}},main15:{ult:{dmg:1},acts:{0:{dmg:1.5}}}},
};
function set(key,id){
 if(!id)return null;
 const [a,mod]=id.split('+');
 assert(axes[key]&&Object.hasOwn(axes[key],a)&&(!mod||key==='purifier'&&mod==='dmg3'));
 const c=vm.createContext({});makeScript(['battle.js']).runInContext(c);
 const stock=JSON.parse(vm.runInContext('JSON.stringify(CAPTAIN_ULT['+JSON.stringify(key)+'])',c));
 if(key==='purifier'){
  assert.deepEqual(stock.trig,[['and',['cluster',3,30],['allyLow',.5]]]);
  assert.equal(stock.dmg,2.8);assert.equal(stock.dmg2,1.6);
 }else{
  assert.deepEqual(stock.trig,[['allyLowN',2,.5]]);
  if(key==='crusader')assert.equal(stock.fear,1);
  if(key==='arbalest')assert.equal(stock.dmg,.9);
 }
 const edits=structuredClone(axes[key][a]);if(mod)edits.ult.dmg=3;
 config.outliers[key]=edits;return {id,edits};
}
module.exports={config,set};
