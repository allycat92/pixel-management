'use strict';
// node tools/sim/career_balance.js <multi|boss|opening|board|turnover|terrain> [seed count]
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript(['battle.js']);
const n = Number(process.argv[3] || 240);
assert.ok(Number.isInteger(n) && n > 1);
function start(seed=71) {
  const ctx=vm.createContext({console, Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),
    localStorage:{setItem(){},getItem(){return null;},removeItem(){}}});
  script.runInContext(ctx);
  const G=ctx.Game;
  G.yearTurns=true;
  G.newGame('battle');
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  return {G, s:G.state, co:G.ownCompanies()[0], provinces:vm.runInContext('PROVINCES',ctx), B:vm.runInContext('Battle',ctx)};
}
const units = G => G.ownCompanies().map(c=>({companyId:c.id, memberIds:G.availableMembers(c).map(m=>m.id)}));
const avg = a=>a.reduce((s,x)=>s+x,0)/a.length;
const rnd = v=>+v.toFixed(2);
const pct = a=>rnd(100*avg(a));
function gap(a,b) {
  const d = a.map((v,i)=>v-b[i]), m=avg(d);
  const err=1.96*Math.sqrt(avg(d.map(v=>(v-m)**2))/(d.length-1));
  return [m,m-err,m+err].map(v=>rnd(v*100));
}
function matrix(name, B, samples, styles=['rush','focus']) {
  const results=[];
  for (const style of styles) for (const chance of [30,90]) {
    const wins=samples.map((spec,i)=>{
      for (const g of spec.groups.filter(g=>g.side===0 && g.kind==='own')) for (const u of g.units) {
        assert.ok(u.tactics);
        u.tactics.chance=chance;
        if (u.leader) u.tactics.style=style;
      }
      const rec=B.run(spec);
      if (!i) assert.equal(B.run(JSON.parse(JSON.stringify(spec))).hash,rec.hash);
      return +(rec.winner===0);
    });
    results.push(wins);
  }
  const [a,b,c,d]=results;
  console.log(JSON.stringify({name,n,styles,win:results.map(pct),weak:gap(b,a),fit:gap(d,c),both:gap(d,a)}));
}
function team(layout,level,count) {
  const x=start(), {G,s,co}=x;
  for (const m of [...s.mercs]) if (!G.isCaptain(m)) G.removeMerc(m,'','',0);
  for (let i=0;i<count;i++) {
    const c=i?G.createCompany(true):co;
    if (i) {
      const lead=G.makeCaptain('blademaster',2,mulberry(22));
      G.enlist(lead);
      G.assign(lead.id,c.id);
      assert.equal(c.leaderId,lead.id);
    }
    for (const cls of layout) {
      const m=G.makeUnit(cls,2,mulberry(37),{gv:60});
      G.enlist(m);
      m.companyId=c.id;
    }
    c.cohesion=30;
  }
  for (const m of s.mercs) while (m.level<level) G.levelUp(m,true,mulberry(45+m.level));
  return x;
}
const mixed=['warrior','cleric','archer'], ranged=['mage','archer','cleric'], melee=['warrior','warrior','rogue'];
function multiple(name,layout,count) {
  const {G,B}=team(layout,2,count);
  const c=G.makeContract({type:'hunt',province:'frost',issuer:'north',level:1});
  const spec=G.muster(c,units(G));
  const own=spec.groups.filter(g=>g.side===0 && g.kind==='own');
  assert.equal(own.length,count);
  assert.ok(own.every(g=>g.units.length===4 && g.units[0].leader));
  const foes=own.map(g=>({...g,side:1,player:false,units:g.units.map(u=>({...u,id:u.id+1000,tactics:undefined}))}));
  const samples=Array.from({length:n},(_,i)=>({...spec,groups:own.concat(foes),mor:{...spec.mor,s:[60,60]},seed:80001+i}));
  matrix(name,B,samples,layout===melee?['guard','rush']:['rush','focus']);
}

function multi() {
  for (const count of [2,3]) for (const [name,layout] of Object.entries({mixed,melee,ranged})) multiple(name+count,layout,count);
}

function bossCards(x,p,count) {
  const {G,s}=x;
  s.rep=3200; s.gateRank=6;
  s.provClears[p]=100;
  delete s.regionClears;
  G.checkBosses();
  const c=s.contracts.find(c=>c.boss===p);
  assert.ok(c,p);
  return Array.from({length:count},(_,i)=>{
    const spec=G.muster({...c,bseed:91001+i},units(G));
    assert.ok(spec.groups.some(g=>g.side===1 && g.units.some(u=>u.boss)));
    return spec;
  });
}
function bosses() {
  for (const [p,level,count] of [['wheat',2,1],['silverwood',6,1],['frost',10,1],['frost',8,2]]) {
    const x=team(mixed,level,count);
    const samples=bossCards(x,p,n);
    assert.equal(new Set(samples.map(s=>s.seed)).size,n);
    assert.ok(samples.every(s=>s.groups.filter(g=>g.side===0).length===3));
    matrix(p+'-lv'+level+'x'+count,x.B,samples);
  }
}

