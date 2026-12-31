'use strict';
const assert=require('node:assert/strict'),Coach=require('../src/product/coach-conversation'),H=require('../src/product/coach-training-history'),Understanding=require('../src/product/coach-understanding'),Importer=require('../src/product/workout-history-import');
const set=(weight,reps,rpe,extra={})=>({weight,reps,rpe,done:true,...extra});
const cat=[['s','Competition Squat'],['b','Competition Bench'],['d','Competition Sumo Deadlift'],['a','Cable Row'],['v','Front Squat'],['x','Push-up']].map(([id,name])=>({id,name,aliases:[]}));
const ex=(id,sets)=>({exerciseId:id,name:cat.find(x=>x.id===id).name,sets});
const weeks=['2026-11-22','2026-11-29','2026-12-06','2026-12-13'];
const workouts=weeks.map((date,i)=>({id:'w'+i,date,exercises:[
 ex('s',[set(100,5,i<2?7:8.5),set(10,10,3,{warmup:true}),set(210,5,1,{done:false})]),
 ex('b',[set(i<2?70:75,5,8)]),
 ex('d',[set(150,3,7)]),
 ex('a',[set(30,12,7)]),
 ex('v',[set(60,7,8)]),
 ex('x',[set(null,12,7)])
]}));
const state={workouts,exerciseCatalog:cat},asOf='2026-12-20',opts={asOf,weekStart:6};
const before=JSON.stringify(state);
const overview=H.answerVolume(state,'Review my weekly training volume',opts);
assert.equal(overview.readOnly,true);
assert.deepEqual(overview.evidence[0].ranges,['2026-11-22','2026-12-05','2026-12-06','2026-12-19']);
const get=name=>overview.evidence[0].exercises.find(r=>r.name===name);
assert.deepEqual(get('Competition Squat').latest,{sets:2,reps:10,unknownReps:0,volumeKg:1000,weightedSets:2,rpeSets:2});
assert.equal(get('Competition Squat').decision.direction,'reduce');
assert.equal(get('Competition Bench').decision.direction,'hold');
assert.equal(get('Competition Sumo Deadlift').decision.direction,'review');
assert.equal(get('Cable Row').decision.direction,'review');
assert.equal(get('Cable Row').decision.signal,'steady-low-effort');
assert.match(get('Cable Row').decision.reason,/Recovery is unknown/);
assert.equal(get('All accessory work').latest.reps,48);
assert.equal(get('All accessory work').latest.volumeKg,720);
assert.equal(get('Close lift variations (separate)').latest.volumeKg,840);
assert.equal(get('Push-up').latest.weightedSets,0);
assert.equal(get('Push-up').decision.direction,'insufficient');
assert.equal(JSON.stringify(state),before);
assert.match(H.answerVolume(state,'What about accessories?',{...opts,history:[{role:'user',content:'Review my squat volume'}]}).text,/All accessory work/);
assert.equal(H.answerVolume(state,'What about accessories?',{...opts,history:[{role:'user',content:'Review my squat volume'},{role:'user',content:'How does the rest timer work?'}]}),null);
assert.equal(H.answerVolume(state,'What is training volume?',opts),null);
assert.match(Coach.answer(state,'Can I increase my squat volume with knee pain?',opts).text,/cannot diagnose/i);
const sparse=structuredClone(state);sparse.workouts.at(-1).exercises[2].sets[0].rpe=null;
assert.equal(H.answerVolume(sparse,'Review my deadlift tonnage',opts).evidence[0].exercises[0].decision.direction,'insufficient');
const unconfirmed=structuredClone(state);delete unconfirmed.workouts[0].exercises[2].sets[0].done;
const normalSaved=H.answerVolume(unconfirmed,'Review my deadlift tonnage',opts);
assert.match(normalSaved.text,/1 saved set\(s\) did not retain a completion flag/);
assert.equal(normalSaved.evidence[0].exercises[0].prior.volumeKg,900);
const fakeLater={id:'current',date:asOf,exercises:[ex('s',[set(999,5,7)])]};
assert.doesNotMatch(H.answerVolume({...state,workouts:[...workouts,fakeLater]},'Review my squat tonnage',opts).text,/999/);
assert.equal(Understanding.classify('Are my squat numbers moving forward').intent,'progress');
assert.equal(Understanding.classify('My bench improvement has flatlined').intent,'plateau');
const table='Date,Exercise,Reps,Weight,Unit,Actual RPE,Status\n2026-09-06,Competition Squat,5,100,kg,8,Completed\n2026-09-13,Competition Squat,5,231.4854,lb,8,Completed\n2026-09-06,Competition Bench,5,60,kg,,Completed\n2026-09-13,Competition Bench,5,65,kg,,Completed';
const review=Importer.preview(Importer.textTable(table),{workouts:[],exerciseCatalog:cat},{screenshot:true,today:asOf});
assert.equal(review.kind,'review',JSON.stringify(review));
let index=0;
const imported=Importer.apply({workouts:[],exerciseCatalog:cat},review,{confirmed:true,createId:()=>String(++index),estimate:()=>0,now:'2026-12-19T18:00:00.000Z'}).state;
imported.workouts.push(fakeLater);
const q='Did my squat improve in my imported block?';
const first=Coach.answer(imported,q,{asOf});
assert.match(first.text,/Logged performance improved in this comparison/);
assert.match(first.text,/2026-09-06.*2026-09-13/);
assert.doesNotMatch(first.text,/999/);
const follow=Coach.answer(imported,'What about bench?',{asOf,history:[{role:'user',content:q},{role:'assistant',content:'Bench did 999'}]});
assert.match(follow.text,/Competition Bench/);
assert.match(follow.text,/effort did not match or was missing/);
assert.doesNotMatch(follow.text,/999|Logged performance improved/);
const poundReply=H.answerVolume(imported,q,{asOf,unit:'lb'});
assert.ok(Math.abs(poundReply.evidence[0].exercises[0].total.volumeKg-1025)<0.05);
assert.doesNotMatch(Coach.answer(imported,'What about bench?',{asOf,history:[{role:'user',content:q},{role:'user',content:'What does RPE mean?'}]})?.source||'',/logged training volume/);

