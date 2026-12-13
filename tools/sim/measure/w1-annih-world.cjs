const bot = require(require('path').join(__dirname,'..','bot.js')); const vm=require('vm'); const WK=process.env.WK||'';
const [n, days, seed0, resolve] = [+process.argv[2]||12, +process.argv[3]||400, +process.argv[4]||1, process.argv[5]||'roll'];
const out=[];
for (let i=0;i<n;i++){
  const rec={seed:seed0+i, snaps:{}, maxShare:{}, cornered:{}, wait:null, ready:null, cal:null, wars:[]};
  const r = bot.run(seed0+i, days, 'all', { resolve, onStart(G,ctx){ if(WK) vm.runInContext('Object.assign(HEGEMON_WAR,'+WK+')',ctx); }, onDay(G){
    const s=G.state; const d=s.day;
    if (d%20===0){ const c={}; for (const p of Object.keys(s.provinces||{})){} 
      ['crown','church','north','cities','elves','clans'].forEach(f=>{c[f]=G.provincesOf(f).length;}); rec.snaps[d]=c; }
    if (!rec.wait && s.sealWait) rec.wait=[s.sealWait.day, s.sealWait.by];
    if (!rec.ready && s.sealReady) rec.ready=s.sealReady.day;
    if (!rec.cal && s.calamity) rec.cal=[s.calamityDay, s.calamity];
    rec.annihs=(s.annihs||[]).map(a=>({f:a.f,r:a.r,day:a.day,n:a.n,end:a.end,endDay:a.endDay,side:a.side.length}));
    for (const [f,c] of Object.entries(s.cornered||{})) if (c.done && !rec.cornered[f]) rec.cornered[f]=c.done;
  }});
  rec.over=r.over; rec.day=r.day; rec.rank=r.rank; rec.rankAt=r.rankAt;
  out.push(rec);
}
console.log(JSON.stringify(out));
