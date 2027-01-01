'use strict';
const assert=require('node:assert/strict'),M=require('../src/product/coach-block-review'),Coach=require('../src/product/coach-conversation'),S=require('../src/product/schedule'),B=require('../src/product/program-builder'),F=require('./fixtures/coach-training-context');
const state=F.transition(),opts={asOf:'2026-11-30',now:'2026-11-30T20:00:00.000Z',unit:'lb'};
function log(s,row,id,weightDelta=0){
 const p=structuredClone(row.prescription);
 s.workouts.push({id,date:row.date,createdAt:F.stamp(row.date,18),updatedAt:F.stamp(row.date,18),sessionIntent:{prescription:p,schedule:{id:row.id,revisionAt:row.revisionAt},role:row.role,deviationReason:'none',version:1},exercises:p.plannedExercises.map(e=>({...e,sets:e.sets.map(x=>({reps:x.reps,weight:x.weight+weightDelta,rpe:x.targetRpe,done:true}))}))});
}
let own=S.list(state.scheduledSessions).filter(r=>r.id.startsWith('custom:old-personal:'));log(state,own[0],'old-log');
state.scheduledSessions=S.change(state.scheduledSessions,own[1].id,{status:'skipped',reason:'Travel'},F.stamp(own[1].date,20));
const config={...structuredClone(state.reviewedPrograms[0].config),name:'Second strength block',startDate:'2026-11-02'};
const next={id:'second',asOf:config.startDate,now:F.stamp(config.startDate)};
let s=B.save(state,B.prepare(state,config,next),{confirmed:true,by:'athlete'},next);
s=B.schedule(s,'second',{...next,now:F.stamp(config.startDate,9)});
const second=S.list(s.scheduledSessions).filter(r=>r.id.startsWith('builder:second:'));for(const row of second.slice(0,4))log(s,row,'second:'+row.id);
s.scheduledSessions=S.change(s.scheduledSessions,second[5].id,{status:'cancelled',reason:'Travel'},F.stamp(second[5].date,20));
const free=structuredClone(s.workouts[0]);free.id='free';delete free.sessionIntent;s.workouts.push(free);
const before=JSON.stringify(s);
let a=Coach.answer(s,'Review my training over the past year',opts),r=a.evidence[0];
assert.equal(a.source,'Offline Coach · multi-block programming review');assert.equal(r.blocks.length,3);assert.equal(r.totals.linked,9);assert.equal(r.totals.skipped,1);assert.equal(r.totals.cancelled,1);assert.equal(r.outside,1);assert.equal(r.adherence,90);
assert.ok(r.totals.unconfirmed>0);assert.equal(r.blocks[0].name,'Old personal program');assert.equal(r.blocks.at(-1).name,'Second strength block');
assert.equal(r.blocks[0].sets,2);assert.equal(r.blocks[0].paired,2);assert.match(a.text,/unconfirmed is not missed/);assert.match(a.text,/No workout or program changed/);
assert.equal(a.actions[0].programId,'second');
assert.ok(r.comparisons.some(x=>x.match),'at least one exact matching set across blocks');
const named=Coach.answer(s,'Compare my competition squat volume across the last two blocks',opts);assert.equal(named.evidence[0].blocks.length,2);assert.equal(named.evidence[0].selected.ids.length,1);assert.match(named.text,/summed load×reps/);
const bad=structuredClone(s);bad.workouts.find(w=>w.id==='old-log').sessionIntent.schedule.revisionAt='2026-09-11T00:00:00.000Z';
let b=Coach.answer(bad,'Review my training over the past year',opts).evidence[0];assert.equal(b.totals.ambiguous,1);assert.equal(b.totals.linked,8);
const duplicate=structuredClone(s);duplicate.workouts.push({...duplicate.workouts.find(w=>w.id==='old-log'),id:'duplicate-link'});
b=Coach.answer(duplicate,'Review my training over the past year',opts).evidence[0];assert.equal(b.totals.ambiguous,1);
const unknown=structuredClone(s);for(const w of unknown.workouts)for(const e of w.exercises)for(const set of e.sets){delete set.rpe;}
b=Coach.answer(unknown,'Review my training over the past year',opts).evidence[0];assert.equal(b.blocks.reduce((n,x)=>n+x.actual,0),0);assert.ok(b.comparisons.every(x=>!x.match));
const variant=structuredClone(s);const w=variant.workouts.find(x=>x.id==='old-log');const ex=w.exercises[0];variant.exerciseCatalog.push({id:'other',name:'Front Squat'});ex.exerciseId='other';ex.name='Front Squat';w.sessionIntent.deviationReason='other';
b=Coach.answer(variant,'Review my training over the past year',opts).evidence[0];assert.equal(b.blocks[0].changes.changedIdentity,1);assert.equal(b.blocks[0].movements[0].name,'Front Squat');assert.equal(b.blocks[0].paired,0);
const historical=Coach.answer(s,'Review my training blocks',{asOf:'2026-10-18',now:'2026-10-18T21:00:00.000Z'}).evidence[0];assert.equal(historical.blocks.length,2);assert.equal(historical.blocks.at(-1).status,'partial');assert.ok(historical.blocks.every(b=>b.startDate<='2026-10-18'));
assert.equal(M.request('What should I change next block?'),null);assert.equal(M.request('How was my training this week?'),null);assert.equal(M.request('What was my average protein over the past year?'),null);
const Cancel=require('../src/product/program-cancellation');let archived=F.finalBlock();archived.workouts=archived.workouts.filter(w=>w.date<'2026-12-08');
const preview=Cancel.inspect(archived,{programId:'return-final',kind:'reviewed-program',asOf:'2026-12-08'});
archived=Cancel.cancel(archived,preview,{reason:'Synthetic cancellation',confirmed:true,asOf:'2026-12-08',now:'2026-12-08T21:00:00.000Z'});
let ar=M.inspect(archived,{asOf:'2026-12-07',now:'2026-12-07T22:00:00.000Z',query:M.request('Review my training blocks')});assert.equal(ar.blocks[0].status,'partial');assert.equal(ar.totals.cancelled,0);
ar=M.inspect(archived,{asOf:'2026-12-28',now:'2026-12-28T22:00:00.000Z',query:M.request('Review my training blocks')});assert.equal(ar.blocks[0].status,'archived');assert.equal(ar.totals.cancelled,9);assert.equal(ar.totals.linked,3);
assert.equal(JSON.stringify(s),before);
console.log('v7.67 exact block ownership, link provenance, skipped/unknown outcomes, comparable effort, substitution, cutoff and no mutation passed.');
// Mixed activity is counted separately from strength and only on attributed
// saved logs. Cardio is measured at exercise level, timed holds in seconds.
// The annual question also works for a lifter with no scheduled programs.
{
 const mixed=structuredClone(s),old=mixed.workouts.find(w=>w.id==='old-log');
 old.exercises.push({name:'Bike',type:'cardio',duration:22.5,distance:4,distanceUnit:'mi',sets:[]},
  {name:'Walk',type:'cardio',duration:0,distance:2,distanceUnit:'km',sets:[]},
  {name:'Unspecified distance',type:'cardio',duration:0,distance:3,sets:[]},
  {name:'Skipped cardio',type:'cardio',duration:99,skipped:true,sets:[]},
  {name:'Plank',type:'strength',trackBy:'duration',sets:[{duration:30,done:true},{duration:60,done:false},{duration:45,done:true,failed:true},{duration:25}]});
 let result=Coach.answer(mixed,'Review my training over the past year',opts);
 assert.deepEqual(result.evidence[0].activity,{cardioEntries:3,cardioMinutes:22.5,cardioMinutesKnown:1,km:2,mi:4,unknownDistanceUnit:1,timedSets:1,timedSeconds:30});
 assert.equal(result.evidence[0].blocks[0].sets,2);
 assert.match(result.text,/22.5 min across 1 with recorded duration/);assert.match(result.text,/2 km · 4 mi/);assert.match(result.text,/1 confirmed timed set \/ 30 s/);
 const free={...old,sessionIntent:undefined,id:'free-actual'},unlinked={workouts:[free],scheduledSessions:[],exerciseCatalog:mixed.exerciseCatalog};
 result=Coach.answer(unlinked,'Review my training over the past year',opts);
 assert.equal(result.evidence[0].adherence,null);assert.equal(result.evidence[0].independent.workouts,1);assert.equal(result.evidence[0].independent.activity.timedSets,1);
 assert.match(result.text,/not evidence of program adherence/);assert.match(result.text,/22.5 min/);
}
{
 const modified=structuredClone(s),linked=modified.workouts.find(w=>w.id==='old-log');
 linked.createdAt='invalid timestamp';
 linked.exercises.push({name:'Other Bike',type:'cardio',duration:77,distance:3,distanceUnit:'mi',sets:[]});
 const report=Coach.answer(modified,'Review my training over the past year',opts).evidence[0];
 assert.equal(report.totals.ambiguous,1,'invalid linked timestamps must remain ambiguous, not complete');
 assert.equal(report.activity.cardioEntries,0);
 const free={workouts:[
  {id:'distance-only',date:'2026-11-01',exercises:[{name:'Walk',type:'cardio',duration:0,distance:3,distanceUnit:'km',sets:[]}]},
  {id:'later-import',date:'2026-11-01',createdAt:'2027-01-02T12:00:00Z',exercises:[{name:'Bike',type:'cardio',duration:99,sets:[]}]}
 ],scheduledSessions:[]};
 const a=Coach.answer(free,'Review my training over the past year',opts);
 assert.equal(a.evidence[0].independent.workouts,1);
 assert.match(a.text,/duration unknown · 3 km/);assert.doesNotMatch(a.text,/99 min/);
}
// Local Dec 31 ends after UTC midnight in New York. Absolute save-time
// evidence must agree with Calendar, and an explicit historical cutoff must
// still exclude later corrections/saves even inside the displayed date.
{
 const Custom=require('../src/product/custom-program'),Core=require('../src/core/loadnote-core');
 const day='2026-12-31',now='2027-01-01T01:45:00.000Z',dayEnd='2027-01-01T04:59:59.999Z',opts={asOf:day,now,dayEnd};
 let state=Core.normalizeState({workouts:[],scheduledSessions:[]});
 const raw={name:'Local-day program',startDate:'2026-12-28',weeks:1,unit:'kg',rows:[{week:1,day:'Thursday',exercise:'Bike',type:'cardio',minutes:30}]};
 state=Custom.save(state,Custom.build(state,raw),{confirmed:true,id:'local-day',now:'2026-12-28T12:00:00.000Z'});
 state=Custom.schedule(state,'local-day',{now:'2026-12-28T13:00:00.000Z'});
 const row=S.list(state.scheduledSessions)[0];
 const ride=(id,createdAt,duration,date=day)=>({id,date,createdAt,exercises:[{name:'Bike',type:'cardio',duration,sets:[]}]});
 state.workouts=[ride('early','2026-12-31T22:30:00.000Z',10),ride('late','2027-01-01T01:30:00.000Z',25),{...ride('linked','2027-01-01T01:35:00.000Z',30),sessionIntent:{role:row.role,prescription:row.prescription,schedule:{id:row.id,revisionAt:row.revisionAt}}},ride('later','2027-01-01T02:30:00.000Z',99),ride('next-date','2027-01-01T05:00:00.000Z',60,'2027-01-01')];
 const before=JSON.stringify(state),q='Review my training over the past year';
 const report=Coach.answer(state,q,opts).evidence[0];
 assert.equal(report.totals.linked,1);assert.equal(report.activity.cardioMinutes,30);assert.equal(report.independent.activity.cardioMinutes,35);assert.equal(report.independent.workouts,2);
 assert.equal(S.rows(state.scheduledSessions,state.workouts,{asOf:day,knownAt:now,dayEnd})[0].state,'completed');
 const weekly=require('../src/product/coach-followthrough').datedContext(state,opts);assert.equal(weekly.counts.completed,1);
 const focus=require('../src/product/coach-personal-next').inspect(state,opts);assert.equal(focus.stats.savedWorkouts,3);assert.equal(focus.kind,'logged');
 const returning=require('../src/product/training-continuity').returnReview(state,opts);assert.equal(returning.gapDays,0);assert.equal(returning.next,null);
 const reported={...state,coachingReviews:[{kind:'weekly',asOf:day,createdAt:'2027-01-01T01:40:00.000Z',checkIn:{sleep:'poor',soreness:'usual',fatigue:'elevated'}}]};
 assert.equal(require('../src/product/coach-personal-next').inspect(reported,opts).kind,'recovery');
 assert.equal(require('../src/product/coach-personal-next').inspect(reported,{...opts,now:'2027-01-01T01:00:00.000Z'}).recovery,null);

 const utc=Coach.answer(state,q,{asOf:day,now}).evidence[0];assert.equal(utc.totals.linked,0);assert.equal(utc.independent.activity.cardioMinutes,10);
 const earlier=Coach.answer(state,q,{...opts,now:'2027-01-01T00:30:00.000Z'}).evidence[0];assert.equal(earlier.independent.activity.cardioMinutes,10);assert.equal(earlier.totals.linked,0);
 const next=Coach.answer(state,'Review my training last year',{asOf:'2027-01-01',now:'2027-01-01T05:10:00.000Z',dayEnd:'2027-01-02T04:59:59.999Z'}).evidence[0];assert.equal(next.totals.linked,1);assert.equal(next.independent.activity.cardioMinutes,134);
 assert.throws(()=>M.inspect(state,{...opts,dayEnd:'2027-01-03T00:00:00.000Z',query:M.request(q)}),/Invalid local day boundary/);
 assert.equal(JSON.stringify(state),before);
}