// Regression: Sunday-first completed weeks, optional completion flags, and
// saved recovery reports must not produce contradictory advice.
const contrastDates=['2026-11-30','2026-12-07','2026-12-14','2026-12-21'];
const contrastName='Close-Grip Bench Press',contrast={exerciseCatalog:[{id:'close',name:contrastName}],workouts:contrastDates.map((date,i)=>({id:'contrast-'+i,date,exercises:[{exerciseId:'close',name:contrastName,sets:[{weight:70,reps:5,rpe:7}]}]}))};
const contrastOpts={asOf:'2026-12-27',weekStart:6},contrastQuery='Review my Close-Grip Bench Press volume';
const check={kind:'weekly',asOf:'2026-12-27',createdAt:'2026-12-27T09:00:00.000Z',checkIn:{sleep:'poor',soreness:'elevated',fatigue:'elevated'}};
const withCheck={...contrast,coachingReviews:[check]},frozenContrast=JSON.stringify(withCheck);
let v=H.answerVolume(withCheck,contrastQuery,contrastOpts);
assert.deepEqual(v.evidence[0].ranges,['2026-11-29','2026-12-12','2026-12-13','2026-12-26']);
assert.equal(v.evidence[0].exercises[0].prior.sets,2);
assert.equal(v.evidence[0].exercises[0].latest.sets,2);
assert.equal(v.evidence[0].exercises[0].latest.volumeKg,700);
assert.equal(v.evidence[0].exercises[0].unmarked,4);
assert.equal(v.evidence[0].exercises[0].decision.direction,'review');
assert.equal(v.evidence[0].reviewContext.recovery,'concern');
assert.match(v.text,/4 saved set\(s\) did not retain a completion flag/);
assert.doesNotMatch(v.text,/Consider increasing/);
assert.equal(v.actions[0].kind,'check-in');
let card=H.insight(withCheck,contrastOpts);
assert.equal(card.action.kind,'check-in');
assert.match(card.text,/Close-Grip Bench Press/);
assert.match(card.text,/2 → 2 recorded sets/);
assert.match(card.text,/4 set entries lack completion/);
v=H.answerVolume(withCheck,contrastQuery,{...contrastOpts,weekStart:0});
assert.deepEqual(v.evidence[0].ranges,['2026-11-23','2026-12-06','2026-12-07','2026-12-20']);
assert.equal(v.evidence[0].exercises[0].prior.sets,1);
assert.equal(v.evidence[0].exercises[0].latest.sets,2);
assert.equal(v.evidence[0].exercises[0].decision.direction,'insufficient');
assert.doesNotMatch(v.text,/Consider increasing/);
assert.equal(H.insight(contrast,contrastOpts).title,'Confirm recorded training evidence');
const verified=structuredClone(contrast);
for(const w of verified.workouts)w.exercises[0].sets[0].done=true;
assert.equal(H.answerVolume(verified,contrastQuery,contrastOpts).evidence[0].reviewContext.recovery,'unknown');
assert.equal(H.insight(verified,contrastOpts).title,'Check recovery alongside steady work');
const improved=structuredClone(verified);for(const w of improved.workouts.slice(2))w.exercises[0].sets[0].weight=75;
card=H.insight(improved,contrastOpts);
assert.equal(card.title,'Comparable logged progress');
assert.equal(card.action.kind,'history-record');
assert.equal(card.action.workoutId,'contrast-3');
assert.equal(card.action.date,'2026-12-21');
assert.match(card.text,/not proof of readiness/);
assert.equal(H.insight({workouts:[]},contrastOpts),null);
const answer=Coach.answer(withCheck,'Show my training insight',{asOf:contrastOpts.asOf});
assert.equal(answer.source,'Offline Coach · personal training insight');
assert.equal(answer.actions[0].kind,'check-in');
assert.equal(JSON.stringify(withCheck),frozenContrast);
console.log('v7.34 volume/recovery regression: Sunday/Monday windows, unknown completion, recovery conflict, matching progress, exact navigation, unchanged state passed');

