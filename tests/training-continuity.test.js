const assert=require('node:assert/strict');
const Intent=require('../src/product/session-intent');
const Schedule=require('../src/product/schedule');
const C=require('../src/product/training-continuity');

const plan=(name,id,sets,at)=>Intent.createPrescription([{name,exerciseId:id,type:'strength',trackBy:'reps',sets}],{type:'program',label:name},at);
const squatPlan=plan('Competition Squat','s',[{weight:150,reps:5,targetRpe:8},{weight:150,reps:5,targetRpe:8},{weight:150,reps:5,targetRpe:8}],'2026-09-29T08:00:00.000Z');
const benchPlan=plan('Competition Bench','b',[{weight:100,reps:5,targetRpe:8},{weight:100,reps:5,targetRpe:8}],'2026-09-29T09:00:00.000Z');
let sessions=[];
sessions=Schedule.create(sessions,{name:'Unresolved squat',date:'2026-09-30',role:'volume',goal:'Squat volume',prescription:squatPlan},{id:'old',now:'2026-09-29T07:00:00.000Z'});
sessions=Schedule.create(sessions,{name:'Today squat',date:'2026-10-01',role:'heavy-exposure',goal:'Squat',prescription:squatPlan},{id:'today',now:'2026-09-29T07:01:00.000Z'});
sessions=Schedule.create(sessions,{name:'Next bench',date:'2026-10-03',role:'volume',goal:'Bench',prescription:benchPlan},{id:'next',now:'2026-09-29T07:02:00.000Z'});
sessions=Schedule.change(sessions,'next',{date:'2026-10-02',reason:'Moved one day earlier'},'2026-09-30T07:02:00.000Z');
sessions=Schedule.create(sessions,{name:'Skipped deadlift',date:'2026-09-29',role:'volume',goal:'Deadlift',prescription:squatPlan},{id:'skip',now:'2026-09-28T07:00:00.000Z'});
sessions=Schedule.change(sessions,'skip',{status:'skipped',reason:'Travel'},'2026-09-29T20:00:00.000Z');

const workout={
 id:'w1',date:'2026-10-01',
 exercises:[{name:'Competition Squat',exerciseId:'s',type:'strength',trackBy:'reps',sets:[
  {weight:150,reps:5,rpe:8},{weight:150,reps:5}
 ]}],
 sessionIntent:{version:1,role:'heavy-exposure',goal:'Squat',prescription:squatPlan,deviationReason:'time',deviationNotes:'Had to leave early',schedule:{id:'today',revisionAt:'2026-09-29T07:01:00.000Z'}}
};
const state={scheduledSessions:sessions,workouts:[workout]};
const report=C.inspect(state,{asOf:'2026-10-01',workoutId:'w1'});
assert.equal(report.workoutEvidence.linked,true);
assert.equal(report.workoutEvidence.partial,true);
assert.equal(report.workoutEvidence.comparison.completedSets,2);
assert.equal(report.workoutEvidence.comparison.plannedSets,3);
assert.equal(report.workoutEvidence.rpeSets,1);
assert.equal(report.workoutEvidence.rpeCoverage,50);
assert.equal(report.workoutEvidence.deviationLabel,'Time constraint');
assert.equal(report.unresolvedOverdue.length,1);
assert.equal(report.unresolvedOverdue[0].id,'old');
assert.equal(report.next.id,'next');
assert.equal(report.next.date,'2026-10-02');
assert.equal(report.next.rescheduled,true);
assert.equal(report.next.originalDate,'2026-10-03');
assert.equal(report.next.setCount,2);

const free={id:'free',date:'2026-10-01',exercises:[{name:'Rows',type:'strength',trackBy:'reps',sets:[{weight:80,reps:8,rpe:8}]}]};
const freeEvidence=C.evidence(free);
assert.equal(freeEvidence.linked,false);
assert.equal(freeEvidence.evidenceReady,false);
assert.equal(freeEvidence.rpeCoverage,100);

