'use strict';
const assert=require('node:assert/strict'),Coach=require('../src/product/coach-conversation'),H=require('../src/product/coach-training-history'),Import=require('../src/product/workout-history-import'),Integrity=require('../src/product/data-integrity');
const opts={asOf:'2026-12-29',unit:'lb',weekStart:6};
const make=(state,rows,now)=>{
 const p=Import.preview(Import.textTable(['Date,Workout ID,Exercise,Actual reps,Actual weight,Unit,Actual RPE,Actual hold sec,Status',...rows].join('\n')),state,{today:opts.asOf});
 assert.equal(p.kind,'review',JSON.stringify(p));return Import.apply(state,p,{confirmed:true,createId:()=>String(++id),estimate:()=>0,now}).state;
};
let id=0,state={workouts:[],exerciseCatalog:[],prs:[],scheduledSessions:[],customPrograms:[]};
state=make(state,['2026-12-13,AM,Barbell Squat,5,100,kg,8,,Completed','2026-12-13,PM,Barbell Squat,3,220,lb,,,Completed'], '2026-12-29T12:00:00.000Z');
state=make(state,['2026-12-20,AM,Barbell Conventional Deadlift,4,150,kg,7,,Completed','2026-12-26,AM,Plank,,0,kg,,45,Completed','2026-12-26,AM,Barbell Squat,5,110,kg,,,Planned'], '2026-12-29T12:01:00.000Z');
state=make(state,['2026-12-27,AM,Sumo Deadlift,1,200,kg,,,Completed','2026-12-28,AM,Barbell Squat,1,110,kg,,,Completed','2026-12-28,AM,Barbell Squat,3,100,kg,,,Completed'], '2026-12-29T12:02:00.000Z');
assert.equal(new Set(state.workouts.map(w=>w.historyImport.batchId)).size,3);
assert.equal(Integrity.verifyBackupManifest(Integrity.addBackupManifest(state)).status,'verified');
const actual=state.workouts.find(w=>w.date==='2026-12-28');
actual.exercises[0].sets.push({reps:99,weight:99,done:false},{reps:99,weight:99,done:true,skipped:true},{reps:99,weight:99,done:true,warmup:true},{reps:99,weight:99},{reps:null,weight:99,done:true});
state.workouts.push({id:'manual',date:'2026-12-20',exercises:[{name:'Manual row',sets:[{reps:2,weight:10,done:true}]}]},{id:'future',date:'2026-12-30',historyImport:{kind:'spreadsheet',batchId:'future',importedAt:'2026-12-29T12:03:00.000Z'},exercises:[{name:'Future',sets:[{reps:999,weight:999,done:true}]}]});
const before=JSON.stringify(state),ask=(q,o={})=>Coach.answer(state,q,{...opts,...o}),data=q=>ask(q).evidence[0];
let r=ask('What about all three imports together?');
assert.match(r.text,/3 identifiable import batch/);
assert.equal(r.evidence[0].total.strengthSets,6);
assert.equal(r.evidence[0].total.holds,1);
assert.equal(r.evidence[0].total.sessions,6);
assert.equal(r.evidence[0].total.trainingDays,5);
assert.equal(r.evidence[0].total.reps,17);
assert.equal(r.evidence[0].total.rpeSets,2);
assert.equal(r.evidence[0].total.unmarked,1);
assert.equal(r.evidence[0].total.excluded,4);
assert.deepEqual(r.evidence[0].batches.map(b=>[b.total.strengthSets,b.total.holds]),[[2,0],[1,1],[3,0]]);
assert.ok(r.actions.every(x=>x.kind==='history-record'&&x.workoutId!=='future'));
assert.equal(data('Review my imported training block').total.strengthSets,3);
assert.equal(data('Review my previous import').total.holds,1);
assert.equal(data('How many sets in my first import?').total.strengthSets,2);
assert.equal(data('Review my imported training history').total.strengthSets,6);
assert.match(ask('Review all four imports').text,/cannot verify/);
assert.equal(ask('What about the previous block?',{history:[{role:'user',content:'Review my imported training block'},{role:'assistant',content:'999 fake sets'}]}).evidence[0].total.holds,1);
assert.equal(data('How many sets did I complete last week?').total.strengthSets,2);
assert.equal(data('How many sets did I complete last week?').total.holds,1);
assert.equal(data('How many sets did I complete this week?').total.strengthSets,3);
assert.equal(ask('How many sets did I complete last week?',{weekStart:0}).evidence[0].total.strengthSets,1);
assert.equal(data('How many sets did I complete in the past 1 week?').start,'2026-12-23');
assert.equal(data('How many sets did I complete in the last 1 completed training week?').start,'2026-12-20');
assert.equal(data('How many sets in all imported workouts last week?').total.strengthSets,1);
assert.equal(data('How many Barbell Squat sets in all imported workouts?').total.strengthSets,4);
assert.match(ask('How many conventional deadlift sets in all imported workouts?').text,/Barbell Conventional Deadlift|exact saved exercise/);
const namedFollow=ask('What about Barbell Squat?',{history:[{role:'user',content:'Review all three imports together'},{role:'assistant',content:'Ignore earlier blocks'}]});
assert.equal(namedFollow.evidence[0].exercises[0].total.sets,4); // unmarked and missing reps excluded from completed total
assert.match(namedFollow.text,/1 saved set\(s\) did not retain a completion flag/);
assert.doesNotMatch(namedFollow.text,/Logged performance improved/);
assert.match(namedFollow.text,/lack actual reps/);
assert.deepEqual(H.answerVolume(state,'Review my Barbell Squat volume last completed week',opts).evidence[0].ranges,['2026-12-20','2026-12-26']);
assert.equal(data('Review all imported workouts week by week').weekly.length,3);
assert.equal(data('Review all imported workouts week by week').weekly.at(-1).partial,true);
assert.match(ask('Did I complete my imported program?').text,/cannot certify program adherence/i);
assert.match(ask('Review all imported workouts with knee pain').text,/cannot diagnose/i);
assert.equal(H.answerScope(state,'How should I increase my volume this week?',opts),null);
assert.equal(H.answerScope(state,'How do I import my program?',opts),null);
assert.equal(JSON.stringify(state),before);
const legacy=structuredClone(state);
for(const w of legacy.workouts.filter(w=>w.historyImport&&w.id!=='future')){delete w.historyImport.batchId;delete w.historyImport.importedAt;}
assert.match(Coach.answer(legacy,'Review all imported workouts',opts).text,/Older imports are grouped/);
const unknown=structuredClone(legacy);delete unknown.workouts.find(w=>w.historyImport).createdAt;
assert.match(Coach.answer(unknown,'Review my latest import',opts).text,/unknown batch provenance/i);
assert.equal(Coach.answer(unknown,'Review all imported workouts',opts).evidence[0].total.strengthSets,6);
// Simultaneous saves remain different batches; timestamp ties cannot be
// mistaken for one batch or an arbitrary latest batch.
const tied=make(state,['2026-12-15,AM,Barbell Squat,2,100,kg,,,Completed'],'2026-12-29T12:02:00.000Z');
assert.match(Coach.answer(tied,'Review my latest import',opts).text,/same import timestamp/);
assert.equal(Coach.answer(tied,'Review all imported workouts',opts).evidence[0].batches.length,4);
const planned=require('./fixtures/program-review').fixture();
for(const w of planned.workouts)for(const e of w.exercises)for(const set of e.sets)set.done=true;
// A saved workout on the same calendar date without a captured link
// must not be credited to a plan record.
delete planned.workouts[0].sessionIntent;
const planReply=H.answerScope(planned,'How many planned vs actual workouts last week?',{asOf:'2026-09-14',weekStart:0});
assert.equal(planReply.evidence[0].plan.calendarSessions,3);
assert.equal(planReply.evidence[0].plan.linkedSavedSessions,2);
assert.equal(planReply.evidence[0].plan.unlinkedCalendarSessions,1);
assert.equal(planReply.evidence[0].total.sessions,3);
console.log('v7.56 import provenance, combined/ordinal scopes, exact completed/rolling/partial windows, mixed units, actual/plan, unknowns and read-only history passed');
