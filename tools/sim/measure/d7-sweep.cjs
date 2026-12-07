'use strict';
const assert=require('node:assert/strict'),props=require('./d7-drafts.json');
const axes={
 shadowqueen:['ult.dur',[3,3.5,4.5]],
 admiral:['p.every.cd',[6,7,8]],
 titan:['acts.1.aoe',[16,20,26]],
 dragonslayer:['acts.0.dmg',[1.25,1.38,1.5]],
 khan:['ult.dmg',[0.75,0.84,0.95]],
 pirateking:['acts.0.dmg',[1.2,1.3,1.45]],
 fixer:['acts.1.dmg',[2,2.2,2.4]],
 shadowlord:['ult.trig.0.2.1',[0.35,0.4,0.45]]
};
function set(key,raw){
 if(raw===undefined||raw==='')return null;
 const [path,choices]=axes[key],value=+raw;
 assert(choices.includes(value));
 const v=props.outliers[key],p=path.split('.'),k=p.pop();
 const n=p.reduce((x,i)=>x[i],v);
 assert(Object.hasOwn(n,k));
 const prior=n[k];n[k]=value;
 return {path,value,prior};
}
module.exports={axes,set};
