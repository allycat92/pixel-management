'use strict';
// Native pay experiment: overrides only LATE_PAY.mul in the disposable VM.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'d4-company5-runs.cjs'),'utf8');
const from="let script=makeScript(mode==='battle'?['battle.js']:[],prelude);";
assert(src.includes(from));
module._compile(src.replace(from, from + `
const late=+(process.env.D5_LATE_MUL??0.95);
assert(Number.isFinite(late)&&late>0&&late<=1);
if(late!==0.95){
 assert(mode==='battle' && pay===1 && !Object.keys(roll).length && !process.env.D4_EXT && !process.env.D4_EXT_NOP);
 script=makeScript(['battle.js'],prelude);
 const original=script.runInContext;
 script.runInContext=function(ctx,...rest){
   const v=original.call(this,ctx,...rest);
   vm.runInContext('if (LATE_PAY.from!==60 || LATE_PAY.mul!==0.95 || !LATE_PAY.battleOnly) throw Error("LATE_PAY baseline changed"); LATE_PAY.mul='+late,ctx);
   return v;
 };
}
`).replace('{seed,mode,pay,days,r,last,dates,fights,ext,cashflow}', '{seed,mode,pay,late,days,r,last,dates,fights,ext,cashflow}'),__filename);
