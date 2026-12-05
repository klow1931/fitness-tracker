const assert=require('node:assert/strict');
const Today=require('../src/product/today-training');
const Schedule=require('../src/product/schedule');
const Intent=require('../src/product/session-intent');

const plan=Intent.createPrescription([{name:'Competition Bench Press',exerciseId:'bench',type:'strength',trackBy:'reps',sets:[{weight:100,reps:5,targetRpe:7},{weight:100,reps:5,targetRpe:7}]}],{type:'manual',label:'Bench day'},'2026-09-28T08:00:00.000Z');
let state={scheduledSessions:Schedule.create([],{name:'Bench day',date:'2026-09-28',role:'heavy-exposure',goal:'Bench strength',prescription:plan},{id:'today-bench',now:'2026-09-27T12:00:00.000Z'}),workouts:[]};
let report=Today.inspect(state,{day:'2026-09-28'});
assert.equal(report.active.id,'today-bench');assert.equal(report.active.status,'scheduled');assert.equal(report.active.exerciseCount,1);assert.equal(report.active.setCount,2);
report=Today.inspect(state,{day:'2026-09-28',draft:{rows:[],sessionIntent:{schedule:{id:'today-bench'}}}});
assert.equal(report.active.draftOpen,true);assert.equal(report.summary,'Workout in progress');
state.workouts=[{id:'done',date:'2026-09-28',sessionIntent:{schedule:{id:'today-bench'}}}];
report=Today.inspect(state,{day:'2026-09-28'});
assert.equal(report.active,null);assert.equal(report.completed,1);assert.equal(report.summary,'Today’s scheduled training is logged');
report=Today.inspect({scheduledSessions:[],workouts:[]},{day:'2026-09-28',draft:{rows:[{name:'Squat',sets:[{reps:'5'}]}],sessionIntent:{}}});
assert.equal(report.unlinkedDraft,true);assert.equal(report.summary,'Unfinished workout ready to resume');

// v2.77 integrity case: a meaningful unrelated draft stays explicit even when a new session is scheduled today.
state={scheduledSessions:Schedule.create([],{name:'Bench day',date:'2026-09-28',role:'heavy-exposure',goal:'Bench strength',prescription:plan},{id:'today-bench',now:'2026-09-27T12:00:00.000Z'}),workouts:[]};
report=Today.inspect(state,{day:'2026-09-28',draft:{rows:[{name:'Manual Squat',sets:[{reps:'5',weight:'100',rpe:'8'}]}],sessionIntent:{}}});
assert.equal(report.active.id,'today-bench');
assert.equal(report.openDraft,true);
assert.equal(report.unlinkedDraft,true);
assert.equal(report.active.draftOpen,false);
assert.equal(report.summary,'Unfinished workout ready to resume');
const original=JSON.stringify(state);
const oldDraft={rows:[{name:'Yesterday squat',sets:[{weight:'100',reps:'5',rpe:'7'}]}],sessionIntent:{schedule:{id:'yesterday-squat'}}};
const originalDraft=JSON.stringify(oldDraft);
report=Today.inspect(state,{day:'2026-09-28',draft:oldDraft});
assert.equal(report.openDraft,true);
assert.equal(report.unlinkedDraft,true);
assert.equal(report.active.id,'today-bench');
assert.equal(report.summary,'Unfinished workout ready to resume');
assert.equal(JSON.stringify(state),original,'Inspect must not change stored training');
assert.equal(JSON.stringify(oldDraft),originalDraft,'Inspect must not change the recoverable draft');
report=Today.inspect(state,{day:'2026-09-28',draft:{rows:[],sessionIntent:{}}});
assert.equal(report.openDraft,false);
assert.equal(report.summary,'Today’s scheduled workout is ready');
console.log('today training state, unrelated/other-date draft priority and immutable recovery guards passed');

const manual={workouts:[{id:'manual',date:'2026-09-28',exercises:[{name:'Squat',sets:[{reps:3,weight:100}]}]}],scheduledSessions:[]};
report=Today.inspect(manual,{day:'2026-09-28'});
assert.equal(report.loggedToday,1);
assert.equal(report.active,null);
assert.equal(report.summary,'Training logged today');
report=Today.inspect(manual,{day:'2026-09-29'});
assert.equal(report.loggedToday,0);
assert.equal(report.summary,'No workout is scheduled today');