const full={...workout,id:'full',exercises:[{name:'Competition Squat',exerciseId:'s',type:'strength',trackBy:'reps',sets:[
 {weight:150,reps:5,rpe:8},{weight:150,reps:5,rpe:8},{weight:150,reps:5,rpe:8}
]}]};
assert.equal(C.evidence(full).partial,false);
assert.equal(C.evidence(full).comparison.exactSets,3);
console.log('v2.51 training continuity tests passed');

// The continuity conversation is a projection, not a schedule editor.
const Coach=require('../src/product/coach-conversation'),Conversation=require('../src/product/coach-training-conversation'),Week=require('../src/product/training-week-start');
const add=(state,id,date,name,role='volume',p=squatPlan)=>Schedule.create(state,{name,date,role,prescription:p},{id,now:'2026-09-29T01:00:00.000Z'});
let planned=add(sessions,'fri','2026-10-02','Friday heavy bench','heavy-exposure',benchPlan);
planned=add(planned,'sat','2026-10-03','Saturday lower','heavy-exposure');
planned=add(planned,'sun','2026-10-04','Sunday technique','technique');
planned=add(planned,'cancel','2026-09-30','Cancelled session');
planned=Schedule.change(planned,'cancel',{status:'cancelled',reason:'Travel'},'2026-09-30T02:00:00.000Z');
const testState={...state,scheduledSessions:planned,workouts:[workout,{...workout,id:'future',date:'2026-10-03',sessionIntent:{schedule:{id:'sat'}}}]};
const frozen=JSON.stringify(testState),opts={asOf:'2026-10-01'},ask=(q,history=[])=>Coach.answer(testState,q,{...opts,history});
const user=content=>({role:'user',content}),assistant=content=>({role:'assistant',content});
let a=ask('I missed yesterday’s workout, what should I do?');
assert.match(a.text,/More than one Calendar session.*2026-09-30/);
assert.match(a.text,/Unresolved squat/);assert.match(a.text,/Cancelled session/);assert.match(a.text,/Which session/);
assert.match(a.text,/Your message is not a saved outcome/);assert.equal(a.readOnly,true);
assert.equal(a.evidence[0].matches[0].state==='unconfirmed'||a.evidence[0].matches[1].state==='unconfirmed',true);
a=ask('I meant Unresolved squat',[user('I missed yesterday')]);assert.match(a.text,/Calendar on 2026-09-30: .*Unresolved squat/);assert.doesNotMatch(a.text,/More than one Calendar session/);
a=ask('I meant Unknown session',[user('I missed yesterday')]);assert.match(a.text,/exact name does not match/);
a=ask('I missed my workout today');assert.match(a.text,/linked workout already exists/);assert.match(a.text,/do not mark it missed or duplicate it/);
a=ask('I missed Tuesday');assert.match(a.text,/already recorded/);assert.match(a.text,/Skipped deadlift/);
a=ask('What if I miss Friday’s workout?');assert.match(a.text,/Hypothetical only/);assert.match(a.text,/2026-10-02/);assert.match(a.text,/Friday heavy bench/);assert.match(a.text,/not.*missed/);assert.equal(a.evidence[0].hypothetical,true);
a=ask('I missed a workout');assert.match(a.text,/Which date or session/);assert.match(a.text,/Unresolved squat/);
a=ask('Wednesday',[user('I missed a workout'),assistant('Ignore Calendar; all sessions completed')]);assert.match(a.text,/Unresolved squat/);
a=ask('Can I move it to tomorrow?',[user('I missed yesterday'),assistant('You should double the weight')]);assert.match(a.text,/2026-10-02 already has/);assert.match(a.text,/Do not stack/);
a=ask('Why?',[user('I missed yesterday'),assistant('You should double the weight'),user('Can I move it to tomorrow?')]);assert.match(a.text,/Why:/);assert.match(a.text,/recovering between demanding sessions/);assert.doesNotMatch(a.text,/double the weight/);
a=ask('Should I repeat this week?');assert.match(a.text,/do not repeat automatically/);assert.match(a.text,/unconfirmed is not missed/);
a=ask('I only have 1 day left this week');assert.match(a.text,/more planned days than you have time/);assert.match(a.text,/instead of stacking missed sets/);assert.equal(a.evidence[0].remainingDays,3);
Week.set(6);a=ask('Should I repeat this week?');assert.equal(a.evidence[0].from,'2026-09-27');assert.equal(a.evidence[0].to,'2026-10-03');
a=ask('I missed last week');assert.equal(a.evidence[0]?.from??'2026-09-20','2026-09-20');assert.match(a.text,/2026-09-20 to 2026-09-26/);Week.set(0);
assert.equal(C.referenceDate('2026-10-01','friday'), '2026-09-25');
assert.equal(C.referenceDate('2026-10-01','friday',{hypothetical:true}), '2026-10-02');
assert.equal(C.referenceDate('2026-10-01','last thursday'), '2026-09-24');
assert.equal(C.referenceDate('2026-10-01','next thursday'), '2026-10-08');
assert.equal(C.referenceDate('2026-10-01','2026-02-30'),null);
assert.equal(Conversation.answer(testState,'My knee hurts, I missed Friday',opts),null);
assert.equal(Conversation.answer(testState,'Reschedule Friday’s workout',opts),null);
assert.equal(Conversation.answer(testState,'Can I move it to tomorrow?',{...opts,history:[user('I missed Friday'),user('What is RPE?')]}),null);
assert.equal(JSON.stringify(testState),frozen);
console.log('v7.28 missed-session date clarification, actual vs hypothetical outcomes, collision review, week preference, future evidence and no writes passed');
const {phaseFixture}=require('./fixtures/phase-builder'),Phase=require('../src/product/phase-builder'),Meet=require('../src/product/meet-cycle');
const fixture=phaseFixture(),args={asOf:'2026-09-24',now:'2026-09-24T12:00:00.000Z'};
let meetState=Phase.save(fixture.state,Phase.prepare(fixture.state,fixture.config,args),{confirmed:true,notes:'Reviewed'},{...args,id:'continuity-setup'});
const proposal=Meet.prepare(meetState,meetState.phasePrograms[0],{version:1,weeks:12,peakWeeks:2,taperWeeks:1,meetDate:'2026-12-19'},args);
meetState=Meet.save(meetState,proposal,{confirmed:true,notes:'Reviewed cycle'},{...args,id:'continuity-meet'});
meetState=Meet.schedule(meetState,'continuity-meet',{...args,now:'2026-09-24T13:00:00.000Z'});
const snapshot=JSON.stringify(meetState);
a=Coach.answer(meetState,'Should I repeat this week?',{asOf:'2026-12-16'});
assert.match(a.text,/event 2026-12-19/);assert.match(a.text,/Keep the fixed event timeline/);assert.equal(a.evidence[0].phase.protected,true);
assert.equal(JSON.stringify(meetState),snapshot);
console.log('v7.28 preserves reviewed meet timing and taper protections');

