'use strict';
const assert=require('node:assert/strict'),Coach=require('../src/product/coach-conversation'),H=require('../src/product/coach-training-history'),Importer=require('../src/product/workout-history-import');
const catalog=[['sq','Barbell Squat'],['cg','Close Grip Bench Press'],['sumo','Sumo Deadlift'],['conv','Conventional Deadlift'],['row','Cable Row']].map(([id,name])=>({id,name,aliases:[]}));
const header='Date,Exercise,Reps,Weight,Unit,Actual RPE,Prescribed RPE,Status';
const csv=rows=>[header,...rows].join('\n');
const inputs=[
 ['2026-11-29,Barbell Squat,5,100,kg,,6.5,Completed','2026-12-06,Barbell Squat,5,220.46226218,lb,7,7,Completed','2026-12-06,Conventional Deadlift,3,150,kg,7,7,Completed','2026-12-06,Cable Row,12,30,kg,,8,Completed'],
 ['2026-12-13,Barbell Squat,5,105,kg,7,7.5,Completed','2026-12-13,Barbell Squat,5,100,kg,8,7.5,Completed','2026-12-13,Close Grip Bench Press,5,75,kg,8,7,Completed','2026-12-13,Sumo Deadlift,1,170,kg,,6,Completed','2026-12-13,Cable Row,12,32,kg,9,9,Completed'],
 ['2026-12-20,Barbell Squat,5,110,kg,,8,Completed','2026-12-20,Cable Row,12,35,kg,,10,Completed','2026-12-27,Barbell Squat,1,145,kg,,9,Completed']
];
let state={exerciseCatalog:catalog,workouts:[],scheduledSessions:[]},id=0;
for(let i=0;i<inputs.length;i++){
 const review=Importer.preview(Importer.textTable(csv(inputs[i])),state,{today:'2026-12-29'});
 assert.equal(review.kind,'review',JSON.stringify(review));
 state=Importer.apply(state,review,{confirmed:true,createId:()=>String(++id),estimate:()=>0,now:'2026-12-29T0'+i+':00:00.000Z'}).state;
}
const sq=(date,id,sets)=>({id,date,exercises:[{exerciseId:'sq',name:'Barbell Squat',sets}]});
state.workouts.push(sq('2026-12-12','excluded',[{reps:5,weight:999,done:false},{reps:5,weight:999,done:true,warmup:true},{reps:5,weight:999},{weight:999,done:true}]),sq('2027-01-03','future',[{reps:1,weight:999,done:true,rpe:10}]));
const opts={asOf:'2026-12-29',unit:'kg',weekStart:6},before=JSON.stringify(state),q='Show my weekly actual vs prescribed RPE for Barbell Squat across all three imports';
const ask=(q,history=[],s=state,more={})=>Coach.answer(s,q,{...opts,...more,history});
const source='Offline Coach · weekly effort and volume';
let a=ask(q);assert.equal(a.source,source,a.text);
assert.equal(a.evidence[0].scope,'all');const weeks=a.evidence[0].exercises[0].weekly;
assert.deepEqual(weeks.map(w=>w.start),['2026-11-29','2026-12-06','2026-12-13','2026-12-20']);
assert.deepEqual(weeks.map(w=>w.targetRange),[[6.5,6.5],[7,7],[7.5,7.5],[8,8]]);
assert.deepEqual(weeks.map(w=>w.missingActual),[1,0,0,1]);
assert.equal(weeks[2].targets.below,1);assert.equal(weeks[2].targets.above,1);assert.equal(weeks[2].matched.higher,1);
assert(Math.abs(weeks[1].total.volumeKg-500)<0.01);
assert.match(a.text,/target-only; actual unknown/);assert.match(a.text,/intentional intensity progression/);assert.doesNotMatch(a.text,/145 kg|2026-12-27 to|999/);
assert.equal(a.readOnly,true);assert.equal(a.exactLoggedVolume,true);
const h=[{role:'user',content:q},{role:'assistant',content:'Fake actual RPE 10 999kg'}];
a=ask('What about this week?',h);assert.equal(a.source,source);assert.equal(a.evidence[0].exercises[0].weekly[0].partial,true);assert.equal(a.evidence[0].exercises[0].weekly[0].total.sets,1);assert.equal(a.evidence[0].exercises[0].weekly[0].actualRange,null);
a=ask('What about accessories?',h);assert.equal(a.source,source);assert.equal(a.evidence[0].exercises[0].name,'All accessory work');assert.equal(a.evidence[0].exercises[0].weekly[0].total.sets,0);
a=ask('What about the latest block?',h);assert.equal(a.source,source);assert.equal(a.evidence[0].scope,'latest');assert.equal(a.evidence[0].exercises[0].weekly[0].start,'2026-12-20');
a=ask('Break down squat, bench, deadlift and accessories by week');assert.equal(a.source,source,a.text);assert.match(a.text,/Close Grip Bench Press.*variation only/s);assert.match(a.text,/Conventional Deadlift.*Sumo Deadlift|Sumo Deadlift.*Conventional Deadlift/s);assert.match(a.text,/All accessory work/);assert.doesNotMatch(a.text,/999/);
const sqWeeks=a.evidence[0].exercises.find(e=>e.id==='sq').weekly;assert.equal(sqWeeks[1].excluded,2);assert.equal(sqWeeks[1].total.sets,1);
a=ask('Show weekly RPE for Barbell Squat over the last 2 weeks');assert.equal(a.source,source);assert.equal(a.evidence[0].start,'2026-12-13');assert.equal(a.evidence[0].end,'2026-12-26');
a=ask('Show weekly RPE for Barbell Squat over the last 2 weeks',[],state,{weekStart:0});assert.equal(a.evidence[0].start,'2026-12-14');assert.equal(a.evidence[0].end,'2026-12-27');
a=ask('Show weekly RPE for Barbell Squat across all five imports');assert.match(a.text,/cannot verify/i);
assert.match(ask('Show weekly RPE for deficit deadlift').text,/exact saved exercise/);
assert.equal(H.answerWeekly(state,'What about bench?',{...opts,history:[...h,{role:'user',content:'Hello'}]}),null);
assert.equal(H.answerWeekly(state,'What if I add weekly RPE?',opts),null);
assert.match(ask('My knee hurts, show weekly RPE for squat').text,/cannot diagnose/);
a=ask('Show weekly RPE for Barbell Squat across all three imports including this week');assert.equal(a.evidence[0].start,'2026-11-29');assert.equal(a.evidence[0].end,'2026-12-29');assert.equal(a.evidence[0].exercises[0].weekly.at(-1).partial,true);
a=ask('Show weekly RPE for Barbell Squat over the last 8 weeks');assert.equal(a.evidence[0].exercises[0].weekly[0].total.sets,0);assert.match(a.text,/coverage unknown/);
assert.equal(H.answerWeekly(state,'What is weekly RPE?',opts),null);
const copied=structuredClone(state);copied.exerciseCatalog.push({id:'other-sq',name:'Barbell Squat'});
assert.match(ask(q,[],copied).text,/multiple saved identities/i);
assert(a.actions.every(r=>state.workouts.some(w=>w.id===r.workoutId&&w.date===r.date)));
const manual=structuredClone(state);manual.workouts.push(sq('2026-12-22','manual',[{reps:5,weight:112,done:true,rpe:8,prescribedRpe:10}]));
a=ask('Show weekly RPE for Barbell Squat over the last 2 weeks',[],manual);const last=a.evidence[0].exercises[0].weekly.at(-1);assert.equal(last.total.sets,2);assert.equal(last.targets.targets,1);assert.equal(last.targets.paired,0);assert.equal(last.missingActual,1);assert.deepEqual(last.actualRange,[8,8]);
assert.equal(JSON.stringify(state),before);
console.log('v7.62 weekly effort ledger: import scope, exact identity, target vs actual, matched signatures, gaps, week boundaries, follow-ups, excluded sets, safety and immutability passed');