const contextState={
 scheduledSessions:Schedule.create([],{name:'Bench strength',date:'2026-10-24',role:'heavy-exposure',goal:'Bench',prescription:plan},{id:'context',now:'2026-09-27T12:00:00.000Z'}),
 workouts:[
  {id:'prior',date:'2026-09-26',createdAt:'2026-09-26T17:00:00.000Z',exercises:[{name:'Competition Bench Press',exerciseId:'bench',type:'strength',trackBy:'reps',sets:[{weight:95,reps:5,rpe:7.5}]}]},
  {id:'future-record',date:'2026-10-25',createdAt:'2026-10-25T18:00:00.000Z',exercises:[{name:'Competition Bench Press',exerciseId:'bench',type:'strength',sets:[{weight:300,reps:5,rpe:10}]}]},
  {id:'late-history',date:'2026-10-10',createdAt:'2026-10-25T18:00:00.000Z',exercises:[{name:'Competition Bench Press',exerciseId:'bench',type:'strength',sets:[{weight:200,reps:5,rpe:10}]}]}
 ]};
const contextBefore=JSON.stringify(contextState);
let glance=Today.inspect(contextState,{day:'2026-10-24'}).active.performanceContext;
assert.equal(glance.name,'Competition Bench Press');
assert.deepEqual(glance.target,{weightKg:100,reps:5,targetRpe:7});
assert.deepEqual(glance.previous,{date:'2026-09-26',weightKg:95,reps:5,rpe:7.5});
assert.equal(JSON.stringify(contextState),contextBefore,'Preview is read-only');
assert.equal(Today.inspect(contextState,{day:'2026-10-24',draft:{rows:[{name:'Squat',sets:[{reps:'3',weight:'130'}]}]}}).unlinkedDraft,true);

const zeroPlan=Intent.createPrescription([{name:'Bodyweight Squat',exerciseId:'bw',type:'strength',trackBy:'reps',sets:[{weight:0,reps:12,targetRpe:8}]}],{type:'manual'},'2026-10-15T12:00:00.000Z');
const zeroState={scheduledSessions:Schedule.create([],{date:'2026-10-24',name:'Bodyweight',prescription:zeroPlan},{id:'bw-today',now:'2026-10-15T12:00:00.000Z'}),workouts:[
 {id:'bw-unknown',date:'2026-10-23',exercises:[{name:'Bodyweight Squat',exerciseId:'bw',type:'strength',sets:[{weight:null,reps:12,rpe:9}]}]},
 {id:'bw-valid',date:'2026-10-22',exercises:[{name:'Bodyweight Squat',exerciseId:'bw',type:'strength',sets:[{weight:0,reps:12,rpe:null}]}]}
]};
glance=Today.inspect(zeroState,{day:'2026-10-24'}).active.performanceContext;
assert.equal(glance.target.weightKg,0);
assert.equal(glance.previous.weightKg,0,'Explicit zero is a valid performed weight');
assert.equal(glance.previous.rpe,null,'Missing RPE is unknown and not inferred');
assert.equal(glance.previous.date,'2026-10-22','Skip an unknown load without coercing it to zero');

