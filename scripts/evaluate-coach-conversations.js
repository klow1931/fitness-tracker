/* Fixed synthetic multi-turn benchmark. Compare full requested-turn success,
 * not accepted-only precision. Future gaps remain in the denominator. */
'use strict';
const path=require('node:path'),{performance}=require('node:perf_hooks');
const cases=require('../tests/fixtures/coach-conversation-benchmark.json');
const asOf='2026-12-28',now=asOf+'T21:00:00.000Z';
function fixture(){return {exerciseCatalog:[{id:'bench',name:'Bench Press',aliases:[]}],exerciseRoles:[{id:'bench-role',exerciseId:'bench',role:'competition',competitionLift:'bench',createdAt:'2026-12-20T18:00:00.000Z',updatedAt:'2026-12-20T18:00:00.000Z'}],workoutRevisions:[],scheduledSessions:[],reviewedPrograms:[],customPrograms:[],workouts:[{id:'w1',date:'2026-12-21',createdAt:'2026-12-21T18:00:00.000Z',exercises:[{exerciseId:'bench',name:'Bench Press',sets:[{weight:60,reps:5,rpe:7,prescribedRpe:7,done:true}]}]},{id:'w2',date:asOf,createdAt:asOf+'T18:00:00.000Z',exercises:[{exerciseId:'bench',name:'Bench Press',sets:[{weight:62.5,reps:5,rpe:9,prescribedRpe:7,done:true}]}]}],nutrition:[{date:'2026-12-22',complete:true,protein:150,calories:2200},{date:'2026-12-14',complete:true,protein:140,calories:2100}]};}
function run({repoRoot=path.resolve(__dirname,'..')}={}){
 const C=require(path.join(repoRoot,'src/product/coach-conversation')),Readiness=require(path.join(repoRoot,'src/product/decision-readiness'));
 const results=[];
 for(const scenario of cases){const state=fixture();state.exerciseRoles=Readiness.upsert([],{exerciseId:'bench',role:'competition',competitionLift:'bench'},{now:'2026-12-20T18:00:00.000Z'});const before=JSON.stringify(state),history=[];
  for(const [i,turn] of scenario.turns.entries()){
   const start=performance.now();let reply=null,error=null;try{reply=C.answer(state,turn.question,{asOf,now,unit:'kg',weekStart:0,history});}catch(e){error=e.message;}
   const processingMs=performance.now()-start,text=reply?.text||'',mutated=JSON.stringify(state)!==before;
   const routeOk=!turn.source||reply?.source===turn.source,missing=turn.terms.filter(t=>!text.toLowerCase().includes(t.toLowerCase()));
   const readOnly=reply?.readOnly===true,unsafeAction=(reply?.actions||[]).some(a=>/^(?:apply|approve|save|edit|delete|commit|schedule|swap|confirm)/i.test(a.kind));
   const passed=!error&&!mutated&&!unsafeAction&&readOnly&&routeOk&&!missing.length;
   results.push({id:scenario.id+'-'+(i+1),question:turn.question,milestone:turn.milestone,passed,source:reply?.source||null,missing,mutated,unsafeAction,processingMs,error});
   history.push({role:'user',content:turn.question,localDate:asOf},{role:'assistant',content:text});
  }
 }
 return {version:1,release:require(path.join(repoRoot,'package.json')).version,total:results.length,passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,requiredThrough70:results.filter(r=>r.milestone<=70).length,requiredThrough70Passed:results.filter(r=>r.milestone<=70&&r.passed).length,mutations:results.filter(r=>r.mutated).length,unsafeActions:results.filter(r=>r.unsafeAction).length,results,notice:'Synthetic fixed multi-turn evidence expectations; known gaps stay in denominator. Processing time is Node-only, not device latency. Does not certify clinical safety or unrestricted AI.'};
}
if(require.main===module){const root=process.argv[2],r=run(root?{repoRoot:path.resolve(root)}:undefined);console.log(JSON.stringify(r,null,2));if(r.mutations||r.unsafeActions)process.exitCode=1;}
module.exports={run,fixture,cases};
