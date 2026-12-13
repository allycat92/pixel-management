'use strict';
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path');
const dir=process.argv[2],out=process.argv[3];
const finals={},scores={},reports={};
const want=['hero','cap','whisper','other'];
for(const file of fs.readdirSync(dir).filter(x=>x.endsWith('.json.gz'))){
 const a=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(dir,file))));
 for (const {r} of a.rows){
  if(r.final){
   const f=r.final, cal=f.cal;
   const key=[cal, f.raid?'raid':'noRaid',f.joined.length?'joined':'alone'].join('-');
   if(!finals[key])finals[key]={file,r};
   scores[key]=(scores[key]||0)+1;
  }else{
   const q=r.quest,kind=q.story?'hero':q.capStory?'cap':q.tbRecruit?'whisper':'other';
   const key=kind+'-'+r.outcome;
   if(!reports[key])reports[key]={file,r};
  }
 }
}
fs.writeFileSync(out,JSON.stringify({finals,reports,scores}));console.log(scores,Object.keys(reports));
if(process.argv[4]){
 const v={};for(const [k,cell] of Object.entries(finals))for(const offset of [1,2]){
  const copy=structuredClone(cell);copy.r.quest.id+=offset;
  v[k+'-quote+'+offset]=copy; // replay specs and hashes are unchanged; ID selects the quote only
 }
 fs.writeFileSync(process.argv[4],JSON.stringify({finals:v,reports:{}}));
}
if(process.argv[5]&&finals['demons-raid-alone']){
 const d=structuredClone(finals['demons-raid-alone']);
 Object.assign(d.r.final,{raid:null,duels:[],skipped:[],joined:[],free:[]});d.r.outcome='disaster';
 fs.writeFileSync(process.argv[5],JSON.stringify({reports:{},finals:{'fixture-gather-no-raid':d}}));
}
