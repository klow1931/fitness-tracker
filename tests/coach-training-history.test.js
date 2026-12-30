const assert=require('node:assert/strict');
const Tool=require('../src/product/coach-training-history'),Conversation=require('../src/product/coach-conversation');
const state={exerciseCatalog:[
 {id:'row',name:'Chest-supported Row',aliases:['Chest supported row']},
 {id:'lat',name:'Lat Pulldown',aliases:['Lat pull down']},
 {id:'db',name:'Dumbbell Bench Press'},
 {id:'s',name:'Competition Squat'}
],exerciseRoles:[],workoutRevisions:[],workouts:[
 {id:'a',date:'2026-09-01',exercises:[{exerciseId:'row',name:'Chest-supported Row',sets:[{reps:8,weight:50,rpe:7,done:true},{reps:8,weight:55,rpe:null},{reps:8,weight:60,rpe:10,done:false},{reps:6,weight:35,warmup:true}]}]},
 {id:'b',date:'2026-09-10',exercises:[{exerciseId:'row',name:'Chest-supported Row',sets:[{reps:8,weight:55,rpe:8,done:true},{reps:7,weight:55,rpe:9,skipped:true}]},{exerciseId:'lat',name:'Lat Pulldown',sets:[{reps:10,weight:45,rpe:null,completed:true}]}]},
 {id:'c',date:'2026-09-20',exercises:[{exerciseId:'row',name:'Chest-supported Row',sets:[{reps:8,weight:60,rpe:8,done:true},{reps:6,weight:65,rpe:9,done:true}]}]},
 {id:'future',date:'2026-10-01',exercises:[{exerciseId:'row',name:'Chest-supported Row',sets:[{reps:8,weight:999,rpe:10,done:true}]}]}
]};
const original=JSON.stringify(state),opts={asOf:'2026-09-24',unit:'lb'};
let a=Tool.answer(state,'How did my chest supported row change over my last workouts?',opts);
assert.equal(a.source,'Recorded exercise history');
assert.equal(a.readOnly,true);
assert.match(a.text,/Last 3 recorded workouts/);
assert.match(a.text,/2026-09-20/);
assert.match(a.text,/2026-09-10/);
assert.match(a.text,/2026-09-01/);
assert.match(a.text,/132\.3 lb/);
assert.doesNotMatch(a.text,/999|2026-10-01|RPE 0/);
assert.match(a.text,/RPE unknown/);
assert.match(a.text,/completion not marked/);
assert.match(a.text,/skipped, warm-up or explicitly incomplete/);
assert.match(a.text,/No training load was changed/);
assert.equal(a.evidence[0].sessions.length,3);
assert.equal(a.evidence[0].sessions[2].excluded,2);
const h=[{role:'user',content:'How did my chest supported row change over my last workouts?'},{role:'assistant',content:'Invented 9999 kg target'}];
a=Tool.answer(state,'What about last time?',{...opts,history:h});
assert.equal(a.intent.movement,'Chest-supported Row');
assert.doesNotMatch(a.text,/9999/);
const lat=Tool.answer(state,'What about lat pulldown?',{...opts,history:h});
assert.equal(lat.intent.movement,'Lat Pulldown');
const shifted=Tool.answer(state,'What about last time?',{...opts,history:[...h,{role:'user',content:'What about lat pulldown?'},{role:'assistant',content:lat.text}]});
assert.equal(shifted.intent.movement,'Lat Pulldown','Multiple follow-ups keep the latest named exercise');
assert.match(lat.text,/99\.2 lb/);
assert.equal(Tool.answer(state,'What about last time?',opts),null);
assert.equal(Tool.answer(state,'What about last time?',{...opts,history:[...h,{role:'user',content:'Hello'}]}),null);
assert.equal(Tool.answer(state,'What about last time?',{...opts,history:[{role:'assistant',content:'How did chest supported row change over my last workouts?'}]}),null);
assert.equal(Tool.answer(state,'My chest-supported row hurts and is numb',{...opts,history:h}),null);
assert.equal(Tool.answer(state,'Create a chest supported row program',opts),null);
assert.equal(Tool.answer(state,'What is my squat training max?',opts),null);
assert.equal(Tool.answer(state,'How did my competition squat change over my last workouts?',opts),null);
const broken={...state,exerciseCatalog:[...state.exerciseCatalog,{id:'row2',name:'Chest-supported Row'}]};
assert.match(Tool.answer(broken,'Show chest supported row history',opts).text,/Multiple saved exercises/);
const legacy={...state,workouts:[{id:'legacy',date:'2026-09-14',exercises:[{name:'Chest-supported Row',sets:[{reps:10,weight:30,rpe:null}]}]}]};
assert.match(Tool.answer(legacy,'Show chest supported row history',{...opts,unit:'kg'}).text,/30 kg/);
assert.equal(Tool.answer(broken,'Show chest supported row history',opts).evidence.length,0);
const updated={...state,workouts:state.workouts.map(w=>({...w,exercises:w.exercises.map(e=>({...e,sets:e.sets.map(s=>({...s}))}))}))};
updated.workouts[2].exercises[0].sets[0].weight=63;
assert.match(Tool.answer(updated,'Show chest supported row history',{...opts,unit:'kg'}).text,/63 kg/);
assert.doesNotMatch(Tool.answer(state,'Show chest supported row history',{...opts,unit:'kg'}).text,/63 kg/);
const fromCoach=Conversation.answer(state,'Show my chest supported row history',{...opts,history:[]});
assert.equal(fromCoach.source,'Recorded exercise history');
assert.equal(fromCoach.readOnly,true);
assert.equal(JSON.stringify(state),original);
console.log('v3.31 offline exercise history: current corrected evidence, bounded follow-ups, units, completion uncertainty, legacy IDs, exclusions and immutability passed');