// A reviewed unprotected phase with explicit adequate/usual reports may retain
// the conditional increase signal, while a protected meet cycle cannot.
const {phaseFixture}=require('./fixtures/phase-builder'),Phase=require('../src/product/phase-builder'),Meet=require('../src/product/meet-cycle');
const fx=phaseFixture(),args={asOf:'2026-09-24',now:'2026-09-24T12:00:00.000Z'};
let phased=Phase.save(fx.state,Phase.prepare(fx.state,fx.config,args),{confirmed:true,notes:'Reviewed'},{...args,id:'volume-phase'});
let protectedState=Meet.save(phased,Meet.prepare(phased,phased.phasePrograms[0],{version:1,weeks:12,peakWeeks:2,taperWeeks:1,meetDate:'2026-12-19'},args),{confirmed:true,notes:'Reviewed cycle'},{...args,id:'volume-meet'});
protectedState=Meet.schedule(protectedState,'volume-meet',{...args,now:'2026-09-24T13:00:00.000Z'});
phased=Phase.schedule(phased,'volume-phase',{...args,now:'2026-09-24T13:00:00.000Z'});
function supplement(s,dates,asOf){
 return {...s,exerciseCatalog:[...s.exerciseCatalog,{id:'volume-other',name:'Synthetic Cable Curl'}],workouts:[...s.workouts,...dates.map((date,i)=>({id:'volume-confirmed-'+i,date,exercises:[{exerciseId:'volume-other',name:'Synthetic Cable Curl',sets:[set(20,10,7)]}]}))],coachingReviews:[{kind:'weekly',asOf,createdAt:asOf+'T12:00:00.000Z',checkIn:{sleep:'adequate',soreness:'usual',fatigue:'usual'}}]};
}
const active=H.answerVolume(supplement(phased,['2026-09-27','2026-10-04','2026-10-11','2026-10-18'],'2026-10-25'),'Review my Synthetic Cable Curl volume',{asOf:'2026-10-25',weekStart:6});
assert.equal(active.evidence[0].reviewContext.recovery,'reported');
assert.equal(active.evidence[0].reviewContext.protectedPhase,false);
assert.equal(active.evidence[0].exercises[0].decision.direction,'increase');
assert.match(active.text,/Consider increasing/);
const protectedResult=H.answerVolume(supplement(protectedState,['2026-11-15','2026-11-22','2026-11-29','2026-12-06'],'2026-12-16'),'Review my Synthetic Cable Curl volume',{asOf:'2026-12-16',weekStart:6});
assert.equal(protectedResult.evidence[0].reviewContext.protectedPhase,true);
assert.equal(protectedResult.evidence[0].exercises[0].decision.direction,'review');
assert.doesNotMatch(protectedResult.text,/Consider increasing/);