// Follow the real board for the first five years, up to one instant contract per year.
function opening(limit=n) {
  for (const policy of ['safe','first']) {
    const rows=[];
    for (let i=0;i<limit;i++) {
      const {G,s,co}=start(30001+i);
      const row={battles:[],empty:0,unavailable:0};
      const initial=s.mercs.slice();
      for (let year=0;year<5 && !s.over;year++) {
        const u=units(G);
        const choices=s.contracts.filter(c=>G.instantContract(c));
        if (policy==='safe' && u[0]?.memberIds.length) {
          const rating=new Map(choices.map(c=>[c,G.forecast(G.muster(c,u)).R]));
          choices.sort((a,b)=>rating.get(b)-rating.get(a));
        }
        const before=s.pendingReports.length;
        if (!choices.length) row.empty++;
        else if (!u[0]?.memberIds.length || !choices.some(c=>G.dispatch(c.id,u))) row.unavailable++;
        else {
          const r=s.pendingReports.slice(before).find(r=>r.battle);
          assert.ok(r);
          row.battles.push({win:+(r.battle.winner===0),year,inj:r.members.filter(m=>m.injury).length});
        }
        s.pendingReports.length=0;
        G.dayRun();
        s.pendingReports.length=0;
      }
      const remaining=initial.filter(m=>s.mercs.includes(m));
      rows.push({...row,level:avg(remaining.map(m=>m.level)), gold:s.gold, fallen:s.stats.fallen,
        over:!!s.over, officer:remaining.some(m=>G.isOrdinaryUnit(m)&&m.quests>=5)});
    }
    const all=rows.flatMap(r=>r.battles);
    console.log(JSON.stringify({policy,limit,started:rows.filter(r=>r.battles.length).length,
      first:pct(rows.filter(r=>r.battles.length).map(r=>r.battles[0].win)), fights:all.length,
      win:pct(all.map(r=>r.win)), perYear:Array.from({length:5},(_,y)=>{
        const a=all.filter(r=>r.year===y);
        return [a.length,pct(a.map(r=>r.win))];
      }),inj:pct(all.map(r=>+(r.inj>0))),anyDead:pct(rows.map(r=>+(r.fallen>0))),
      level:rnd(avg(rows.map(r=>r.level))),gold:rnd(avg(rows.map(r=>r.gold))),
      empty:avg(rows.map(r=>r.empty)),unavailable:avg(rows.map(r=>r.unavailable)),
      officer:pct(rows.map(r=>+r.officer)),over:pct(rows.map(r=>+r.over))}));
  }
}

// Spend available instant contracts first, then at most one longer assignment.
function board(limit=n) {
  const rows=[];
  for (let i=0;i<limit;i++) {
    const {G,s,co}=start(30001+i);
    const roster=s.mercs.slice(), reports=[];
    let instant=0, sent=0;
    for (let y=0;y<5 && !s.over;y++) {
      s.pendingReports.length=0;
      const tried=new Set();
      while (!co.missionId && G.leader(co)?.status==='idle') {
        const u=units(G);
        const opts=s.contracts.filter(c=>!tried.has(c.id)&&!c.story&&!c.capStory&&!c.boss&&!c.final&&!c.campaign&&!c.operation&&!c.war&&!c.cultQuest);
        if (!opts.length) break;
        const score=new Map(opts.map(c=>[c,G.forecast(G.muster(c,u)).R]));
        opts.sort((a,b)=>Number(G.instantContract(b))-Number(G.instantContract(a))||score.get(b)-score.get(a));
        const c=opts[0];
        tried.add(c.id);
        if (!G.dispatch(c.id,u)) continue;
        sent++;
        if (co.missionId) break;
        instant++;
      }
      G.dayRun();
      reports.push(...s.pendingReports.filter(r=>r.battle));
    }
    const remaining=roster.filter(m=>s.mercs.includes(m));
    rows.push({reports,instant,sent,level:avg(remaining.map(m=>m.level)),gold:s.gold,dead:s.stats.fallen,
      over:!!s.over,officer:remaining.some(m=>G.isOrdinaryUnit(m)&&m.quests>=5)});
  }
  const reports=rows.flatMap(r=>r.reports);
  console.log(JSON.stringify({policy:'board',limit,fights:reports.length,win:pct(reports.map(r=>+(r.battle.winner===0))),
    first:pct(rows.filter(r=>r.reports.length).map(r=>+(r.reports[0].battle.winner===0))),
    sent:rnd(avg(rows.map(r=>r.sent))),instant:rnd(avg(rows.map(r=>r.instant))),
    inj:pct(reports.map(r=>+r.members.some(m=>m.injury))),anyDead:pct(rows.map(r=>+(r.dead>0))),
    level:rnd(avg(rows.map(r=>r.level))),gold:rnd(avg(rows.map(r=>r.gold))),
    officer:pct(rows.map(r=>+r.officer)),over:pct(rows.map(r=>+r.over))}));
}

