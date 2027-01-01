'use strict';
const assert=require('node:assert/strict'),P=require('../src/product/coach-personal-next'),C=require('../src/product/coach-conversation'),S=require('../src/product/schedule'),I=require('../src/product/session-intent');
const asOf='2026-12-10',now=asOf+'T18:00:00.000Z',opts={asOf,now},stamp=d=>d+'T12:00:00.000Z';
const workout=(id,date,sets=[{weight:100,reps:5,done:true,rpe:7}])=>({id,date,createdAt:stamp(date),exercises:[{name:'Competition Squat',exerciseId:'sq',type:'strength',sets}]});
const plan=I.createPrescription([{name:'Competition Squat',exerciseId:'sq',type:'strength',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual'},stamp('2026-12-01'));
let state={workouts:[],scheduledSessions:[]};
const add=(id,date,role='volume')=>{state.scheduledSessions=S.create(state.scheduledSessions,{name:id,date,role,prescription:plan},{id,now:stamp('2026-12-01')});};
const inspect=(more={})=>P.inspect(state,{...opts,...more});
assert.equal(inspect().kind,'start');
add('Squat day',asOf);
assert.equal(inspect().kind,'today');assert.equal(inspect().next.id,'Squat day');assert.match(inspect().detail,/Competition Squat/);
assert.equal(inspect({hasDraft:true}).kind,'draft');
const draftAnswer=C.answer(state,P.PROMPTS.today,{...opts,hasDraft:true});assert.match(draftAnswer.text,/unfinished workout/);assert.equal(draftAnswer.actions.length,0);
add('Other session',asOf);
assert.equal(inspect().kind,'review');assert.equal(inspect().ambiguous,true);assert.equal(C.answer(state,P.PROMPTS.today,opts).actions.some(a=>a.kind==='calendar-session'),false);
state.scheduledSessions=state.scheduledSessions.filter(s=>s.id!=='Other session');
state.workouts=[workout('last','2026-12-01')];add('Skipped day','2026-12-03');add('Unconfirmed day','2026-12-06');
state.scheduledSessions=S.change(state.scheduledSessions,'Skipped day',{status:'skipped',reason:'Athlete marked skipped'},stamp('2026-12-04'));
let r=inspect();assert.equal(r.kind,'returning');assert.equal(r.gapDays,9);assert.equal(r.counts.skipped,1);assert.equal(r.counts.unconfirmed,1);
let reply=C.answer(state,r.question,opts);assert.match(reply.text,/1 explicitly skipped; 1 unconfirmed/);assert.match(reply.text,/not proof of absence/);assert.equal(reply.actions[0].sessionId,'Squat day');
state.scheduledSessions=S.change(state.scheduledSessions,'Squat day',{date:'2026-12-11',reason:'Moved'},stamp(asOf));
reply=C.answer(state,P.PROMPTS.today,opts);assert.equal(reply.actions[0].date,'2026-12-11','stale prompt must re-resolve the current date');
state.scheduledSessions=[];
assert.equal(inspect().kind,'history','a history gap alone is not a missed workout');
state.coachingReviews=[{kind:'weekly',asOf:'2026-12-09',createdAt:stamp('2026-12-09'),checkIn:{sleep:'poor',soreness:'usual',fatigue:'elevated'}}];
add('Upcoming day','2026-12-11');
assert.equal(inspect().kind,'recovery');assert.match(C.answer(state,P.PROMPTS.recovery,opts).text,/sleep poor/);
state.coachingReviews=[{...state.coachingReviews[0],createdAt:stamp('2026-12-12')}];assert.equal(inspect().kind,'upcoming','future check-in must not be used');
state.scheduledSessions=[];add('Planned deload','2026-12-11','deload');assert.equal(inspect().kind,'review');assert.match(inspect().title,/recovery or event/);
state.scheduledSessions=[];
state.workouts=[workout('one','2026-12-02'),workout('two','2026-12-05'),workout('three','2026-12-05'),workout('four','2026-12-08'),workout('five',asOf),
 workout('future','2026-12-11'),workout('failed',asOf,[{reps:5,weight:160,failed:true}]),workout('planned',asOf,[{reps:5,weight:160,done:false}]),workout('dup',asOf),workout('dup',asOf),{...workout('late',asOf),createdAt:'2026-12-10T21:00:00.000Z'}];
r=inspect();assert.equal(r.kind,'logged');assert.equal(r.stats.savedWorkouts,5);assert.equal(r.stats.recentDays,3);assert.equal(r.stats.milestone,5);
assert.match(C.answer(state,r.question,opts).text,/5 saved workouts with recorded work/);
assert.match(C.answer(state,r.question,opts).text,/does not prove all planned sets were performed or strength increased/);
add('Today other workout',asOf);assert.equal(inspect().kind,'review');assert.match(inspect().title,/already logged/);
const before=JSON.stringify(state);for(const q of Object.values(P.PROMPTS)){const a=C.answer(state,q,opts);assert.equal(a.readOnly,true);assert.equal(a.personalNextStep,true);}
assert.equal(JSON.stringify(state),before);assert.equal(P.answer(state,'Tell me about my squat RPE',opts),null);
assert.match(C.answer(state,'I have sharp knee pain',opts).text,/cannot diagnose|medical|clinical/i);
const malformed={...state,scheduledSessions:[{id:'bad',revisions:[]}]};assert.match(P.inspect(malformed,opts).detail,/could not verify/);
console.log('Personal training focus: exact schedule, drafts, stale prompts, return, recovery, protected dates, counted milestones, duplicate/future/failed records, read-only and safety passed');
// Use real reviewed program records, not a mock recovery flag. The same
// completed-week correction is invisible until its recorded timestamp.
{
 const Custom=require('../src/product/custom-program'),Weekly=require('../src/product/custom-program-weekly-review'),Core=require('../src/core/loadnote-core');
 const start='2026-10-05',date='2026-10-13',first=date+'T19:00:00.000Z',later=date+'T20:00:00.000Z';
 let s=Core.normalizeState({workouts:[workout('recent','2026-10-12')],customPrograms:[],customProgramWeeklyReviews:[],scheduledSessions:[],exerciseCatalog:[]});
 const raw={name:'Two-week reviewed program',weeks:2,startDate:start,unit:'kg',rows:[{week:1,day:'Monday',exercise:'Competition Bench',sets:2,reps:5,weight:100,rpe:8},{week:2,day:'Wednesday',exercise:'Competition Bench',sets:2,reps:5,weight:100,rpe:8}]};
 s=Custom.save(s,Custom.build(s,raw),{id:'exact-program',confirmed:true,now:'2026-09-20T11:00:00.000Z'});
 s=Custom.schedule(s,'exact-program',{now:'2026-09-21T11:00:00.000Z'});
 const checkIn={sleep:'poor',fatigue:'elevated',soreness:'usual',sessionExperience:'modified',notes:'Private note'};
 s=Weekly.save(s,'exact-program',1,checkIn,{asOf:date,now:first,confirmed:true});
 s=Weekly.save(s,'exact-program',1,{...checkIn,sleep:'adequate',fatigue:'usual',notes:'Corrected'},{asOf:date,now:later,confirmed:true});
 const early=P.inspect(s,{asOf:date,now:date+'T18:00:00.000Z'}),review=P.inspect(s,{asOf:date,now:first}),corrected=P.inspect(s,{asOf:date,now:later});
 assert.equal(early.programRecovery,null);assert.equal(review.kind,'recovery');assert.equal(review.programRecovery.program,raw.name);assert.equal(review.programRecovery.sleep,'poor');
 assert.equal(corrected.programRecovery.sleep,'adequate');assert.equal(corrected.concern,false);assert.equal(corrected.kind,'upcoming');
 assert.doesNotMatch(C.answer(s,P.PROMPTS.recovery,{asOf:date,now:first}).text,/Private note/);
}
// Exercise-level cardio is saved activity; an unsaved strength row is not.
{
 const cardio={id:'actual-cardio',date:asOf,createdAt:stamp(asOf),exercises:[{name:'Run',type:'cardio',duration:30,distance:5,sets:[]}]};
 const s={workouts:[workout('old','2026-12-01'),cardio],scheduledSessions:[]};
 const r=P.inspect(s,opts);assert.equal(r.kind,'logged');assert.equal(r.stats.savedWorkouts,2);assert.equal(r.stats.last,asOf);
 assert.equal(require('../src/product/training-continuity').returnReview(s,opts).gapDays,0);
}
