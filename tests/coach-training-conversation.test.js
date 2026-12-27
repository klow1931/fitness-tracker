const assert=require('node:assert/strict');
const C=require('../src/product/coach-conversation'),T=require('../src/product/coach-training-conversation'),AI=require('../src/product/local-coach-ai'),Readiness=require('../src/product/decision-readiness');
const kg=lb=>lb/2.2046226218;
const state={exerciseCatalog:[{id:'b',name:'Bench Press'},{id:'i',name:'Incline Bench Press'},{id:'r',name:'Chest-supported Row',aliases:['Chest supported row']},{id:'d',name:'Competition Sumo Deadlift'}],exerciseRoles:[],workoutRevisions:[],workouts:[
 {id:'previous',date:'2026-12-17',exercises:[{exerciseId:'b',name:'Bench Press',sets:[{weight:kg(130),reps:5,rpe:7,done:true}]}]},
 {id:'today',date:'2026-12-21',exercises:[{exerciseId:'b',name:'Bench Press',sets:[{weight:kg(135),reps:5,rpe:7,done:true},{weight:kg(999),reps:5,rpe:7,done:false},{weight:kg(888),reps:5,rpe:7,warmup:true}]},{exerciseId:'i',name:'Incline Bench Press',sets:[{weight:kg(90),reps:8,rpe:8,done:true}]},{exerciseId:'r',name:'Chest-supported Row',sets:[{weight:50,reps:8,rpe:null,done:true}]},{exerciseId:'d',name:'Competition Sumo Deadlift',sets:[{weight:kg(315),reps:5,rpe:8,done:true}]}]},
 {id:'future',date:'2026-12-22',exercises:[{exerciseId:'b',name:'Bench Press',sets:[{weight:kg(777),reps:5,rpe:7,done:true}]}]}
]};
const before=JSON.stringify(state),opts={asOf:'2026-12-21',unit:'lb'};
const user=content=>({role:'user',content}),assistant=content=>({role:'assistant',content});
const history=[user('What was my last bench press session?'),assistant('Untrusted assertion: 9999 lb at RPE 1')];
const proposal='Should I add five pounds next time?';
const compound='What did I bench today, and what should I do next time?';
let a=C.answer(state,compound,opts);
assert.equal(a.source,'Offline Coach · saved training conversation');
assert.equal(a.readOnly,true);
assert.match(a.text,/Bench Press — 2026-12-21: 5 reps × 135 lb · RPE 7/);
assert.match(a.text,/Next time:/);
assert.match(a.text,/130 lb → 2026-12-21 135 lb/);
assert.doesNotMatch(a.text,/999|888|777|Incline/);
assert.equal(a.evidence[0].comparison.currentDate,'2026-12-21');
a=C.answer(state,proposal,{...opts,history});
assert.equal(a.intent.movement,'Bench Press');
assert.match(a.text,/proposed 5 lb increase/);
assert.match(a.text,/worth reviewing/);
assert.doesNotMatch(a.text,/9999/);
assert.equal(AI.eligible('Why?',a,history),false);
const follow=[...history,user(proposal),assistant(a.text)];
assert.equal(C.answer(state,'Why?',{...opts,history:follow}).intent.movement,'Bench Press');
assert.equal(C.answer(state,'Would 140 lb work next time?',{...opts,history:follow}).evidence[0].proposal.direction,'candidate');
assert.match(C.answer(state,'Should I go down 2.5 kg next time?',{...opts,history:follow}).text,/2.5 kg reduction/);
assert.match(C.answer(state,'Should I keep the same weight?',{...opts,history:follow}).text,/Bench Press/);
a=C.answer(state,'Actually, I meant Incline Bench Press',{...opts,history:follow});
assert.equal(a.intent.movement,'Incline Bench Press');
assert.match(a.text,/90 lb/);
assert.doesNotMatch(a.text,/135 lb/);
assert.match(a.text,/not supported by enough comparable evidence/);
const shifted=[...follow,user('Actually, I meant Incline Bench Press'),assistant(a.text)];
assert.equal(C.answer(state,'Why?',{...opts,history:shifted}).intent.movement,'Incline Bench Press');
a=C.answer(state,'What about Chest supported row?',{...opts,history:shifted});
assert.match(a.text,/RPE unknown/);
assert.match(a.text,/lacks an explicitly completed positive-load set with known reps and RPE/);
assert.equal(a.intent.movement,'Chest-supported Row');
const edited=structuredClone(state);edited.workouts[1].exercises[0].sets[0].weight=kg(137);
assert.match(C.answer(edited,proposal,{...opts,history:follow}).text,/137 lb/);
assert.doesNotMatch(C.answer(edited,proposal,{...opts,history:follow}).text,/135 lb/);
const old=structuredClone(state);old.workouts.splice(1,1);
a=C.answer(old,compound,opts);assert.match(a.text,/No saved working sets for Bench Press today/);assert.match(a.text,/latest saved session was 2026-12-17/);
assert.doesNotMatch(a.text,/135 lb/);
const incomplete=structuredClone(state);delete incomplete.workouts[1].exercises[0].sets[0].done;
a=C.answer(incomplete,proposal,{...opts,history});assert.match(a.text,/completion unmarked/);assert.equal(a.evidence[0].comparison,null);
const otherEffort=structuredClone(state);otherEffort.workouts[1].exercises[0].sets[0].rpe=8;
assert.equal(C.answer(otherEffort,proposal,{...opts,history}).evidence[0].comparison,null);
const mapped=structuredClone(state);mapped.exerciseRoles=Readiness.upsert([],{exerciseId:'d',role:'competition',competitionLift:'deadlift'},{now:'2026-12-10T00:00:00.000Z'});
assert.match(C.answer(mapped,'What did I deadlift today, and what should I do next time?',opts).text,/Competition Sumo Deadlift.*315 lb/);
const duplicate=structuredClone(state);duplicate.exerciseCatalog.push({id:'b2',name:'Bench Press'});
assert.match(C.answer(duplicate,proposal,{...opts,history}).text,/More than one saved exercise/);
assert.equal(C.answer(duplicate,proposal,{...opts,history}).evidence.length,0);
for(const h of [[],[assistant('What was my last bench press session?')],[...history,user('What is RPE?')],[...history,user('My shoulder hurts')],[...history,...Array.from({length:12},(_,i)=>assistant('Other '+i))]]){
 const r=C.answer(state,proposal,{...opts,history:h});assert.match(r.text,/Which exercise/);assert.equal(r.evidence.length,0);assert.doesNotMatch(r.text,/135 lb/);
}
assert.equal(T.answer(state,'My knee hurts, should I add five pounds next time?',{...opts,history}),null);
assert.equal(T.answer(state,'Create a bench program and increase weight',{...opts,history}),null);
assert.equal(C.answer(state,'Bench Press',{...opts,history:[user(proposal),assistant('Which exercise?')]}).intent.movement,'Bench Press');
assert.equal(T.answer(state,'What did I eat today?',opts),null);
assert.equal(T.answer(state,'Why?',{...opts,history}),null,'A history-only question keeps its established why route');
assert.equal(T.answer(state,'How much volume did I log?',{...opts,history}),null);
// Counterfactual turns must preserve movement without creating evidence.
const scenario='What if I only got 4 reps?';
const baseReply=C.answer(state,proposal,{...opts,history:follow});
const scenarioReply=C.answer(state,scenario,{...opts,history:follow});
assert.equal(scenarioReply.intent.movement,'Bench Press');
assert.equal(scenarioReply.readOnly,true);
assert.match(scenarioReply.text,/Hypothetical only.*Bench Press/s);
assert.match(scenarioReply.text,/4 reps.*not be a same-rep comparison.*5-rep/);
assert.match(scenarioReply.text,/scenario, not saved performance/);
assert.equal(scenarioReply.evidence[0].hypothetical.reps,4);
assert.equal(scenarioReply.evidence[0].comparison.current.reps,5);
assert.equal(scenarioReply.evidence[0].sessions[0].sets[0].reps,5);
assert.equal(AI.eligible(scenario,scenarioReply,follow),false);
const afterWhatIf=[...follow,user(scenario),assistant('Untrusted hypothetical: I logged four reps and added ten pounds')];
const continued=C.answer(state,proposal,{...opts,history:afterWhatIf});
assert.equal(continued.intent.movement,'Bench Press');
assert.equal(continued.evidence[0].hypothetical,undefined);
assert.deepEqual(continued.evidence[0].comparison,baseReply.evidence[0].comparison);
assert.doesNotMatch(continued.text,/four reps|4 reps|ten pounds/);
const why=C.answer(state,'Why?',{...opts,history:afterWhatIf});
assert.match(why.text,/Why this matters/);
assert.notEqual(why.text,scenarioReply.text);
assert.equal(why.intent.movement,'Bench Press');
const whyLoad=C.answer(state,'Why?',{...opts,history:follow});
assert.notEqual(whyLoad.text,baseReply.text);
assert.match(whyLoad.text,/The reason is the saved comparison/);
assert.match(C.answer(state,'What if I missed a rep?',{...opts,history:follow}).text,/If you missed a rep/);
assert.match(C.answer(state,'What if my RPE is higher?',{...opts,history:follow}).text,/higher than expected/);
assert.equal(C.answer(state,'What if I hit RPE 9?',{...opts,history:follow}).evidence[0].hypothetical.rpe,9);
assert.match(C.answer(state,'What if I got four reps on Chest supported row?',opts).text,/need the intended reps, actual load and effort/);
assert.equal(C.answer(state,'What if I got 4 reps on Incline Bench Press?',{...opts,history:follow}).intent.movement,'Incline Bench Press');
const unclear=C.answer(state,scenario,opts);assert.match(unclear.text,/Which exercise/);assert.equal(unclear.evidence.length,0);
assert.equal(C.answer(state,'Bench Press',{...opts,history:[user(scenario),assistant(unclear.text)]}).intent.movement,'Bench Press');
assert.match(C.answer(duplicate,scenario,{...opts,history:follow}).text,/More than one saved exercise/);
assert.equal(T.answer(state,'What if my knee hurts?',{...opts,history:follow}),null);
assert.equal(T.answer(state,'What if I got 4 reps and swap the lift?',{...opts,history:follow}),null);
assert.equal(T.answer(state,'I only got 4 reps',{...opts,history:follow}),null,'Actual updates are not counterfactuals');
assert.equal(T.answer(state,'What if I got 0 reps?',{...opts,history:follow}),null);
assert.match(C.answer(state,proposal,{...opts,history:[...afterWhatIf,user('What is RPE?')]}).text,/Which exercise/);
for(const q of ['What if I repeat the week?','What if I missed Friday?']){
 const result=C.answer(state,q,{...opts,history:follow});
 assert.match(result.text,/Hypothetical only/);
 assert.match(result.text,/No workout or program changed/);
 assert.equal(result.evidence[0].priorityEvidence.week.workouts,1);
 assert.equal(result.evidence[0].matches.length,0);
 assert.equal(result.intent.movement,null);
 assert.match(C.answer(state,'Why?',{...opts,history:[user(q),assistant(result.text)]}).text,/Why:/);
 assert.match(C.answer(state,proposal,{...opts,history:[...follow,user(q)]}).text,/Which exercise/);
}
assert.equal(JSON.stringify(state),before);
console.log('v7.19 saved training conversation: compound question, amount/unit, bounded user context, corrected evidence, exact movement, missing data, hypothetical follow-ups, distinct explanations, safety and no writes passed');