function turnoverSetup(mode,seed=71) {
  const x=start(seed), {G,s,co}=x;
  const old=G.leader(co), next=s.mercs[0], rest=s.mercs.slice(1,3);
  s.rep=260; s.gateRank=2;
  co.wins=15; co.cohesion=80;
  for (const m of s.mercs) {
    s.birthYears[m.id]=s.day-(m===next?28:38);
    while (m.level<8) G.levelUp(m,true,mulberry(m.level*31+m.id));
    m.quests=m===next?15:25;
  }
  old.commandRuns=25;
  assert.ok(G.advanceOfficer(next.id));
  next.aideRuns=8;
  if (mode!=='manual') G.addRel(old,next,65);
  // Bench members satisfy the active guild floor and never deploy.
  for (let i=0;i<2;i++) G.enlist(G.makeUnit('rogue',1,mulberry(88+i),{gv:60}));
  const funds=s.gold;
  if (mode!=='before') {
    assert.ok(G.retire(old.id));
    assert.ok(G.succeed(next.id,0));
    assert.equal(next.formalHeir,mode!=='manual');
    for (const m of rest) assert.ok(G.retire(m.id));
    for (const [i,cls] of mixed.entries()) {
      const lv=mode==='veteran'?G.veteranLevel():1;
      const m=G.makeVeteran(cls,lv,mulberry(81+i),{gv:60});
      s.recruits.push(m);
      G.hire(m.id);
      assert.ok(s.mercs.includes(m));
      G.assign(m.id,co.id);
      assert.equal(m.companyId,co.id);
      assert.equal(G.apprenticeBonus(m,'mission'),40);
    }
  }
  x.cost=funds-s.gold;
  x.card=level=>G.makeContract({type:'hunt',province:'wheat',issuer:'crown',enemy:'고블린',level,size:4,reqSize:4});
  return x;
}

function turnover() {
  for (const [mode,level,warmup] of [['before',5],['formal',5],['manual',5],['veteran',5],['formal',4],['formal',3],['formal',5,true]]) {
    const rows=[];
    for(let i=0;i<n;i++) {
      const {G,s,co,card,cost}=turnoverSetup(mode);
      // Reserve the three replacement IDs in the intact roster too. Draw the test
      // contract before the warm-up, otherwise its requirement and seed change.
      if (mode==='before') s.nextId+=3;
      const target=card(level);
      const run=(c,salt)=>{
        c.bseed=salt+i;
        s.contracts.unshift(c);
        if (units(G)[0].memberIds.length!==4) return null;
        assert.ok(G.dispatch(c.id,units(G)));
        const r=s.pendingReports.at(-1);
        assert.ok(r.battle);
        return {win:+(r.battle.winner===0), injured:r.members.some(m=>m.injury), dead:r.members.some(m=>m.dead)};
      };
      const first=warmup ? run(card(3),120001) : null;
      if (level===5) assert.equal(target.req,124);
      const levels=s.mercs.filter(m=>m.companyId===co.id && !G.isCaptain(m)).map(m=>m.level);
      const r=run(target,110001);
      rows.push({cost,first,level:avg(levels),r});
    }
    const attempts=rows.map(x=>x.r).filter(Boolean);
    console.log(JSON.stringify({mode,level,warmup:!!warmup,cost:rows[0].cost,meanLv:rnd(avg(rows.map(x=>x.level))),
      first:warmup?pct(rows.map(x=>x.first.win)):null,attempts:attempts.length,win:pct(attempts.map(r=>r.win)),
      fullWin:pct(rows.map(x=>x.r?.win||0)),inj:pct(attempts.map(r=>+r.injured)),death:pct(attempts.map(r=>+r.dead))}));
  }
}

// Control enemy composition and seeds. Only the battlefield changes within a row.
function terrain() {
  const {G,B,provinces}=team(mixed,2,1);
  const c=G.makeContract({type:'hunt',province:'frost',issuer:'north',level:1});
  const spec=G.muster(c,units(G));
  const enemy=spec.groups[0];
  const foe={...enemy,side:1,player:false,kind:'foe',
    units:enemy.units.map(u=>({...u,id:u.id+1000,tactics:undefined}))};
  const maps={flat:null};
  for (const [province,p] of Object.entries(provinces)) {
    if (!maps[p.terrain]) maps[p.terrain]=G.groundPlan({...c,province});
  }
  for (const [name,layout] of Object.entries({melee,ranged})) {
    const x=team(layout,2,1);
    const own=x.G.muster(c,units(x.G)).groups[0];
    for (const u of own.units) u.tactics.chance=65;
    const win={},timeouts={};
    for (const [region,ground] of Object.entries(maps)) {
      const runs=Array.from({length:n},(_,i)=>B.run({...spec,ground,groups:[own,foe],seed:51001+i}));
      win[region]=pct(runs.map(r=>+(r.winner===0)));
      timeouts[region]=runs.filter(r=>r.end==='time').length;
    }
    console.log(JSON.stringify({name,n,win,timeouts}));
  }
}

const cases={opening,board,turnover,multi,boss:bosses,terrain};
const job=process.argv[2];
if (!Object.hasOwn(cases,job)) throw Error('Choose opening, board, turnover, multi, boss or terrain');
cases[job]();
