'use strict';
// Read-only instrumentation around the live UI; no game functions/fixtures are patched.
const fs=require('node:fs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function install(p){
 await p.addInitScript(()=>{
  window.q78Draw={canvas:null,lines:[],start:0};
  const proto=CanvasRenderingContext2D.prototype, fill=proto.fillText, clear=proto.clearRect, fillRect=proto.fillRect;
  proto.clearRect=function(...a){if(this.canvas.classList?.contains('sym')){q78Draw.canvas=this.canvas;q78Draw.lines=[];}return clear.apply(this,a);};
  proto.fillRect=function(...a){if(this.canvas.classList?.contains('sym')&&a[0]===0&&a[1]===0&&a[2]===640&&a[3]===360){q78Draw.canvas=this.canvas;q78Draw.lines=[];}return fillRect.apply(this,a);};
  proto.fillText=function(t,x,y,...a){
   if(this.canvas.classList?.contains('sym')){
    if(q78Draw.canvas!==this.canvas){q78Draw.canvas=this.canvas;q78Draw.lines=[];}
    const m=this.getTransform(),px=x*m.a+y*m.c+m.e,py=x*m.b+y*m.d+m.f;
    if(q78Draw.lines.length>250)q78Draw.lines.splice(0,150);
    q78Draw.lines.push({t:String(t),x:Math.round(px),y:Math.round(py),style:String(this.fillStyle),font:this.font,w:Math.round(this.measureText(t).width*m.a)});
   }
   return fill.call(this,t,x,y,...a);
  };
  let j=0;
  setInterval(()=>{
   const pane=document.querySelector('#modal:not(.hidden) .battle'),c=pane?.querySelector('.battle-canvas.sym'),s=typeof Battle==='undefined'?null:Battle.last();
   if(!pane||!c||!s||getComputedStyle(c).display==='none'||!s.t)return;
   if(window.q78Live?.s!==s){if(window.q78Live)(window.q78Archive??={})[q78Live.id]=q78Live.frames;window.q78Live={s,id:++j,frames:[],start:performance.now()};}
   const l=q78Live,cut=pane.querySelector('.cutin.play'),rect=c.getBoundingClientRect(),w=c.width,h=c.height;
   const title=pane.querySelector('.battle-title')?.textContent||pane.querySelector('.battle-head')?.textContent;
   const text=q78Draw.canvas===c?q78Draw.lines.map(z=>({...z,x:Math.round(z.x*rect.width/w),y:Math.round(z.y*rect.height/h),w:Math.round(z.w*rect.width/w)})):[];
   const d=pane.querySelector('.battle-danger'),dr=d?.getBoundingClientRect();
   const units=s.units.map((u,i)=>({i,k:u.side,n:u.named||u.mon||u.look?.cls||'',hp:100*u.hp/u.maxHp,kind:u.g.kind,downAt:u.downAt??null,recruit:!!u.recruit,betray:!!u.g.betray,x:+u.x.toFixed(2),y:+u.y.toFixed(2),c:u.cap||u.capKey||u.look?.cap||u.captain||'',a:!!u.aide,b:!!u.boss,hero:u.hero||u.look?.hero||'',king:u.king,f:!!u.fled,g:u.g.id,summon:!!u.summon,alive:!!u.alive,r:!!u.g.routed,taken:u.taken??null}));
   l.frames.push({ms:Math.round(performance.now()-l.start),t:+s.t.toFixed(2),title,units,text,danger:d?.innerText??null,dangerItems:[...pane.querySelectorAll('.bd-item')].map(e=>e.innerText),dangerOverlap:!!dr&&dr.top<rect.bottom&&dr.bottom>rect.top,dangerClipped:!!d&&d.scrollWidth>d.clientWidth,speed:pane.querySelector('.modal-actions button')?.textContent,roster:pane.querySelector('.battle-roster')?.innerText,ticker:pane.querySelector('.battle-ticker')?.innerText,cut:cut&&Number(getComputedStyle(cut).opacity)>.05?cut.innerText:null,end:s.end,winner:s.winner??null});
  },125);
 });
}
function observer(p,out,click,append){
 const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 async function shot(name){try{await p.screenshot({path:out+'/'+name+'.jpg',type:'jpeg',quality:72,timeout:2800});}catch(e){append('shot-errors',{name,error:String(e).split('\n')[0]});}}
 async function controls(){
  return p.evaluate(()=>{
   const b=document.querySelector('#modal .battle'),scope=document.querySelector('#modal .modal-body');if(!b)return null;
   const box=e=>{const x=e.getBoundingClientRect();return {x:+x.x.toFixed(1),y:+x.y.toFixed(1),w:+x.width.toFixed(1),h:+x.height.toFixed(1)};};
   return {canvas:box(b.querySelector('.battle-canvas.sym')),body:box(scope),bodyScroll:scope.scrollHeight,legend:b.querySelector('summary')?.innerText,controls:[...b.querySelectorAll('button,summary')].map(e=>({label:e.innerText,box:box(e),title:e.title})),viewport:[innerWidth,innerHeight],scrollWidth:document.documentElement.scrollWidth};
  });
 }
 async function battle(id){
  const began=Date.now();
  await p.waitForFunction(()=>document.querySelector('#modal .battle')&&Battle.last()?.t>0&&window.q78Live?.s===Battle.last(),null,{timeout:10000});
  const start=await p.evaluate(()=>({id:q78Live.id,name:q78Live.frames[0].title,units:q78Live.frames[0].units,speed:q78Live.frames[0].speed,groups:Battle.last().groups.map(g=>({id:g.id,side:g.side,name:g.name,n:g.units.length})),seed:Game.state.reportSlot?.item?.battle?.spec?.seed??null}));
  if(start.speed!=='속도 ×1')throw Error('Not ×1: '+start.speed);
  append('battles',{id,start,controls:await controls(),day:await p.evaluate(()=>Game.state.day)});
  const slot=()=>p.evaluate(()=>{const l=window.q78Live;return {id:l?.id,t:l?.s.t,open:!!document.querySelector('#modal:not(.hidden) .battle'),root:document.querySelector('#modal .gather-title')?.textContent??null};});
  let seq=0,next=0, nextIn=0, extra=new Set();
  while(Date.now()-began<125000){
   const s=await p.evaluate(()=>{const l=window.q78Live,f=l?.frames.at(-1);return {id:l?.id,t:l?.s.t,open:!!document.querySelector('#modal:not(.hidden) .battle'),f};});
   if(!s.open||s.id!==start.id)break;
   if(s.f){
    const ms=s.f.ms;
    if(ms>=next){await shot(id+'-wall-'+String(Math.floor(next/1000)).padStart(3,'0'));next+=5000;}
    if(s.t>=nextIn){await shot(id+'-clock-'+String(nextIn).padStart(3,'0'));nextIn+=5;}
    for(const [k,ok] of [['3sec',s.t>=2.45],['low',s.f.units.some(u=>u.k===0&&u.alive&&u.hp<=30)],['ult',!!s.f.cut],['fall',s.f.units.some(u=>u.k===0&&!u.alive)],['end',s.f.winner!==null]]){
     if(ok&&!extra.has(k)){extra.add(k);await shot(id+'-'+k);}
    }
   }
   seq++;await delay(160);
  }
  // New battle can replace the live object after a duel; its previous frames are archived by the page probe.
  const frames=await p.evaluate(n=>window.q78Live?.id===n?q78Live.frames:(window.q78Archive?.[n]||[]),start.id);
  fs.appendFileSync(out+'/frames.jsonl',frames.map(f=>JSON.stringify({id,...f})).join('\n')+(frames.length?'\n':''));
  const e=await slot();append('battle-end',{id,frames:frames.length,t:frames.at(-1)?.t,spent:Date.now()-began,finished:(!e.open||e.id!==start.id),root:e.root});
  if(Date.now()-began>=125000)throw Error('Battle timed out');
  return start;
 }
 async function result(id){
  const x=await body.evaluate(e=>({text:e.innerText,meta:(()=>{const r=Game.state.reportSlot?.item;return r?{outcome:r.outcome,title:r.quest?.title,notes:r.notes,cas:r.casualties,record:r.battle?{t:r.battle.t,hash:r.battle.hash,end:r.battle.end,winner:r.battle.winner,ults:r.battle.ults}:null,final:r.final?{cal:r.final.cal,joined:r.final.joined,duels:r.final.duels.map(d=>({slot:d.slot,hash:d.hash,end:d.end,winner:d.winner,t:d.t})),raid:r.final.raid?{hash:r.final.raid.hash,t:r.final.raid.t,winner:r.final.raid.winner,end:r.final.raid.end}:null}:null}:null})()}));
  append('results',{id,...x});await shot(id+'-result');return x;
 }
 return {battle,result,shot,controls};
}
module.exports={install,observer};