const ambiguous={...zeroState,workouts:[{id:'ambiguous',date:'2026-10-22',exercises:[
 {name:'Bodyweight Squat',exerciseId:'bw',type:'strength',sets:[{weight:90,reps:8}]},
 {name:'Bodyweight Squat',exerciseId:'bw',type:'strength',sets:[{weight:99,reps:8}]}
]}]};
assert.equal(Today.inspect(ambiguous,{day:'2026-10-24'}).active.performanceContext.previous,null,'Ambiguous duplicate exercises must not provide a last set');
const unmatched={...zeroState,workouts:[{id:'other-id',date:'2026-10-22',exercises:[{name:'Bodyweight Squat',exerciseId:'not-bw',type:'strength',sets:[{weight:95,reps:12}]}]}]};
assert.equal(Today.inspect(unmatched,{day:'2026-10-24'}).active.performanceContext.previous,null,'Conflicting exercise IDs must not be matched by name');
const laterRevision={...contextState,workouts:[
 ...contextState.workouts,
 {id:'revised-after',date:'2026-10-20',createdAt:'2026-10-20T17:00:00.000Z',exercises:[
  {name:'Competition Bench Press',exerciseId:'bench',type:'strength',sets:[{weight:210,reps:5,rpe:9}]}
 ]}
],workoutRevisions:[{workoutId:'revised-after',recordedAt:'2026-10-26T12:00:00.000Z'}]};
assert.equal(Today.inspect(laterRevision,{day:'2026-10-24'}).active.performanceContext.previous.date,'2026-09-26',
 'A correction after the preview date must not backfill historical performance');
const convention=structuredClone(zeroState);
convention.scheduledSessions[0].revisions[0].context.prescription.plannedExercises[0].loadConvention='total';
convention.workouts[1].exercises[0].loadConvention='per-hand';
assert.equal(Today.inspect(convention,{day:'2026-10-24'}).active.performanceContext.previous,null,
 'A total-weight target cannot inherit a per-hand prior load');

const noPlan={scheduledSessions:Schedule.create([],{date:'2026-10-24',name:'No strength targets',prescription:Intent.createPrescription([{name:'Cardio',type:'cardio',distance:5,duration:30}],{type:'manual'},'2026-10-20T12:00:00.000Z')},{id:'cardio',now:'2026-10-20T12:00:00.000Z'}),workouts:[]};
assert.equal(Today.inspect(noPlan,{day:'2026-10-24'}).active.performanceContext,null,'No strength target means no comparison card');

console.log('v4.2 read-only next session first-set context, draft safety and evidence integrity passed');

// The compact recommendation may compare effort only when the exact variant,
// weight, reps and known target/actual RPE match; it never prescribes a new load.
const planned=(sets=[{weight:100,reps:5,targetRpe:8}],loadConvention='total')=>
 ({prescription:Intent.createPrescription([{name:'Competition Bench Press',exerciseId:'bench',type:'strength',trackBy:'reps',loadConvention,sets}],{type:'manual',label:'Bench day'},'2026-10-20T08:00:00.000Z')});
const history=(set,opts={})=>({workouts:[{id:'bench-saved',date:opts.date||'2026-10-22',exercises:[
 {name:opts.name||'Competition Bench Press',exerciseId:opts.id||'bench',type:'strength',trackBy:'reps',loadConvention:opts.loadConvention||'total',sets:Array.isArray(set)?set:[set]}
]}]});
function card(input,session=planned()){const before=JSON.stringify([input,session]);const result=Today.sessionContext(input,session,'2026-10-24');assert.equal(JSON.stringify([input,session]),before);return result;}
assert.equal(card(history({weight:100,reps:5,rpe:8})).recommendation.kind,'keep');
assert.equal(card(history({weight:100,reps:5,rpe:7})).recommendation.kind,'keep');
assert.equal(card(history({weight:100,reps:5,rpe:8.5})).recommendation.kind,'review');
assert.match(card(history({weight:100,reps:5})).recommendation.reason,/Effort was not recorded/);
assert.match(card(history({weight:100,reps:5,rpe:7}),planned([{weight:100,reps:5}])).recommendation.reason,/no effort target/);
assert.match(card(history({weight:100,reps:6,rpe:8})).recommendation.reason,/different weight or reps/);
assert.match(card(history({weight:102.5,reps:5,rpe:8})).recommendation.reason,/different weight or reps/);
assert.equal(card(history({weight:100,reps:6,rpe:8}),planned([{weight:100,reps:5,minReps:5,maxReps:7,targetRpe:8}])).recommendation.kind,'keep');
assert.match(card(history({weight:100,reps:5,rpe:8},{date:'2026-09-20'})).recommendation.reason,/more than four weeks old/);
assert.equal(card(history({weight:100,reps:5,rpe:8},{id:'pause-bench'})).previous,null);
assert.equal(card(history({weight:100,reps:5,rpe:8},{loadConvention:'per-hand'})).previous,null);
assert.equal(card(history([{weight:100,reps:5,rpe:8},{weight:100,reps:5,rpe:10,skipped:true},{weight:100,reps:5,rpe:9,failed:true},{weight:100,reps:5,rpe:9,done:false},{weight:100,reps:5,rpe:9,warmup:true}])).previous.rpe,8);
const duplicate=history({weight:100,reps:5,rpe:8});duplicate.workouts.push(structuredClone(duplicate.workouts[0]));
assert.equal(card(duplicate).previous,null);
const restricted=history({weight:100,reps:5,rpe:8});
restricted.programmingProfiles=require('../src/product/programming-profile').save([],{
 goal:'strength',experience:'intermediate',consistency:'consistent',availableDays:[1],sessionMinutes:60,equipment:['barbell'],avoidedExerciseIds:['bench']
},{id:'restricted',now:'2026-10-21T12:00:00.000Z'});
assert.equal(card(restricted).recommendation.kind,'review','Saved restrictions outrank apparently comparable evidence');
assert.match(card(restricted).recommendation.reason,/restriction/);
console.log('next-session advice stays read-only and withholds direction without sound comparable evidence');