const period=Tool.answerPeriod(state,'How did my chest-supported row progress over the last 3 weeks?',opts);
assert.equal(period.source,'Recorded training · date-range review');
assert.equal(period.evidence[0].start,'2026-09-04');
assert.deepEqual(period.evidence[0].exercises.map(e=>[e.sessions,e.sets,e.rpeSets,e.pair.map(set=>set.date)]),[[2,3,3,['2026-09-10','2026-09-20']]]);
assert.doesNotMatch(period.text,/2026-10-01|999|2026-09-01/);
assert.equal(Tool.answerPeriod(state,'I have been busy for the last 23 weeks',opts),null);
assert.equal(Tool.answerPeriod(state,'Build my squat workout using the last 23 weeks',opts),null);
assert.equal(Tool.answerPeriod(state,'Review my last 23 weeks of workouts but my knee hurts',opts),null);
assert.match(Tool.answerPeriod(state,'How did my deadlift progress over the last 23 weeks?',opts).text,/exact saved exercise name/);
assert.equal(JSON.stringify(state),original);

assert.deepEqual(fromCoach.actions.map(a=>[a.kind,a.workoutId,a.date]),[['history-record','c','2026-09-20'],['history-record','b','2026-09-10'],['history-record','a','2026-09-01']]);
const sameDate=Tool.navigationActions([{sessionId:'1',date:'2026-09-20'},{sessionId:'2',date:'2026-09-20'}]);
assert.notEqual(sameDate[0].label,sameDate[1].label);
assert.deepEqual(sameDate.map(a=>a.workoutId),['1','2']);

