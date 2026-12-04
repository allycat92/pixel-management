'use strict';
const assert=require('node:assert/strict'),props=require('./d10-drafts.json');
const axes=props.axes;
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
