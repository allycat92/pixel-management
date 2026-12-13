'use strict';
// Mirrors only the published clans-gate scenario, with read-only snapshots.
const vm=require('node:vm'),assert=require('node:assert/strict');
const {run,makeScript}=require('../bot');
const snap=(G,s=G.state)=>({day:s.day,calamity:s.calamity??null,calamityDay:s.calamityDay??null,calamityDefeated:!!s.calamityDefeated,resonance:s.resonance??0,scourge:s.scourge?.key??null,seals:JSON.parse(JSON.stringify(s.seals??{})),clans:G.provincesOf('clans').length,canBreak:G.sealCanBreak(G.sealByKey('dragonpact'),'clans')});
function scenario(on,i){
 const seed=1000+i,variant=['rise','resonance','crack'][i%3], events=[], row={on,seed,variant};
 const script=makeScript([], 'var UNIT_KNOBS='+JSON.stringify({on})+';');
 run(seed,365,'all',{script,policy:'ignorecal',
    onStart(G){
      const breakSeal=G.breakSeal;
      G.breakSeal=function(seal,by){
        const before=snap(this), r=breakSeal.call(this,seal,by),after=snap(this);
        if(before.day<=30)events.push({key:seal.key,by,before,after});
        return r;
      };
    },
    onDay(G){
      const s=G.state;if(row.before||s.day<30)return;
      assert.equal(!!s.unitRule,on);
      row.before=snap(G);
      const dp=G.sealByKey('dragonpact');
      s.pendingReports=[];
      if(variant==='rise')G.breakSeal(dp,'clans');
      else{
        G.breakSeal(G.sealByKey('frosttomb'),'north');s.pendingReports=[];
        if(variant==='crack')G.defeatCalamity();s.pendingReports=[];
        G.breakSeal(dp,'clans');
      }
      row.after=snap(G);
      row.text=s.pendingReports.map(r=>r.text||r.title||'').join(' ');
    }
 });
 return {...row,events};
}
function fresh(on){
 const c=vm.createContext({});makeScript([], 'var UNIT_KNOBS='+JSON.stringify({on})+';').runInContext(c);const G=c.Game;
 G.newGame();const before=snap(G);assert(before.canBreak&&!before.calamity);G.breakSeal(G.sealByKey('dragonpact'),'clans');const after=snap(G);
 assert(after.calamity==='beasts'&&after.seals.dragonpact.result==='rise');return {on,before,after};
}
console.log(JSON.stringify({actual:[false,true].flatMap(on=>Array.from({length:8},(_,i)=>scenario(on,i))),fresh:[false,true].map(fresh)}));