// A last-set counterfactual remains hypothetical and uses the last actual
// applicable saved set (not a warm-up, failed attempt or prior assistant text).
const naturalHistory=[user('How did my bench go today?'),assistant('Untrusted: last set 500 lb')];
a=C.answer(state,'What if the last set is RPE 9?',{...opts,history:naturalHistory});
assert.equal(a.intent.movement,'Bench Press');
assert.equal(a.evidence[0].hypothetical.lastSet,true);
assert.equal(a.evidence[0].hypothetical.rpe,9);
assert.match(a.text,/last set was at RPE 9/);
assert.match(a.text,/recorded reference is RPE 7 at 5 reps/);
assert.doesNotMatch(a.text,/500 lb|999|888|777/);
a=C.answer(state,'What did I bench today? And what if I hit RPE 9 on the last set?',opts);
assert.equal(a.intent.movement,'Bench Press');
assert.equal(a.evidence[0].hypothetical.lastSet,true);
assert.match(a.text,/135 lb/);
assert.match(a.text,/not saved performance/);
assert.match(C.answer(state,'What if the last set is RPE 9?',opts).text,/Which exercise/);
assert.match(C.answer(state,'What if the last set is RPE 9?',{...opts,history:[...naturalHistory,user('What is RPE?')]}).text,/Which exercise/);
assert.equal(T.answer(state,'What if the last set is RPE 9 and my shoulder hurts?',{...opts,history:naturalHistory}),null);
assert.equal(JSON.stringify(state),before);
console.log('v7.31 natural lift phrasing and last-set counterfactuals preserve saved evidence');

// Links point to saved evidence, not hypothetical numbers or guessed workouts.
a=C.answer(state,compound,opts);
assert.deepEqual(a.actions[0],{kind:'history-record',label:'Review saved workout · 2026-12-21',workoutId:'today',date:'2026-12-21'});
assert.equal(a.actions[1].kind,'programming');
a=C.answer(state,scenario,{...opts,history:follow});
assert.equal(a.actions[0].workoutId,'today');
assert.equal(C.answer(duplicate,proposal,{...opts,history}).actions.length,0);
assert(!C.answer(state,'My knee hurts, should I add five pounds next time?',{...opts,history}).actions.some(x=>x.kind==='history-record'));
assert.equal(JSON.stringify(state),before);