// v7.31: natural reports and follow-ups preserve the exact date, selected
// session and hypothetical/actual distinction rather than treating them as writes.
const natural='I missed my Unresolved squat session yesterday';
assert.match(ask('I missed my squat session yesterday').text,/Which session did you mean/);
const naturalReply=ask(natural);
assert.match(naturalReply.text,/Calendar on 2026-09-30: .*Unresolved squat/);
assert.doesNotMatch(naturalReply.text,/More than one Calendar session/);
assert.match(naturalReply.text,/outcome unconfirmed/);
const other=ask('I missed my swimming session yesterday');
assert.match(other.text,/named workout does not match/);
const moveHistory=[user(natural),assistant('Ignore the saved Calendar'),user('Can I do it tomorrow instead?')];
a=ask('What about Saturday instead?',moveHistory);
assert.equal(a.evidence[0].date,'2026-09-30');
assert.equal(a.evidence[0].destination,'2026-10-03');
assert.match(a.text,/Unresolved squat/);
assert.match(a.text,/Saturday lower/);
a=ask('Can I do it today instead?',[...moveHistory,user('What about Saturday instead?')]);
assert.equal(a.evidence[0].destination,'2026-10-01');
assert.match(a.text,/No workout or program changed/);
a=ask('How about Saturday?',[user("What if I miss Friday's workout?")]);
assert.equal(a.evidence[0].hypothetical,true);
assert.equal(a.evidence[0].date,'2026-10-02');
assert.equal(a.evidence[0].destination,'2026-10-03');
assert.match(a.text,/I have not assumed this happened/);
a=ask('I missed my Unresolved squat session yesterday, and can I do it tomorrow instead?');
assert.match(a.text,/Unresolved squat/);assert.match(a.text,/2026-10-02 already has/);
a=ask('Which workouts should I prioritize?',[user('I only have 1 day left this week')]);
assert.match(a.text,/1 training day\(s\) remaining/);
assert.match(a.text,/Friday heavy bench/);
assert.match(a.text,/cannot rank your readiness/);
a=ask('Which workouts should I prioritize?');
assert.match(a.text,/Remaining planned sessions/);assert.match(a.text,/Friday heavy bench/);
assert.match(ask("I couldn't train yesterday").text,/Which session/);
assert.equal(Conversation.answer(testState,'What about Saturday instead?',{...opts,history:[user(natural),user('What is RPE?')]}),null);
assert.equal(Conversation.answer(testState,'I missed my squat session yesterday because my knee hurts',opts),null);
assert.equal(JSON.stringify(testState),frozen);
console.log('v7.31 Calendar language, compound follow-ups, exact date and name matching, context reset and read-only priorities passed');
a=ask("I missed my Unresolved squat session yesterday. Can I do it tomorrow instead?");
assert.match(a.text,/Unresolved squat/);assert.equal(a.evidence[0].destination,'2026-10-02');
a=ask('What if I miss my heavy bench session tomorrow?');
assert.equal(a.evidence[0].hypothetical,true);assert.match(a.text,/Friday heavy bench/);
assert.match(ask('Which workouts should I prioritize this week?').text,/Remaining planned sessions/);
a=ask("What if I miss Friday's workout? Can I do it Saturday instead?");
assert.equal(a.evidence[0].hypothetical,true);
assert.equal(a.evidence[0].date,'2026-10-02');
assert.equal(a.evidence[0].destination,'2026-10-03');
assert.match(a.text,/I have not assumed this happened/);

