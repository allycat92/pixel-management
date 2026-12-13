'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const {makeScript}=require('../bot');
const old=require('./d14-drafts.json');
const config={pilot:old.pilot,outliers:{}};
const axes={
 purifier:{'ult-2.5':['ult.dmg',2.5],'burn-2':['p.onHit.dot',[0.3,4,2]],'ult-3':['ult.dmg',3]},
 censer:{'ult-1.1':['ult.mul',1.1],'hp-1.4':['p.self.hp',1.4]},
 mooncaller:{'regen-1.4':['p.aura',[{r:50,regen:.014}]]},
 rootkeeper:{'regen-0':['p.aura',[{r:40,regen:0}]],'basic-1.95':['acts.0.dmg',1.95]},
};
function set(key,id){
 if(!id)return null;
 const [path,value]=axes[key]?.[id]||[];assert(path,id);
 const c=vm.createContext({});makeScript(['battle.js']).runInContext(c);
 const src=vm.runInContext('CAPTAIN_CLASSES',c)[key];
 const loc=path.split('.');const prior=loc.reduce((x,p)=>x[p],{p:src.lead.p,acts:src.acts,ult:src.ult});
 assert(prior!==undefined,path);
 const raw={};let cursor=raw;
 for(const k of loc.slice(0,-1)) cursor=(cursor[k]={});
 cursor[loc.at(-1)]=value;
 config.outliers[key]=raw;
 return {id,edits:{[path]:{prior,value}}};
}
module.exports={axes,config,set};