// Exact named exercise evidence must precede broad competition-lift mapping.
const R=require('../src/product/decision-readiness');
const identity={exerciseCatalog:[
 {id:'sumo',name:'Sumo Deadlift',aliases:['Deadlift']},
 {id:'conv',name:'Barbell Conventional Deadlift',aliases:['Conventional Deadlift']},
 {id:'close',name:'Barbell Close Grip Bench Press',aliases:['Close Grip Bench Press']},
 {id:'sq',name:'Barbell Squat'}],workouts:[
 {id:'conventional',date:'2026-09-10',exercises:[{exerciseId:'conv',name:'Barbell Conventional Deadlift',sets:[{weight:123,reps:5,done:true},{weight:999,reps:5,done:false}]}]},
 {id:'sumo',date:'2026-09-20',exercises:[{exerciseId:'sumo',name:'Sumo Deadlift',sets:[{weight:231,reps:1,done:true}]}]},
 {id:'close',date:'2026-09-20',exercises:[{exerciseId:'close',name:'Barbell Close Grip Bench Press',sets:[{weight:101,reps:5,done:true}]}]},
 {id:'squat',date:'2026-09-22',exercises:[{exerciseId:'sq',name:'Barbell Squat',sets:[{weight:185,reps:1,done:true}]}]},
 {id:'future',date:'2026-10-01',exercises:[{exerciseId:'conv',name:'Barbell Conventional Deadlift',sets:[{weight:555,reps:5,done:true}]}]}
],exerciseRoles:R.replace([],[{exerciseId:'sumo',role:'competition',competitionLift:'deadlift'},{exerciseId:'conv',role:'close-variation',competitionLift:'deadlift'},{exerciseId:'close',role:'close-variation',competitionLift:'bench'}],{now:'2026-09-01T00:00:00.000Z'})};
const snapshot=JSON.stringify(identity),kgOpts={asOf:'2026-09-24',unit:'kg'};
const explicit='How did my Barbell Conventional Deadlift change over my last workouts?';
let exact=Conversation.answer(identity,explicit,kgOpts);
assert.equal(exact.source,'Recorded exercise history');
assert.match(exact.text,/123 kg/);assert.doesNotMatch(exact.text,/231 kg|999|555|Sumo Deadlift/);
assert.equal(exact.actions[0].workoutId,'conventional');
exact=Conversation.answer(identity,'How did my Barbell Close Grip Bench Press change over my last workouts?',kgOpts);
assert.match(exact.text,/101 kg/);assert.doesNotMatch(exact.text,/Confirm one competition bench mapping/);
exact=Conversation.answer(identity,'How did my Barbell Squat change over my last workouts?',kgOpts);
assert.match(exact.text,/185 kg/);assert.doesNotMatch(exact.text,/Confirm one competition squat mapping/);
exact=Conversation.answer(identity,'What about last time?',{...kgOpts,history:[{role:'user',content:explicit},{role:'assistant',content:'wrong'}]});
assert.match(exact.text,/123 kg/);assert.doesNotMatch(exact.text,/231 kg/);
exact=Conversation.answer(identity,'How did my deficit deadlift change over my last workouts?',kgOpts);
assert.match(exact.text,/exact saved exercise/);assert.doesNotMatch(exact.text,/231 kg/);
exact=Conversation.answer(identity,'How did my Barbell Conventional Deadlift progress over the last 3 weeks?',kgOpts);
assert.match(exact.text,/615 kg load × reps/);assert.doesNotMatch(exact.text,/Sumo Deadlift/);
exact=Conversation.answer(identity,'Review my deficit deadlift volume',kgOpts);
assert.match(exact.text,/exact saved exercise/);assert.doesNotMatch(exact.text,/231 kg/);
exact=Conversation.answer(identity,'How did my deadlift training change across my last three workouts?',kgOpts);
assert.match(exact.text,/231 kg/);
const ambiguous={...identity,exerciseCatalog:[...identity.exerciseCatalog,{id:'duplicate',name:'Other Deadlift',aliases:['Conventional Deadlift']}]};
exact=Conversation.answer(ambiguous,'How did my Conventional Deadlift change over my last workouts?',kgOpts);
assert.match(exact.text,/Which exact exercise/);assert.equal(exact.evidence.length,0);
assert.match(Conversation.answer(identity,'My conventional deadlift hurts and my foot is numb',kgOpts).text,/cannot diagnose/);
assert.equal(JSON.stringify(identity),snapshot);
console.log('v7.55 exact named history does not silently substitute a mapped competition exercise');
