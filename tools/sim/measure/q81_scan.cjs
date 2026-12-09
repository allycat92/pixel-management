'use strict';
const fs=require('node:fs');
module.exports=async function scan(p,label,out){
 await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
 const result=await p.evaluate(()=>{
  const body=document.querySelector('#modal:not(.hidden) .modal-body'),scope=body||document.getElementById('app');
  const issues=[],loose=[];
  const vis=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return (b.width>0.5||e.scrollWidth>2)&&b.height>0.5&&s.visibility==='visible'&&!e.closest('[hidden],.hidden,.sr-only,[aria-hidden="true"]')&&!(e.closest('details:not([open])')&&!e.closest('summary'));};
  const simple=e=>{if(e.id)return '#'+CSS.escape(e.id);return e.localName+[...e.classList].filter(c=>!['active','ready','good','bad','small','muted','open','primary','danger'].includes(c)).slice(0,2).map(c=>'.'+CSS.escape(c)).join('');};
  const describe=e=>{let x=e,parts=[];for(let i=0;x&&i<4;i++,x=x.parentElement){parts.unshift(simple(x));if(x.id)break;}return parts.join(' > ');};
  const current=(e)=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>+v.toFixed(1));};
  const label=e=>(e.innerText||e.getAttribute('aria-label')||e.getAttribute('title')||'').trim().replace(/\s+/g,' ').slice(0,160);
  const add=(kind,e,detail,score)=>{issues.push({kind,sel:describe(e),text:label(e),rect:current(e),detail,score});};
  let inspected=0;
  for(const e of scope.querySelectorAll('*')){
   if(e.namespaceURI!=='http://www.w3.org/1999/xhtml'||!vis(e)||['CANVAS','IMG','SCRIPT','INPUT','OPTION','SELECT','BR','HR','VIDEO'].includes(e.tagName))continue;
   const r=e.getBoundingClientRect(),s=getComputedStyle(e);inspected++;
   const nodes=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim().length>=2);
   const txt=nodes.map(n=>n.textContent.trim()).join(' ');
   const protect=e.closest('.tabs,.map-wrap,.map-viewport,.battle-roster,.ticker');
   if(txt&&r.width<40.01&&s.display!=='contents'&&!protect){
    const lines=new Set();
    for(const n of nodes){const rg=document.createRange();rg.selectNodeContents(n);for(const b of rg.getClientRects())if(b.width>1)lines.add(Math.round(b.top/3)*3);}
    if(lines.size>2)add('narrow-wrap',e,{lines:lines.size,display:s.display,ws:s.whiteSpace,ob:s.overflowWrap,parent:e.parentElement&&describe(e.parentElement)},100+lines.size);
   }
   if(e.scrollWidth-e.clientWidth>2&&txt&&s.textOverflow!=='ellipsis'&&!['auto','scroll'].includes(s.overflowX)&&!protect)
    add(['hidden','clip'].includes(s.overflowX)?'text-clipped':'text-overflow',e,{client:e.clientWidth,scroll:e.scrollWidth,overflow:s.overflowX},70+Math.min(25,e.scrollWidth-e.clientWidth));
   const pp=e.parentElement;
   if(pp&&txt&&!protect&&!['absolute','fixed','sticky'].includes(s.position)&&r.width>0){
    const pr=pp.getBoundingClientRect(),ps=getComputedStyle(pp);
    if(pr.width>8&&ps.display!=='inline'&&!['auto','scroll'].includes(ps.overflowX)){
     const spill=Math.max(pr.left-r.left,r.right-pr.right);
     if(spill>3)add('parent-escape',e,{spill:+spill.toFixed(1),parent:describe(pp),parentWidth:+pr.width.toFixed(1),pOverflow:ps.overflowX},45+Math.min(30,spill));
     const y=Math.max(pr.top-r.top,r.bottom-pr.bottom);
     if(pr.height>3&&y>3&&['hidden','clip'].includes(ps.overflowY))add('parent-vertical-clip',e,{spill:+y.toFixed(1),parent:describe(pp),parentHeight:+pr.height.toFixed(1)},75+Math.min(20,y));
    }
   }
  }
  const buttons=[...scope.querySelectorAll('button,[role=button],a[href],summary,[role=radio]')].filter(e=>vis(e)&&!e.closest('.tabs')&&!e.disabled);
  const seen=[];
  for(const e of buttons){
   const a=e.getBoundingClientRect();
   for(const [d,b] of seen){
    if(a.top>=b.bottom||b.top>=a.bottom||d.contains(e)||e.contains(d)||e.closest('.topbar')!==d.closest('.topbar'))continue;
    const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
    if(w>3&&h>3)add('button-overlap',e,{other:describe(d),otherText:label(d),w:+w.toFixed(1),h:+h.toFixed(1)},95+w*h/(Math.max(1,a.width*a.height))*20);
   }
   seen.push([e,a]);
  }
  const ordered=issues.sort((a,b)=>b.score-a.score);
  const itemRows=[...scope.querySelectorAll('.item-row')].map(e=>{
   const n=e.querySelector('.item-name'),desc=n?.nextElementSibling;
   return n?{name:n.innerText.replace(/\s+/g,' ').trim(),sel:describe(n),nameBox:current(n),descriptionBox:desc?current(desc):null,rowBox:current(e),
     controls:[...e.querySelectorAll('button')].map(b=>[label(b),...current(b)]),layout:[getComputedStyle(e).display,getComputedStyle(e).flexWrap]}:null;
  }).filter(Boolean);
  const bracket=[...scope.querySelectorAll('.kb-row.solo .kb-name')].map(e=>{const row=e.closest('.kb-row'),tail=row.querySelector('.kb-tail'),portrait=row.querySelector('.king-face,.mini');const cols=getComputedStyle(row).gridTemplateColumns;
   return {name:label(e),nameBox:current(e),tail:tail&&[label(tail),current(tail)],portrait:portrait&&current(portrait),cols};});
  const picks=[...scope.querySelectorAll('.dispatch .pick')].map(e=>{const grow=e.querySelector('.grow'),power=e.querySelector('.power'),reward=e.querySelector('.pick-pct,.forecast,.preview-loss');return {name:label(grow||e),box:current(e),grow:grow&&current(grow),power:power&&current(power),reward:reward&&current(reward),parts:[...e.children].map(k=>[simple(k),label(k),current(k)])};});
  return {picks,bracket,viewport:[innerWidth,innerHeight],scroll:document.documentElement.scrollWidth,itemRows,modal:!!body,inspected,total:issues.length,issues:ordered.slice(0,90),head:label(scope.querySelector('h1,h2,.battle-title,.report-head')||scope).slice(0,100)};
 });
 fs.appendFileSync(out+'/scans.jsonl',JSON.stringify({label,...result})+'\n');
 if(result.issues.length&&p.viewportSize().width<420){
  const captured=new Set();
  for(const issue of result.issues.slice(0,15)){
   if(captured.size>=2||captured.has(issue.kind)||issue.score<76||!issue.text)continue;
   const l=p.locator(issue.sel).filter({hasText:issue.text.slice(0,24)}).first();
   if(await l.count()){
    try{await l.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));await p.screenshot({path:out+'/'+label+'-'+issue.kind+'.jpg',type:'jpeg',quality:67,timeout:4000});captured.add(issue.kind);}
    catch(e){fs.appendFileSync(out+'/candidates.jsonl',JSON.stringify({label,issue,error:String(e).slice(0,180)})+'\n');}
   }
  }
 }
 return result;
};
