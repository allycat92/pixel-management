'use strict';
const assert=require('node:assert/strict');
const start=require('./seal_timing');
const report=()=>({notes:[]});
{
 const {G,s}=start(1),m=s.mercs[0],co=G.ownCompanies()[0];
 G.personalStory(m).loss={name:'A',id:50,p:'wheat'};
 assert.ok(G.chooseVow(m.id,'loss'));
 assert.ok(G.requestSaga('wheat','defense'));
 assert.ok(!G.requestSaga('wheat','defense'));
 assert.ok(G.dispatch(s.contracts[0].id,[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}]));
 assert.equal(m.journey.vow.stage,1);
 assert.ok(G.chooseVow(m.id,'loss',2));
 assert.ok(G.save()&&G.load());
 const x=G.state.mercs.find(x=>x.id===m.id);
 G.sagaReturn({province:'wheat'},true,[x],[],report());
 assert.equal(x.journey.endings[0].key,'loss');
 assert.equal(G.saga().marks.haven,1);
}
{
 const {G,s}=start(2),[m,x]=s.mercs;
 const it=G.makeItem('sword',3),c={province:'wheat',war:true},r=report();
 m.equip.weapon=it;
 G.addRel(m,x,80);
 G.equipmentRecord(m,{kills:3},c,true,{defeatedGenerals:['A','B'],notes:[]});
 assert.equal(it.deeds.legend,'marshal');
 assert.ok(G.loseRelic(m,c,r));
 G.serviceBook(m).lastField=c.province;
 G.archiveCareer(m,'전사');G.removeMerc(m,'test');
 assert.equal(x.journey.loss.id,m.id);
 G.sagaReturn(c,true,[x],[m],r);
 assert.ok(!s.inventory.includes(it));
 assert.ok(G.save()&&G.load());
 const y=G.state.mercs.find(a=>a.id===x.id);
 G.sagaReturn(c,true,[y],[],r);
 assert.equal(G.state.inventory.filter(a=>a.id===it.id).length,1);
 G.equip(y.id,it.id);G.equipmentRecord(y,{kills:1},c,true,r);
 assert.equal(G.saga().marks.forge,3);
 assert.ok(G.adoptLaw('forge'));
 G.passLaws('same year');assert.equal(G.saga().laws[0].rank,1);
 G.state.day++;G.passLaws('successor');
 const u={st:{atk:100,hp:100}};G.sagaUnit(y,u,c);
 assert.equal(u.st.atk,109);
 G.unequip(y.id,'weapon');
 const item=G.state.inventory.find(a=>a.id===it.id);
 const o=G.relicOffer(item,'rival');
 assert.ok(G.sellLegend(item.id,'rival',o.name,o.price));
 assert.ok(!G.sellLegend(item.id,'rival',o.name,o.price));
}
{
 const {G,s}=start(3),[m,x]=s.mercs;
 const c={province:'wheat',type:'hunt',boss:true},r=report();
 s.birthYears[m.id]=s.day-40;
 m.journey.endings=[{key:'flag',p:c.province}];
 assert.ok(G.retire(m.id));
 s.day++;G.alumniYear();
 const n=s.rivalry.teams.length;
 assert.ok(G.acceptLetter(m.id));
 G.sagaReturn(c,true,s.mercs,[],r);
 G.sagaReturn(c,true,s.mercs,[],r);
 assert.equal(s.rivalry.teams.length,n+1);
 assert.equal(s.rivalry.teams.at(-1).formerChief,m.id);
 assert.equal(G.saga().letters.length,0);
 G.rivalSagaYear();
 const b=G.saga().bid;
 assert.ok(G.bidAction('joint'));
 assert.ok(!G.bidAction('contest'));
 const u={st:{atk:100,hp:100}};
 G.sagaUnit(x,u,{province:b.p});assert.equal(u.st.hp,105);
 G.sagaReturn({province:b.p},true,[x],[],r);
 assert.ok(b.done);
 assert.ok(G.save()&&G.load());
 assert.equal(G.saga().marks.accord,2);
}
{
 const {G,s}=start(4),[m,x]=s.mercs;
 const c={province:'wheat',type:'escort',war:true,boss:true,ruin:true,cat:'monster',reunionGuild:'Old'};
 m.equip.weapon=G.makeItem('sword',3);m.equip.weapon.lineage=[{id:99,name:'test'}];
 for(const key of Object.keys(G.vows)){
   for(const route of [2,4]){
     const j=G.personalStory(m);
     j.vow={key,p:c.province,stage:0,id:x.id,name:key==='exile'?'Old':x.name};
     G.sagaReturn(c,false,[m,x],[],report());assert.equal(j.vow.stage,0);
     G.sagaReturn(c,true,[m,x],[],report());assert.equal(j.vow.stage,1);
     assert.ok(G.chooseVow(m.id,key,route));
     G.sagaReturn(c,true,key==='envy'&&route===4?[m]:[m,x],[],report());
     assert.equal(j.vow,undefined,key);
   }
 }
 assert.equal(m.journey.endings.length,28);
 for(const key of Object.keys(G.alumniPaths)){
   const a={memberId:99,name:'test',age:60,day:1,afterLife:{key,p:c.province}};
   s.alumni=[a];s.day++;G.alumniYear();
   assert.ok(G.acceptLetter(a.memberId));
   for(let i=0;i<2;i++)G.sagaReturn(c,true,[m,x],[],report());
   assert.ok(a.afterLife.done,key);
 }
}
{
 const {G,s}=start(6,'noble'),m=s.mercs[0];
 s.birthYears[m.id]=s.day-40;
 assert.ok(G.retire(m.id));
 delete s.alumni[0].afterLife;
 assert.ok(G.save()&&G.load());
 assert.ok(G.state.alumni[0].afterLife);
 for(let i=0;i<10;i++)G.sagaMark('watch');
 assert.ok(G.adoptLaw('watch'));
 assert.ok(G.nameDirectorHeir('family'));
 G.state.day+=10;G.refreshDirector(G.director());
 assert.ok(G.handoverDirector('family'));
 assert.equal(G.saga().laws[0].rank,2);
}
console.log('Guild saga passed: dispatch, 28 endings, 8 careers, lost gear, rivals, traditions and saves');