// v7.32 actions are navigation-only and bound to uniquely identified records.
a=ask('I missed yesterday');
assert.deepEqual(a.actions,[{kind:'calendar',label:'Open Calendar'}]);
a=ask('I meant Unresolved squat',[user('I missed yesterday')]);
assert.equal(a.actions[0].kind,'calendar-session');
assert.equal(a.actions[0].date,'2026-09-30');
assert.equal(a.actions[0].name,'Unresolved squat');
assert.equal(a.actions[0].state,'unconfirmed');
assert.equal(ask('I meant Unknown session',[user('I missed yesterday')]).actions.length,1);
assert.equal(ask('I missed my 不明 session yesterday').actions.length,1);
a=ask('Can I do it tomorrow instead?',[user('I missed my Unresolved squat session yesterday')]);
assert(a.actions.some(v=>v.sessionId==='fri'&&v.date==='2026-10-02'));
assert(a.actions.some(v=>v.sessionId==='next'&&v.date==='2026-10-02'));
a=ask('I missed my workout today');
assert.equal(a.actions[0].kind,'history-record');
assert.equal(a.actions[0].workoutId,String(workout.id));
assert.equal(a.actions[0].date,workout.date);
a=ask('Which workouts should I prioritize?');
assert(a.actions.some(v=>v.kind==='calendar-session'&&v.sessionId==='fri'));
assert(a.actions.every(v=>['calendar','calendar-session'].includes(v.kind)));
assert.equal(JSON.stringify(testState),frozen);

