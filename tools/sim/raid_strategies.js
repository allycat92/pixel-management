'use strict';
// Central formation holds the front. Both wings adapt to each boss phase.
const lanes={screen:['rotate','screen','screen'],scatter:['rotate','scatter','scatter'],rotate:['rotate','rotate','screen']};
function phaseKeys(G,enemy){
 const counter=sk=>sk.siphon||sk.block?'screen':sk.evade||sk.aim==='cluster'?'scatter':'rotate';
 return [G.raidPatterns[enemy].skill,...G.raidPhases[enemy].map(p=>p.skill)].map(counter);
}
module.exports={lanes,phaseKeys};