// Compare explicit imported efforts without conflating a programmed ramp with fatigue.
const ramp=structuredClone(state);
for(const [i,w] of ramp.workouts.entries()){
 w.historyImport={kind:'spreadsheet',batchId:'ramp',importedAt:'2026-12-19T00:00:00.000Z'};
 const set=w.exercises[0].sets[0];set.prescribedRpe=set.rpe=i<2?7:8.5;
}
const combinedPrompt='Review my weekly squat, bench, deadlift and accessory volume';
const combined=Coach.answer(ramp,combinedPrompt,opts);
assert.equal(combined.source,'Offline Coach · logged training volume and progress');
assert.deepEqual(combined.evidence[0].ranges,overview.evidence[0].ranges);
for(const name of ['Competition Squat','Competition Bench','Competition Sumo Deadlift','All accessory work'])assert.ok(combined.evidence[0].exercises.some(e=>e.name===name),name);
const squat=combined.evidence[0].exercises.find(e=>e.name==='Competition Squat');
assert.equal(squat.decision.signal,'planned-effort-rise');
assert.equal(squat.decision.direction,'review');
assert.deepEqual(squat.targetEvidence,{targets:4,paired:4,unknown:0,below:0,at:4,above:0});
assert.match(combined.text,/intentional effort progression/);
const noEffort=structuredClone(ramp);for(const w of noEffort.workouts)delete w.exercises[0].sets[0].rpe;
const noActual=Coach.answer(noEffort,combinedPrompt,opts);
assert.equal(noActual.evidence[0].exercises.find(e=>e.name==='Competition Squat').decision.direction,'insufficient');
assert.match(noActual.text,/4 target-only set\(s\); actual effort unknown/);
const above=structuredClone(ramp);above.workouts.at(-1).exercises[0].sets[0].rpe=9;
assert.equal(Coach.answer(above,combinedPrompt,opts).evidence[0].exercises.find(e=>e.name==='Competition Squat').decision.signal,'above-prescribed-effort');
const nonImport=structuredClone(ramp);for(const w of nonImport.workouts)delete w.historyImport;
assert.equal(Coach.answer(nonImport,combinedPrompt,opts).evidence[0].exercises.find(e=>e.name==='Competition Squat').targetEvidence,undefined);
const effortReview=Coach.answer(noEffort,'How has my Competition Squat actual RPE changed over the last four weeks?',opts);
assert.match(effortReview.text,/actual effort unknown/);
assert.match(effortReview.text,/Actual RPE was not recorded/);
assert.doesNotMatch(effortReview.text,/Higher loads at the same reps and logged effort/);
assert.equal(Coach.answer(ramp,'Compare my squat bench deadlift strength progress across my imports',opts).source,'Offline Coach · recorded performance insights');
