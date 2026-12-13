#!/usr/bin/env python3
"""Read-only D30 evidence. python3 tools/sim/measure/d30_trace.py OUT --jobs 8"""
import argparse
import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess

# Observe the real bot without changing random draws, state, outcomes or rules.
JS = r"""
const vm = require('node:vm');
const bot = require('./tools/sim/bot.js');
const [mode, rawSeed] = process.argv.slice(1), seed = Number(rawSeed);
let snapshot, post60, firstFour = null, emptyResolved = null, firstFilled = null;
const timeline = {}, assignmentEvents = [], forkEvents = [], mornings = {};
function note(key, k, day, detail) {
  const list = (timeline[key] ||= []);
  const v = { day, k, ...detail };
  if (!list.length || JSON.stringify(list[list.length-1]) !== JSON.stringify(v)) list.push(v);
}
function own(G) {
  return G.ownCompanies().map(c => ({ id:c.id, busy:!!c.missionId,
    cap:G.captainOf(c)?.cap||null, n:G.members(c).length,
    crew:G.members(c).filter(m=>!G.isCaptain(m)).length }));
}
function joinList(G) {
  return G.state.mercs.filter(m=>G.isCaptain(m)).map(m=>({key:m.cap, id:m.id,
    company:m.companyId??null, status:m.status, injury:m.injury||m.inj||0}));
}
function snap(G, defs, phases, names) {
  const s=G.state;
  const cs=Object.fromEntries(Object.entries(s.captains).map(([key,c])=>{
    const ch=defs[key], spec=G.capTrialOn() && c.status==='pursuing' ? G.capTrialSpec(key):null;
    const fail=ch ? ch.conds.map(cd=>[cd,G.evalCond(cd,key)]).filter(([,x])=>!x.ok)
      .map(([cd,x])=>({type:cd.t,key:cd.k??cd.f??null,text:x.text,dead:!!x.dead})):[];
    const extra=ch ? G.challengeOf(key).conds.slice(ch.conds.length).filter(x=>!x.ok).map(x=>({type:'apart',text:x.text,dead:!!x.dead})):[];
    const last=names[key]?.chapters?.[c.ch];
    const story=mode==='off'&&c.status==='pursuing'&&last?{
      open:G.provinceOpen(last.province),
      posted:s.contracts.some(x=>x.capStory?.key===key),
      away:s.missions.some(m=>m.contract.capStory?.key===key)
    }:null;
    const rivals=G.apartRivals(key);
    const blockedBy=rivals.filter(x=>s.captains[x]?.status==='joined');
    return [key,{status:c.status,phase:c.phase,open:c.open??null,why:c.why??null,
      ready:c.ready??null,found:c.found??null,ch:c.ch||0,pAt:c.pAt??null,tAt:c.tAt??null,
      progress:c.tp??null,failStages:c.tf||0,hold:c.hold??null,stage:spec?{
        i:spec.i,total:spec.n,last:spec.last,need:spec.need,relaxed:spec.relaxed,star:spec.star
      }:null,story,blockedBy,needsRank:c.status==='locked'?phases.find(p=>p.key===c.phase)?.rank??null:null,
      name:names[key]?.name||key,fail:[...fail,...extra]}];
  }));
  return {day:s.day,gold:Math.round(s.gold),rank:G.rankIndex(),rep:s.rep,companySize:G.companySize(),
    companies:own(G),captains:joinList(G),states:cs};
}
let Ghere,defs,phases,names,prev={};
const out=bot.run(seed,155,'all',{resolve:'battle',scoutBot:'base',
 onStart(G,ctx) {
   Ghere=G;defs=vm.runInContext('CAPTAIN_CHALLENGES',ctx);phases=vm.runInContext('CAPTAIN_PHASES',ctx);
   names=vm.runInContext('CAPTAINS',ctx);
   const oldAssign=G.assign;
   G.assign=function(id,target,...rest) {
     const m=this.state.mercs.find(m=>m.id===id);
     const cap=m&&this.isCaptain(m), before=m?.companyId??null;
     const ret=oldAssign.call(this,id,target,...rest);
     if (cap && (m.companyId??null)!==before) assignmentEvents.push({day:this.state.day,key:m.cap,from:before,to:m.companyId??null});
     return ret;
   };
   const oldLose=G.apartLeave;
   G.apartLeave=function(key,by,...args){
     forkEvents.push({day:this.state.day,key,by,pursuing:this.state.captains[key].status==='pursuing',
       ch:this.state.captains[key].ch,hold:!!this.state.captains[key].hold});
     return oldLose.call(this,key,by,...args);
   };
   const oldNext=G.nextDay;
   G.nextDay=function(...args){
     if(this.state.day===60) post60={companies:own(this),captains:joinList(this)};
     return oldNext.apply(this,args);
   };
 },
 onDay(G) {
   const s=G.state;
   const companies=own(G), named=companies.filter(c=>c.cap), captured=named.map(c=>({co:c.id,key:c.cap}));
   if(!firstFilled && named.filter(c=>c.crew>=G.companySize()-1).length>=4) firstFilled=s.day;
   if(!firstFour&&named.length>=4)firstFour=s.day;
   if(s.day>60&&!emptyResolved&&named.length>=4)emptyResolved={day:s.day,captured};
   if(s.day===60)snapshot=snap(G,defs,phases,names);
   if(s.day>=59)mornings[s.day]={named:captured,full:named.filter(c=>c.crew>=G.companySize()-1).length};
   for(const [key,c] of Object.entries(s.captains)) {
     const vals={status:c.status,phase:c.phase,ch:c.ch||0,hold:c.hold??null,ready:c.ready??null,found:c.found??null,
       tAt:c.tAt??null,tp:c.tp??null,tRn:c.tRn??null,tf:c.tf||0,open:c.open??null,why:c.why??null};
     const str=JSON.stringify(vals);
     if(prev[key]!==str){prev[key]=str;note(key,'morning',s.day,vals);}
   }
 }
});
console.log(JSON.stringify({mode,seed,snapshot,post60,firstFour,firstFilled,emptyResolved,timeline,assignmentEvents,forkEvents,mornings,
  finalDay:out.day}));
"""
def collect(root, out, arm, seed):
    p = out / arm / f"{seed}.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists():
        x = json.loads(p.read_text())
        if x.get("seed") == seed and x.get("mode") == arm:
            return
    env = {k: v for k, v in os.environ.items() if not k.startswith(("SIM_", "S1_"))}
    env.update(SIM_UNIT_KNOBS='{"on":true}', SIM_PACE_KNOBS='{"on":true}')
    if arm == "base":
        env["SIM_SCOUT_KNOBS"] = '{"on":true}'
    with p.with_suffix(".err").open("wb") as ef:
        result = subprocess.check_output(["node", "-e", JS, arm, str(seed)], cwd=root, env=env, stderr=ef)
    x = json.loads(result)
    assert x["seed"] == seed and x["mode"] == arm and x["snapshot"]["day"] == 60
    tmp = p.with_suffix(".tmp")
    tmp.write_bytes(result)
    tmp.replace(p)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--jobs", type=int, default=8)
    parser.add_argument("--first", type=int, default=1)
    parser.add_argument("--last", type=int, default=48)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[3]
    tasks = [(arm, s) for s in range(args.first, args.last+1) for arm in ("base", "off")]
    with ThreadPoolExecutor(max_workers=args.jobs) as workers:
        list(workers.map(lambda task: collect(root, args.out.resolve(), *task), tasks))
