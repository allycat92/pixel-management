'use strict';
const {run}=require((process.env.Q122_SOURCE||process.cwd())+'/tools/sim/bot.js');
const seed=Number(process.argv[2]); const agg={protocol:2,high:0,time:0,n:0,fail:0,rout:0,ann:0,ret:0,down:0,collapse:0,gold:0,ending:null,endDay:null,wins:0,rep:0,pay:[]};
const r=run(seed,300,'all',{resolve:'battle',shadow:false,onReport(r,G,ctx){
 if(!r.battle)return;const b=r.battle;agg.n++;agg.gold+=r.gold||0;agg.rep+=r.rep||0;agg.pay.push([r.day,r.quest.title,b.spec?.seed??null,r.gold||0]);
 if(['fail','disaster'].includes(r.outcome)){agg.fail++;agg.rout+=+(b.end==='rout');agg.ann+=+(b.end==='wipe');agg.ret+=+(b.end==='retreat');agg.time+=+(b.end==='time');} else agg.wins++;
 if(b.spec){const B=ctx.Battle;if(!B)throw Error('Battle context');const z=B.begin(b.spec);while(!z.over)B.step(z);
 const d=z.groups.filter(g=>g.side===0&&g.kind==='own'&&!g.betray).map(g=>g.captain).filter(u=>u&&!u.alive&&u.downAt>=0);
 if(d.length){agg.down++;if(z.winner===1&&d.some(u=>z.endT-u.downAt>=0&&z.endT-u.downAt<=3.001)){agg.collapse++;const left=z.units.filter(u=>u.side===0&&u.alive&&!u.summon&&!u.recruit&&['own','ext'].includes((u.g.mpar||u.g).kind)&&!u.g.betray);if(['rout','retreat'].includes(b.end)&&left.length&&left.reduce((a,u)=>a+u.hp/u.maxHp,0)/left.length>=0.7)agg.high++;}}}
}});
agg.ending=r.over||null;agg.endDay=r.day;console.log(JSON.stringify({seed,source:process.env.SIM_MOR_KNOBS||'default',...agg}));
