'use strict';
const assert=require('node:assert/strict'),Coach=require('../src/product/coach-conversation'),H=require('../src/product/coach-training-history'),F=require('../src/product/coach-followthrough'),S=require('../src/product/schedule'),{transition,finalBlock,catalog,stamp}=require('./fixtures/coach-training-context');
const q='How was my training this week?',opts={asOf:'2026-10-18',now:stamp('2026-10-18',21),weekStart:0,unit:'kg'};
const s=transition(),before=JSON.stringify(s),recap=Coach.answer(s,q,opts);
assert.equal(recap.source,'Offline Coach · current training context');assert.equal(recap.evidence[0].program.id,'current-strength');assert.equal(recap.evidence[0].programWeek,2);assert.equal(recap.evidence[0].counts.completed,4);assert.equal(recap.evidence[0].otherUnresolved,2);assert.match(recap.text,/4\/4 scheduled sessions completed/);assert.doesNotMatch(recap.text,/Old personal program/);assert.equal(F.inspect(s,opts).program.id,'current-strength');assert.equal(Coach.answer(s,'How did this week go?',opts).evidence[0].program.id,'current-strength');
assert.equal(Coach.answer(s,'What program am I on?',opts).evidence[0].program.id,'current-strength');
const resolved=structuredClone(s);
for(const r of S.rows(resolved.scheduledSessions,resolved.workouts,{asOf:opts.asOf}).filter(r=>r.id.startsWith('custom:')&&r.state==='unconfirmed'))resolved.scheduledSessions=S.change(resolved.scheduledSessions,r.id,{status:'skipped',reason:'Synthetic confirmation'},stamp(opts.asOf,20));
const second=Coach.answer(resolved,q,opts).evidence[0];assert.equal(second.otherUnresolved,0);assert.equal(second.counts.completed,4);assert.equal(second.program.id,'current-strength');assert.equal(JSON.stringify(s),before);
const old=Coach.answer(s,'How was my training last week?',{...opts,asOf:'2026-09-28',now:stamp('2026-09-28',21)});assert.equal(old.evidence[0].program.id,'old-personal');
const end=finalBlock(),endOpts={...opts,asOf:'2026-12-28',now:stamp('2026-12-28',21)},endBefore=JSON.stringify(end);
const ask=(state,text='What should I change for squat next block?')=>Coach.answer(state,text,endOpts);
let r=ask(end),g=r.evidence[0].exercises[0];assert.equal(ask(end,'What should I change next block?').evidence[0].exercises.find(x=>x.id===catalog[0].id).paired,22);assert.equal(g.actual,22);assert.equal(g.targets,22);assert.equal(g.paired,22);assert.equal(g.decision.direction,'review');assert.match(r.text,/22 exact saved Calendar targets/);
for(const query of ['Should I add a set to my squat next block?','Should I do fewer sumo deadlift sets next block?','Should I keep bench press volume the same next block?']){
 const result=ask(end,query);assert.equal(result.source,'Offline Coach · next-block recommendations',query);assert(result.evidence[0].exercises[0].paired>0,query);
}
assert.equal(H.answerNextBlock(end,'What if I add a set to my squat next block?',endOpts),null);
assert.equal(H.answerNextBlock(end,'Add a set to my squat next block',endOpts),null);
for(const [label,tamper] of [
 ['forged prescription',w=>w.sessionIntent.prescription.plannedExercises[0].sets[0].targetRpe=2],
 ['wrong revision',w=>w.sessionIntent.schedule.revisionAt=stamp('2026-11-29')],
 ['different exercise',w=>w.exercises.find(e=>e.exerciseId===catalog[0].id).exerciseId='different'],
 ['extra set',w=>w.exercises[0].sets.push(structuredClone(w.exercises[0].sets[0]))],
 ['different dose',w=>w.exercises[0].sets[0].weight+=5],
 ['retrospective capture',w=>w.createdAt=stamp('2026-11-29')],
 ['reported deviation',w=>w.sessionIntent.deviationReason='changed-load'],
 ['duplicate exercise identity',w=>w.exercises.push(structuredClone(w.exercises[0]))],
 ['missing link',w=>delete w.sessionIntent.schedule],
 ['unmarked',w=>delete w.exercises[0].sets[0].done]
]){
 const t=structuredClone(end),w=t.workouts.find(w=>w.exercises[0].exerciseId===catalog[0].id);tamper(w);
 assert(ask(t).evidence[0].exercises[0].paired<22,label);
}
const t=structuredClone(end),w=t.workouts.find(w=>w.exercises[0].exerciseId===catalog[0].id);t.workouts.push({...structuredClone(w),id:'duplicate'});
assert(ask(t).evidence[0].exercises[0].paired<22,'ambiguous duplicate link');
const missing=structuredClone(end);delete missing.workouts.find(w=>w.exercises[0].exerciseId===catalog[0].id).exercises[0].sets[0].rpe;
const m=ask(missing).evidence[0].exercises[0];assert.equal(m.targets,22);assert.equal(m.paired,21);
assert.equal(JSON.stringify(end),endBefore);
console.log('v7.64: current program transition, exact week recap, scoped unresolved history, 22 schedule target pairs, natural next-block questions, and ambiguous/mismatched links passed');
