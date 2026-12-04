'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const {makeScript}=require('../bot');
const config={pilot:require('./d14-drafts.json').pilot,outliers:{}};
const short={
 p35:['and',['cluster',3,30],['allyLow',.35]],
 c4:['and',['cluster',4,30],['allyLow',.50]],
 n2:['and',['cluster',3,30],['allyLowN',2,.50]],
};
function set(key,id){
 if(!id)return null;
 assert.equal(key,'purifier');
 const [a,mod]=id.split('+');
 assert(Object.hasOwn(short,a)&&(!mod||mod==='dmg3'));
 const c=vm.createContext({});makeScript(['battle.js']).runInContext(c);
 const stock=JSON.parse(vm.runInContext('JSON.stringify(CAPTAIN_ULT.purifier)',c));
 assert.deepEqual(stock.trig,[['and',['cluster',3,30],['allyLow',.5]]]);
 assert.equal(stock.dmg,2.8);assert.equal(stock.dmg2,1.6);
 const trig=[short[a]],ult={trig,...(mod?{dmg:3}:{})};
 config.outliers[key]={ult};
 return {id,edits:{trig:{prior:stock.trig,value:trig},dmg:{prior:stock.dmg,value:ult.dmg??stock.dmg}}};
}
module.exports={config,set};
