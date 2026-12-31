const assert=require('node:assert/strict');
const Coach=require('../src/product/coach-conversation'),History=require('../src/product/coach-training-history'),R=require('../src/product/decision-readiness');
const catalog=[{id:'sq',name:'Barbell Squat'},{id:'bench',name:'Barbell Bench Press'},{id:'cg',name:'Barbell Close Grip Bench Press',aliases:['Close Grip Bench Press']},{id:'sumo',name:'Sumo Deadlift'},{id:'conv',name:'Barbell Conventional Deadlift',aliases:['Conventional Deadlift']}];
const set=(reps,weight,rpe,extra={})=>({reps,weight,rpe,done:true,...extra});
const workout=(id,date,batch,exercises)=>({id,date,historyImport:{kind:'spreadsheet',batchId:batch,importedAt:batch==='a'?'2026-12-28T10:00:00Z':batch==='b'?'2026-12-28T11:00:00Z':'2026-12-28T12:00:00Z'},exercises:exercises.map(([exerciseId,sets])=>({exerciseId,name:catalog.find(c=>c.id===exerciseId).name,sets}))});
const workouts=[
 workout('a1','2026-10-01','a',[['sq',[set(5,100,8),set(5,80,8)]],['sumo',[set(1,180,null)]],['cg',[set(5,80,null)]]]),
 workout('a2','2026-10-08','a',[['sq',[set(5,105,8)]],['conv',[set(5,150,7)]]]),
 workout('b1','2026-11-01','b',[['sq',[set(1,140,null),set(1,800,10,{warmup:true}),set(1,999,10,{done:false}),set(1,990,10,{done:undefined})]],['cg',[set(1,95,null)]],['sumo',[set(1,190,null)]]]),
 workout('b2','2026-11-08','b',[['sq',[set(1,145,null),set(3,110,7)]],['cg',[set(1,100,null)]]]),
 workout('c1','2026-12-01','c',[['sq',[set(1,150,null),set(3,110,8)]],['sumo',[set(1,200,null)]]]),
 workout('c2','2026-12-08','c',[['sq',[set(1,155,null),set(5,110,8)]]]),
 workout('future','2027-01-01','c',[['sq',[set(1,777,10)]]])
];
const state={exerciseCatalog:catalog,workouts,exerciseRoles:R.replace([],[{exerciseId:'sumo',role:'competition',competitionLift:'deadlift'},{exerciseId:'conv',role:'close-variation',competitionLift:'deadlift'}],{now:'2026-10-01T00:00:00.000Z'}),scheduledSessions:[],customPrograms:[]};
const opts={asOf:'2026-12-29',unit:'kg',weekStart:6}, before=JSON.stringify(state);
const ask=(q,history=[],s=state)=>Coach.answer(s,q,{...opts,history});
const q='Am I getting stronger on squat across all three imports, or did the program just put heavier singles on the bar?';
let a=ask(q);assert.equal(a.source,'Offline Coach · recorded performance insights');assert.match(a.text,/140 kg.*145 kg.*150 kg.*155 kg/s);
assert.match(a.text,/100 kg → 2026-12-08 110 kg \(5 reps @ RPE 8\)/);
assert.match(a.text,/Higher loads at the same reps and logged effort/);assert.doesNotMatch(a.text,/800 kg|999 kg|990 kg|777 kg|2027-01-01/);
assert.equal(a.evidence[0].exercises[0].verdict,'higher-matched-load');
assert.equal(a.evidence[0].exercises[0].matched[0][0].kg,100);
assert(a.actions.every(r=>workouts.some(w=>w.id===r.workoutId&&w.date===r.date)));
const h=[{role:'user',content:q},{role:'assistant',content:'False max 955kg'}];
a=ask('What extra set information would make you more confident?',h);assert.match(a.text,/actual RPE.*top set vs back-off/s);assert.doesNotMatch(a.text,/955kg/);
a=ask('What about bench?',h);assert.match(a.text,/Variation only; not evidence for the competition bench/);assert.match(a.text,/Barbell Close Grip Bench Press/);assert.equal(a.evidence[0].scope,'all');
a=ask('What extra set information would make you more confident?',[...h,{role:'user',content:'What about bench?'},{role:'assistant',content:'fake'}]);assert.equal(a.evidence[0].exercises[0].id,'cg');
a=ask('Compare my squat, bench, deadlift progress across all three imports');assert.match(a.text,/Barbell Squat/);assert.match(a.text,/Barbell Close Grip Bench Press/);assert.match(a.text,/Sumo Deadlift/);assert.doesNotMatch(a.text,/Barbell Conventional Deadlift/);assert.equal(a.evidence[0].exercises.length,3);
a=ask('How is my Conventional Deadlift strength progress across all three imports?');assert.match(a.text,/Barbell Conventional Deadlift/);assert.doesNotMatch(a.text,/Sumo Deadlift|200 kg/);
assert.match(ask('How is my deficit deadlift strength progress across all three imports?').text,/exact saved exercise/);
a=ask('How has my actual RPE changed over the last 11 weeks?');assert.match(a.text,/completed strength sets have actual RPE/);assert.doesNotMatch(a.text,/average RPE is/);
a=ask('How has actual RPE on squat changed over the last 11 weeks?');assert.match(a.text,/Same load and reps: 2026-11-08 RPE 7 → 2026-12-01 RPE 8/);
a=ask('What is my estimated 1RM for squat bench deadlift across all three imports?');assert.match(a.text,/Latest eligible estimated 1RM/);assert.match(a.text,/No valid estimated 1RM/);
const missing=structuredClone(state);for(const w of missing.workouts)for(const e of w.exercises)for(const s of e.sets)if(s.done===true){s.rpe=null;s.targetRpe=8;}
a=ask('Is my squat getting stronger?',[],missing);assert.equal(a.source,'Offline Coach · recorded performance insights');assert.match(a.text,/not necessarily a strength gain/);
a=ask(q,[],missing);assert.equal(a.evidence[0].exercises[0].verdict,'insufficient');assert.match(a.text,/Heavier recorded loads can reflect the program prescription or effort, not necessarily a strength gain/);assert.match(a.text,/Actual RPE was not recorded/);
a=ask('What is my estimated 1RM for squat bench deadlift across all three imports?',[],missing);assert.doesNotMatch(a.text,/Latest eligible estimated 1RM/);
a=ask('How has my actual RPE changed over the last 11 weeks?',[],missing);assert.match(a.text,/0\/\d+ completed strength sets have actual RPE/);
assert.equal(History.answerPerformance(state,'What extra set information would make you more confident?',{...opts,history:[...h,{role:'user',content:'Hello'}]}),null);
assert.equal(History.answerPerformance(state,'What if I am getting stronger on squat across all imports?',opts),null);
assert.equal(History.answerPerformance(state,'Build a program for my strength progress across all imports',opts),null);
assert.match(ask('My squat hurts, am I getting stronger on squat across all three imports?').text,/cannot diagnose/);
assert.equal(JSON.stringify(state),before);
console.log('v7.58 performance insight: exact completed evidence, same-rep and RPE pairs, independent lifts, missing effort, scope, follow-ups, capacity guards and immutability passed');
