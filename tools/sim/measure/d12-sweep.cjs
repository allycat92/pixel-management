'use strict';
// Every alternative is evaluated from the exact current values, without changing the game source.
const assert=require('node:assert/strict'),props=require('./d12-drafts.json');
const lists=props.axes;
function set(key,raw){
 if(raw===undefined||raw==='')return null;
 const xs=lists[key];assert(xs,key);
 const row=xs.find(x=>x.id===raw);assert(row,raw);
 const v=props.outliers[key], edits={};
 for(const [path,value] of Object.entries(row.values)){
  const p=path.split('.'),k=p.pop();
  const target=p.reduce((x,i)=>x[i],v);
  assert(Object.hasOwn(target,k),path);
  edits[path]={prior:target[k],value}; target[k]=value;
 }
 return {id:raw,edits};
}
module.exports={axes:lists,set};
