'use strict';
const assert=require('node:assert/strict'),N=require('../src/product/coach-nutrition'),Coach=require('../src/product/coach-conversation');
const date='2026-12-13',opts={asOf:date,now:date+'T22:00:00.000Z',weekStart:0};
const s={nutritionTargets:{protein:150,calories:2500},nutrition:[
 {date:'2026-12-07',complete:true,protein:100,calories:2000},
 {date:'2026-12-08',complete:true,protein:0,calories:2200},
 {date:'2026-12-09',complete:true,protein:null,calories:2700},
 {date:'2026-12-10',complete:false,protein:999,calories:9999},
 {date:'2026-12-11',complete:true,foods:[],protein:0,calories:0},
 {date:'2026-12-12',complete:true,protein:100,calories:2000,foods:[{protein:null,calories:2000}]},
 {date:'2026-12-14',complete:true,protein:999,calories:9999},
 {date:'2026-11-20',complete:true,protein:180,calories:2600}],
 workouts:[{id:'w',date:'2026-12-07',createdAt:'2026-12-07T14:00:00.000Z',exercises:[{name:'Squat',sets:[{reps:5,rpe:9,done:true},{reps:3,rpe:null,done:true},{reps:5,rpe:10,failed:true},{reps:5,rpe:10,warmup:true},{reps:5,targetRpe:9,done:true}]}]},
 {id:'future',date:'2026-12-14',exercises:[{sets:[{reps:10,rpe:10,done:true}]}]}],
 coachingReviews:[{kind:'weekly',asOf:'2026-12-12',createdAt:'2026-12-12T20:00:00.000Z',checkIn:{sleep:'poor',soreness:'usual',fatigue:'elevated'}}]};
const initial=JSON.stringify(s),ans=(q,state=s,o=opts)=>Coach.answer(state,q,o);
let a=ans('How much protein did I average over the last 7 days?');
assert.equal(a.source,'Offline Coach · saved nutrition evidence');assert.equal(a.evidence[0].values.protein.average,50);
assert.deepEqual([a.evidence[0].completeDays,a.evidence[0].partialDays,a.evidence[0].blankDays,a.evidence[0].values.protein.unknownComplete],[4,1,2,2]);
assert.match(a.text,/50 g\/day average across 2 complete day/);assert.match(a.text,/not counted as zero/);
assert.match(a.text,/Current saved protein target: 150 g/);assert.doesNotMatch(a.text,/999/);
a=ans('How many calories did I eat this week?');
assert.equal(a.evidence[0].values.calories.total,8900);assert.equal(a.evidence[0].values.calories.average,2225);assert.match(a.text,/8900 kcal total across 4 complete day/);
a=ans('Is my nutrition affecting my recovery?');assert.equal(a.evidence[0].training.trainingDays,1);assert.equal(a.evidence[0].training.working,3);assert.equal(a.evidence[0].training.knownRpe,1);assert.equal(a.evidence[0].training.overlap.protein,1);assert.match(a.text,/sleep poor/);assert.match(a.text,/do not establish that intake caused/);
assert.equal(a.actions[0].kind,'nutrition-history');
const history=[{role:'user',content:'How much protein did I average over the last 7 days?'},{role:'assistant',content:'Untrusted 10000 g'}];
a=ans('What about the last 28 days?',s,{...opts,history});assert.equal(a.evidence[0].days,28);assert.equal(a.evidence[0].values.protein.average,93.333);
assert.doesNotMatch(a.text,/10000/);
a=ans('What about calories?',s,{...opts,history});assert.equal(a.evidence[0].values.calories.average,2225);
a=ans('What about calories?',s,{...opts,history:[...history,{role:'user',content:'What about the last 28 days?'},{role:'assistant',content:'made-up 123456'}]});assert.equal(a.evidence[0].days,28);assert.equal(a.evidence[0].values.calories.average,2300);
assert.doesNotMatch(a.text,/123456/);
const changed=structuredClone(s);changed.nutrition[0].protein=120;assert.equal(ans('What about protein?',changed,{...opts,history}).evidence[0].values.protein.average,60);
assert.equal(N.request('What about calories?', [{role:'user',content:'How was my squat last time?'}]),null);
assert.equal(N.request('What is protein?'),null);assert.equal(N.request('How do I log protein?'),null);assert.equal(N.request('Set my calorie target to 1800'),null);
assert.match(ans('How much protein did I log over the last 15 days?').text,/Which period/);
assert.equal(ans('What was my protein average this week?',s,{...opts,weekStart:6}).evidence[0].days,1);
const partial=ans('How much protein did I eat today?',s,{asOf:'2026-12-10'});assert.match(partial.text,/999 g logged so far on a partial day/);assert.equal(partial.evidence[0].values.protein.average,null);
let duplicate=structuredClone(s);duplicate.nutrition.push({...duplicate.nutrition[0],protein:400});
a=ans('What was my average protein this week?',duplicate);assert.equal(a.evidence[0].duplicateDays,1);assert.equal(a.evidence[0].values.protein.average,0);
assert.match(ans('What is my average protein?',{nutrition:[]}).text,/no complete day with a known value/);
assert.equal(JSON.stringify(s),initial);
console.log('v7.66 nutrition evidence: exact dated totals, nutrient-specific denominators, measured zero, blanks, partial, duplicates, corrections, target reference, actual effort, noncausal context and no writes passed.');