const rest=history({weight:100,reps:5,rpe:8},{date:'2026-10-24'});
const addFuture=(scheduledSessions,id,date,now)=>Schedule.create(scheduledSessions,{date,name:id,prescription:planned().prescription},{id,now});
rest.scheduledSessions=addFuture([],'farther','2026-10-27','2026-10-24T10:00:00.000Z');
rest.scheduledSessions=addFuture(rest.scheduledSessions,'next','2026-10-26','2026-10-24T10:00:00.000Z');
rest.scheduledSessions=addFuture(rest.scheduledSessions,'not-yet-known','2026-10-25','2026-10-25T10:00:00.000Z');
rest.workouts.push({...rest.workouts[0],id:'future-actual',date:'2026-10-25',exercises:[{...rest.workouts[0].exercises[0],sets:[{weight:100,reps:5,rpe:10}]}]});
const upcoming=Today.inspect(rest,{day:'2026-10-24'});
assert.equal(upcoming.active,null);
assert.equal(upcoming.upcoming.id,'next');
assert.equal(upcoming.upcoming.performanceContext.previous.date,'2026-10-24');
assert.equal(upcoming.upcoming.performanceContext.recommendation.kind,'keep','Future records cannot influence the upcoming comparison');
assert.equal(Today.inspect(rest,{day:'2026-10-24',draft:{rows:[{name:'Unfinished workout',sets:[]}]}}).upcoming,null);
console.log('a rest-day preview labels only the next known session and never uses future records or supersedes a draft');

const topAndBackoff=history([{weight:100,reps:3,rpe:9},{weight:90,reps:5,rpe:7}]);
const triple=planned([{weight:100,reps:3,targetRpe:8}]);
let selected=card(topAndBackoff,triple);
assert.equal(selected.recommendation.kind,'review','A later back-off cannot hide the comparable above-target working set');
assert.deepEqual(selected.previous,{date:'2026-10-22',weightKg:100,reps:3,rpe:9});
topAndBackoff.workouts[0].exercises[0].sets.splice(1,0,{weight:100,reps:3});
selected=card(topAndBackoff,triple);
assert.equal(selected.previous.rpe,null,'Do not skip a newer comparable set just because effort is missing');
assert.match(selected.recommendation.reason,/Effort was not recorded/);
topAndBackoff.workouts.unshift({id:'more-recent-volume',date:'2026-10-23',exercises:[
 {...topAndBackoff.workouts[0].exercises[0],sets:[{weight:90,reps:5,rpe:7}]}
]});
selected=card(topAndBackoff,triple);
assert.deepEqual(selected.previous,{date:'2026-10-23',weightKg:90,reps:5,rpe:7},'Do not reach past the latest eligible exposure for a match');
assert.equal(selected.recommendation.kind,'insufficient');
