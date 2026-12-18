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
assert.equal(get('Competition Sumo Deadlift').decision.direction,'increase');
assert.equal(get('Cable Row').decision.direction,'increase');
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
const table='Date,Exercise,Reps,Weight,Unit,RPE,Status\n2026-09-06,Competition Squat,5,100,kg,8,Completed\n2026-09-13,Competition Squat,5,231.4854,lb,8,Completed\n2026-09-06,Competition Bench,5,60,kg,,Completed\n2026-09-13,Competition Bench,5,65,kg,,Completed';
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
