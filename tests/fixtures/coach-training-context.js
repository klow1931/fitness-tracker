'use strict';
// Synthetic long-history transition, no athlete data.
const Core=require('../../src/core/loadnote-core'),R=require('../../src/product/decision-readiness'),B=require('../../src/product/program-builder'),C=require('../../src/product/custom-program'),S=require('../../src/product/schedule');
const names=['Competition Squat','Competition Bench','Competition Sumo Deadlift'];
const catalog=names.map((name,i)=>({name,id:'context-lift-'+i,aliases:[]}));
const stamp=(day,h=8)=>day+'T'+String(h).padStart(2,'0')+':00:00.000Z';
function base(){
 let roles=[];['squat','bench','deadlift'].forEach((lift,i)=>roles=R.upsert(roles,{exerciseId:catalog[i].id,role:'competition',competitionLift:lift},{now:stamp('2026-09-01'),id:lift}));
 return Core.normalizeState({unit:'kg',exerciseCatalog:catalog,exerciseRoles:roles});
}
function builder(state,{id,start,structure}){
 const cfg={version:1,name:id==='current-strength'?'Current strength block':'Return block',structure,startDate:start,days:structure==='strength'?[1,2,4,5]:[1,3,5],sets:3,sessionMinutes:75,equipmentConfirmed:true,incrementKg:2.5,lifts:Object.fromEntries(['squat','bench','deadlift'].map((lift,i)=>[lift,{name:names[i],exerciseId:catalog[i].id,trainingMaxKg:[115,80,140][i]}]))};
 const opts={id,asOf:start,now:stamp(start)};
 state=B.save(state,B.prepare(state,cfg,opts),{confirmed:true,by:'athlete'},opts);
 return B.schedule(state,id,{...opts,now:stamp(start,9)});
}
function log(state,filter){
 for(const r of S.list(state.scheduledSessions).filter(filter)){
  const p=structuredClone(r.prescription);
  state.workouts.push({id:'log:'+r.id,date:r.date,createdAt:stamp(r.date,18),updatedAt:stamp(r.date,18),sessionIntent:{prescription:p,schedule:{id:r.id,revisionAt:r.revisionAt},role:r.role,deviationReason:'none',version:1},exercises:p.plannedExercises.map(e=>({...e,sets:e.sets.map(s=>({reps:s.reps,weight:s.weight,rpe:s.targetRpe+.5,done:true}))}))});
 }
 return state;
}
function transition(){
 let s=base();const rows=[1,2].map(week=>({week,day:'Tuesday',exercise:names[0],sets:2,reps:5,weight:70,rpe:7,type:'strength'}));
 s=C.save(s,C.build(s,{name:'Old personal program',weeks:2,startDate:'2026-09-14',unit:'kg',rows}),{id:'old-personal',confirmed:true,now:stamp('2026-09-10')});
 s=C.schedule(s,'old-personal',{now:stamp('2026-09-11')});
 s=builder(s,{id:'current-strength',start:'2026-10-05',structure:'strength'});
 return log(s,r=>r.id.startsWith('builder:current-strength:')&&r.date>='2026-10-12'&&r.date<='2026-10-18');
}
function finalBlock(){
 const s=builder(base(),{id:'return-final',start:'2026-11-30',structure:'return'});
 return log(s,r=>r.id.startsWith('builder:return-final:'));
}
module.exports={transition,finalBlock,catalog,stamp};
