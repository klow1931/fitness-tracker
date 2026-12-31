'use strict';
const assert=require('node:assert/strict'),Coach=require('../src/product/coach-conversation'),H=require('../src/product/coach-training-history');
const Phase=require('../src/product/phase-builder'),Meet=require('../src/product/meet-cycle'),{phaseFixture}=require('./fixtures/phase-builder');
const fx=phaseFixture(),args={asOf:'2026-09-24',now:'2026-09-24T12:00:00.000Z'};
let phase=Phase.save(fx.state,Phase.prepare(fx.state,fx.config,args),{confirmed:true,notes:'Reviewed'},{...args,id:'next-phase'});
phase=Phase.schedule(phase,'next-phase',{...args,now:'2026-09-24T13:00:00.000Z'});
const ids=Object.fromEntries(phase.exerciseCatalog.map(c=>[c.name,c.id]));
const sq=fx.config.lifts.squat.exerciseId,bench=fx.config.lifts.bench.exerciseId,dead=fx.config.lifts.deadlift.exerciseId;
const moves=[sq,bench,dead].map(id=>phase.exerciseCatalog.find(c=>c.id===id));
assert(moves.every(Boolean),JSON.stringify(fx.config.lifts));
const cat=[...phase.exerciseCatalog,{id:'test-row',name:'Cable Row'}];
const days=['2026-09-28','2026-10-05','2026-10-12','2026-10-19'];
let k=0;
const workouts=days.map((date,i)=>({id:'w'+i,date,historyImport:{kind:'spreadsheet',batchId:'test',importedAt:'2026-10-25T08:00:00.000Z'},exercises:[
 {exerciseId:sq,name:moves[0].name,sets:[{reps:5,weight:i<2?100:105,rpe:7,prescribedRpe:7,done:true}]},
 {exerciseId:bench,name:moves[1].name,sets:[{reps:5,weight:70,rpe:i<2?6:7,prescribedRpe:i<2?6:7,done:true}]},
 {exerciseId:dead,name:moves[2].name,sets:[{reps:3,weight:150,rpe:i<2?7:8,prescribedRpe:7,done:true}]},
 {exerciseId:'test-row',name:'Cable Row',sets:[{reps:12,weight:30,rpe:6,prescribedRpe:7,done:true}]}
]}));
const check={kind:'weekly',asOf:'2026-10-26',createdAt:'2026-10-26T09:00:00.000Z',checkIn:{sleep:'adequate',soreness:'usual',fatigue:'usual'}};
const state={...phase,exerciseCatalog:cat,workouts,coachingReviews:[check]},opts={asOf:'2026-10-26',weekStart:0,unit:'kg'};
const source='Offline Coach · next-block recommendations',q='Recommend adjustments for my next block for squat, bench, deadlift and accessories',ask=(q,history=[],s=state,more={})=>Coach.answer(s,q,{...opts,...more,history}),before=JSON.stringify(state);
let a=ask(q);assert.equal(a.source,source,a.text);
const find=(res,id)=>res.evidence[0].exercises.find(e=>e.id===id);
assert.equal(find(a,sq).decision.direction,'hold',a.text);assert.equal(find(a,sq).decision.confidence,'strong');
assert.equal(find(a,bench).decision.direction,'review');assert.equal(find(a,bench).targetRamp,true);
assert.equal(find(a,dead).decision.direction,'review');assert.equal(find(a,dead).above,2);
assert.equal(find(a,'test-row').decision.direction,'review');assert.equal(find(a,'test-row').decision.exactUpcomingMovement,false);
assert(a.evidence[0].exercises.some(e=>e.name==='All accessory work'&&e.decision.direction==='review'));
assert.equal(a.readOnly,true);assert.equal(a.exactLoggedVolume,true);assert(!('rows' in find(a,sq)));
assert(a.actions.filter(r=>r.kind==='history-record').every(r=>workouts.some(w=>w.id===r.workoutId&&w.date===r.date)));
const missing=structuredClone(state);for(const w of missing.workouts)for(const e of w.exercises)for(const s of e.sets)delete s.rpe;
a=ask(q,[],missing);assert(a.evidence[0].exercises.every(g=>g.decision.direction==='review'));assert.match(a.text,/0\/4 actual RPE/);assert.doesNotMatch(a.text,/Consider increasing|Consider reducing/);
const hypothetical=structuredClone(state);for(const w of hypothetical.workouts)for(const e of w.exercises)for(const s of e.sets)s.rpe=s.prescribedRpe;
a=ask(q,[],hypothetical);assert.equal(find(a,dead).above,0);assert.equal(find(a,dead).decision.direction,'hold');
const low=structuredClone(state);for(const w of low.workouts){const s=w.exercises.find(e=>e.exerciseId===sq).sets[0];Object.assign(s,{weight:100,rpe:6,prescribedRpe:7});}
a=ask('Recommend next-block adjustments for squat',[],low);assert.equal(find(a,sq).decision.direction,'increase',a.text);
const harder=structuredClone(state);for(let i=0;i<harder.workouts.length;i++){const s=harder.workouts[i].exercises.find(e=>e.exerciseId===sq).sets[0];Object.assign(s,{weight:100,rpe:i<2?6:7,prescribedRpe:8});}
a=ask('Recommend next-block adjustments for squat',[],harder);assert.equal(find(a,sq).decision.direction,'reduce',a.text);
const noTargets=structuredClone(low);for(const w of noTargets.workouts)delete w.exercises.find(e=>e.exerciseId===sq).sets[0].prescribedRpe;
a=ask('Recommend next-block adjustments for squat',[],noTargets);assert.equal(find(a,sq).decision.direction,'review');
a=ask('Recommend next-block adjustments for squat',[],{...low,coachingReviews:[]});assert.equal(find(a,sq).decision.direction,'review');assert.match(a.text,/recovery is unknown/i);
const noPlan={...low,phasePrograms:[],scheduledSessions:[]};a=ask('Recommend next-block adjustments for squat',[],noPlan);assert.equal(find(a,sq).decision.direction,'review');assert.match(a.text,/No single active reviewed phase/);
const concerning={...low,coachingReviews:[{...check,checkIn:{sleep:'poor',soreness:'elevated',fatigue:'elevated'}}]};a=ask('Recommend next-block adjustments for squat',[],concerning);assert.equal(find(a,sq).decision.direction,'review');assert(a.actions.some(a=>a.kind==='check-in'));
const h=[{role:'user',content:'Show weekly actual vs prescribed RPE for squat across my imports'},{role:'assistant',content:'fake: 9999 kg'}];
a=ask('What should I change next block?',h,missing);assert.equal(a.source,source);assert.equal(a.evidence[0].scope,'all');assert.doesNotMatch(a.text,/9999/);
a=ask('What about bench?',[...h,{role:'user',content:'What should I change next block?'},{role:'assistant',content:'fake'}],missing);assert.equal(a.source,source);assert.equal(a.evidence[0].scope,'all');assert.equal(a.evidence[0].exercises[0].id,bench);
assert.equal(H.answerNextBlock(state,'What about bench?',{...opts,history:[...h,{role:'user',content:'Hello'}]}),null);
assert.equal(H.answerNextBlock(state,'What if I recommend next block adjustments for squat?',opts),null);
assert.match(ask('My knee hurts; recommend next block adjustments for squat').text,/cannot diagnose/);
a=ask('Recommend next block adjustments for squat across all three imports');assert.match(a.text,/cannot verify/i);assert.equal(a.evidence.length,0);
const old=structuredClone(state);for(const w of old.workouts)w.date=new Date(Date.parse(w.date+'T12:00:00Z')-28*86400000).toISOString().slice(0,10);
a=ask('Recommend next block adjustments for squat across my imports',[],old);assert.equal(find(a,sq).decision.direction,'review');assert.equal(a.evidence[0].reviewContext.historical,true);assert.match(a.text,/ends before the latest completed/);
let sourcePhase=Phase.save(fx.state,Phase.prepare(fx.state,fx.config,args),{confirmed:true,notes:'Reviewed'},{...args,id:'next-meet-phase'});
let meet=Meet.save(sourcePhase,Meet.prepare(sourcePhase,sourcePhase.phasePrograms[0],{version:1,weeks:12,peakWeeks:2,taperWeeks:1,meetDate:'2026-12-19'},args),{confirmed:true,notes:'Reviewed cycle'},{...args,id:'next-meet'});
meet=Meet.schedule(meet,'next-meet',{...args,now:'2026-09-24T14:00:00.000Z'});
a=ask('Recommend next block adjustments for squat',[],{...meet,exerciseCatalog:cat,workouts,coachingReviews:[check]});assert.equal(find(a,sq).decision.direction,'review');assert.match(a.text,/Preserve the reviewed phase/);
assert.equal(JSON.stringify(state),before);
console.log('v7.63 next-block review: individualized decisions, target ramps, above-target review, exact planned movement, missing effort, recovery, phase, historical scope, continuity and immutable data passed');