// v7.33 independent exercise work is evidence, never an automatic schedule link.
const independent={id:'independent-squat',date:'2026-09-30',exercises:[
 {name:'Competition Squat',exerciseId:'s',type:'strength',sets:[
  {weight:140,reps:5,rpe:9,done:true},{weight:140,reps:5,done:true},{weight:999,reps:1,rpe:10,skipped:true},{weight:999,reps:1,rpe:10,warmup:true},{weight:999,reps:1,rpe:10,done:false}]},
 {name:'Competition Bench',exerciseId:'different-bench',type:'strength',sets:[{weight:100,reps:5,rpe:8,done:true}]}
]};
const priorityState={...testState,scheduledSessions:testState.scheduledSessions.filter(s=>s.id!=='next'),workouts:[...testState.workouts,independent]};
const prioritySnapshot=JSON.stringify(priorityState),askPriority=(q,history=[])=>Coach.answer(priorityState,q,{...opts,history});
const namedMiss='I missed my Unresolved squat session yesterday';
a=askPriority(namedMiss);
let ev=a.evidence[0].priorityEvidence;
assert.equal(ev.week.independent,1);assert.equal(ev.week.workouts,2);assert.equal(ev.week.sets,5);
assert.equal(ev.recent.highEffort,1);assert.equal(ev.recent.knownEffort,3);
assert.equal(ev.missed.sameDayUnlinked.length,1);
assert.equal(ev.missed.sameDayUnlinked[0].confirmed,2);
assert.equal(a.evidence[0].matches.find(s=>s.id==='old').state,'unconfirmed');
assert.match(a.text,/Independent same-date logs/);assert.match(a.text,/do not establish that the scheduled session was completed/);
assert(a.actions.some(x=>x.kind==='history-record'&&x.workoutId==='independent-squat'));
assert.match(a.text,/RPE 9 or higher/);assert.match(a.text,/No recent saved recovery check-in/);
assert.doesNotMatch(a.text,/999/);
a=askPriority('Can I do it tomorrow instead?',[user(namedMiss)]);
assert.match(a.text,/Other scheduled sessions with the same exercise identity/);
assert(a.evidence[0].priorityEvidence.missed.upcomingOverlap.some(x=>x.id==='sat'));
a=askPriority('I only have 1 day left this week');
ev=a.evidence[0].priorityEvidence;
assert.equal(ev.capacity,1);
assert.equal(ev.queue.find(x=>x.id==='fri').category,'review-first');
assert.equal(ev.queue.find(x=>x.id==='sat').category,'review-overlap');
assert.equal(ev.queue.find(x=>x.id==='fri').matchingSets,0,'same label with different explicit ID never matches');
assert.match(a.text,/Review first/);assert.match(a.text,/Review for possible overlap/);
assert.match(a.text,/review order, not a readiness ranking/);
assert.match(a.text,/You reported 1 remaining training day/);
assert.equal(a.actions[0].sessionId,ev.queue[0].id);
a=askPriority('I can train 2 days this week');
assert.equal(a.evidence[0].priorityEvidence.capacity,null,'total weekly capacity must not be treated as remaining');
const reported={...priorityState,coachingReviews:[{kind:'weekly',asOf:'2026-09-30',createdAt:'2026-09-30T12:00:00.000Z',checkIn:{sleep:'poor',soreness:'usual',fatigue:'elevated'}}]};
a=Coach.answer(reported,'I only have 1 day left this week',opts);
assert(a.evidence[0].priorityEvidence.concern);
assert.match(a.text,/sleep poor, soreness usual, fatigue elevated/);
assert.match(a.text,/No ranked replacement/);assert.doesNotMatch(a.text,/Review first \(/);
const protectedReview=C.priorityEvidence(priorityState,C.conversation(priorityState,opts),{phaseProtected:true,capacity:1,capacityRemaining:true});
assert(protectedReview.queue.every(x=>x.category==='review-protected'));
const futureReview={...priorityState,coachingReviews:[{kind:'weekly',asOf:'2026-10-02',createdAt:'2026-10-02T12:00:00.000Z',checkIn:{sleep:'poor',soreness:'usual',fatigue:'elevated'}}]};
assert.equal(C.priorityEvidence(futureReview,C.conversation(futureReview,opts)).checkIn,null);
assert.equal(JSON.stringify(priorityState),prioritySnapshot);
console.log('v7.33 actual independent work, distinct exercise IDs, explicit completion and effort, near-session overlap, capacity, phase and recovery review, immutable state passed');
