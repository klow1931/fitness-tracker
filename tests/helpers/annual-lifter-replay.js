/* Deterministic fictitious athletes. No user records, physiological model,
 * network access, or generated performance claims. Every performed set and
 * recovery report below is a scripted user action, not a Coach prediction. */
'use strict';
const assert=require('node:assert/strict');
const Core=require('../../src/core/loadnote-core'),W=require('../../src/product/workout-session'),R=require('../../src/product/decision-readiness'),S=require('../../src/product/schedule'),C=require('../../src/product/custom-program'),Import=require('../../src/product/custom-program-import'),B=require('../../src/product/program-builder'),CR=require('../../src/product/custom-program-weekly-review'),P=require('../../src/product/program-review'),Cancel=require('../../src/product/program-cancellation'),N=require('../../src/product/nutrition-model'),NC=require('../../src/product/coach-nutrition'),Coach=require('../../src/product/coach-conversation'),Blocks=require('../../src/product/coach-block-review'),Focus=require('../../src/product/coach-personal-next'),Continuity=require('../../src/product/training-continuity'),Integrity=require('../../src/product/data-integrity');
const start='2025-12-29',end='2026-12-28',at=(day,n=0)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10),stamp=(d,h=20)=>d+'T'+String(h).padStart(2,'0')+':00:00.000Z',json=JSON.stringify;
const profiles=[
 {name:'new-lifter',mode:'novice',offset:1,unit:'kg',gaps:[6,17,18,34,35,36],returnWeeks:[7,19,37],bad:[8,20,38],protein:90,calories:1900},
 {name:'strength-lifter',mode:'power',offset:2,unit:'lb',gaps:[8,21,22,39,40,41],returnWeeks:[9,23,42],bad:[10,24,43],protein:150,calories:2600},
 {name:'mixed-training-lifter',mode:'mixed',offset:3,unit:'lb',gaps:[7,19,20,33,34,35],returnWeeks:[8,21,36],bad:[9,22,37],protein:115,calories:2200}
];
const names=['Competition Squat','Competition Bench','Competition Sumo Deadlift','Goblet Squat','Dumbbell Row','Stationary Bike','Plank','Incline Dumbbell Press'];
const catalog=names.map((name,i)=>({id:'annual-lift-'+i,name,aliases:[]}));
const liftKeys=['squat','bench','deadlift'];
function runProfile(profile,{checkpoint=()=>{}}={}){
 const checks={},ledger=new Map(),actual=new Map(),foodRows=new Map();let id=0;
 const check=(ok,label)=>{assert.ok(ok,profile.name+': '+label);checks[label]=(checks[label]||0)+1;};
 const key=()=>profile.name+'-record-'+(++id);
 let roles=[];if(profile.mode==='power')liftKeys.forEach((l,i)=>{roles=R.upsert(roles,{exerciseId:catalog[i].id,role:'competition',competitionLift:l},{now:stamp(start,6),id:profile.name+'-'+l});});
 let state=Core.normalizeState({unit:profile.unit,exerciseCatalog:catalog,exerciseRoles:roles,nutritionTargets:{protein:profile.protein,calories:profile.calories}}),block=null;
 let approved=0,corrections=0,returns=0,reviewed=0,programs=0;
 const round=v=>Math.round(v*100)/100;
 function makeBlock(week,d){
  const blockId=profile.name+'-block-'+week,generated=profile.mode==='power'&&week%8===1,unit=profile.mode==='power'||profile.mode==='mixed'?(week%8===1?'lb':'kg'):profile.unit;
  state.unit=unit;block={id:blockId,week,kind:generated?'reviewed-program':'custom-program'};
  if(profile.mode==='novice'&&week===1){block=null;return;}
  const name=profile.name+' block '+(1+Math.floor((week-1)/4)),before=json(state.workouts);
  if(generated){
   const cfg={version:1,name,structure:week===1?'return':'strength',startDate:d,days:week===1?[1,3,5]:[1,2,4,5],sets:2,sessionMinutes:70,equipmentConfirmed:true,incrementKg:2.5,lifts:Object.fromEntries(liftKeys.map((l,i)=>[l,{name:names[i],exerciseId:catalog[i].id,trainingMaxKg:[100,70,120][i]+Math.floor(week/8)*2.5}]))};
   const opts={asOf:d,now:stamp(d,8),id:blockId};state=B.save(state,B.prepare(state,cfg,opts),{confirmed:true,by:'athlete'},opts);state=B.schedule(state,blockId,{...opts,now:stamp(d,9)});
  }else{
   // Exercise-specific fixed loads, actual versus prescribed RPE kept apart.
   const entries=['Week,Day,Exercise,Type,Sets,Reps,Weight,Unit,RPE,Minutes'];
   for(let w=1;w<=4;w++){
    const days=profile.mode==='power'?[['Tuesday',0,1],['Thursday',2,4],['Saturday',1,0]]:profile.mode==='mixed'?[['Tuesday',5],['Thursday',3,7,5]]:[['Tuesday',3,4],['Saturday',3,7]];
    for(const [day,...ix] of days)for(const i of ix){
     if(i===5){entries.push([w,day,names[i],'cardio','','','','','',20+w*5].join(','));continue;}
     const kg=[75,50,90,15,20,0,0,17.5][i]+(w===4?0:(w-1)*2.5);
     entries.push([w,day,names[i],'strength',w===4?1:2,profile.mode==='power'?5:'8-10',unit==='lb'?round(kg*2.2046226218):kg,unit,w===4?6:7,''].join(','));
    }
   }
   const rows=Import.csv(entries.join('\n')).rows;
   state=C.save(state,C.build(state,{name,startDate:d,weeks:4,unit,rows}),{confirmed:true,id:blockId,source:{kind:'csv',name:'synthetic.csv'},now:stamp(d,8)});
   state=C.schedule(state,blockId,{now:stamp(d,9)});
  }
  programs++;check(json(state.workouts)===before,'program creation preserves history');
  const prefix=(generated?'builder:':'custom:')+blockId+':';
  for(const session of S.list(state.scheduledSessions).filter(x=>x.id.startsWith(prefix)))ledger.set(session.id,{date:session.date,status:'scheduled',programId:blockId});
 }
 function change(session,patch,d){
  const previous=json(state.workouts);state.scheduledSessions=S.change(state.scheduledSessions,session.id,patch,stamp(d,10));
  const record=ledger.get(session.id);if(patch.date)record.date=patch.date;if(patch.status)record.status=patch.status;
  check(json(state.workouts)===previous,'schedule change preserves history');
 }
 function log(d,week,session=null,mode='normal'){
  const planned=session?.prescription?.plannedExercises||[{name:profile.mode==='mixed'?names[5]:names[3],type:profile.mode==='mixed'?'cardio':'strength',minutes:20,sets:[{weight:12.5,reps:8,targetRpe:7}]}],rows=[],expected={strength:0,timed:0,timedSeconds:0,cardio:0,minutes:0,kgReps:0,knownRpe:0,km:0,mi:0,date:d,link:session?.id||null};
  for(const e of planned){
   if(e.type==='cardio'){
    const duration=Number(e.minutes??e.duration??20)-2,distance=profile.mode==='mixed'?3.5:0,distanceUnit=state.unit==='lb'?'mi':'km';
    rows.push({name:e.name,type:'cardio',duration,distance,distanceUnit,cardioDone:true});expected.cardio++;expected.minutes+=duration;if(distance>0)expected[distanceUnit]+=distance;continue;
   }
   const sets=(e.sets||[]).map((set,k)=>{const reps=Number(set.reps||8),load=Number(set.weight||0),weight=state.unit==='lb'?round(load*2.2046226218):load,done=!(mode==='partial'&&k===(e.sets||[]).length-1&&(e.sets||[]).length>1),rpe=week%9===0?'':Math.min(10,Number(set.targetRpe??7)+(profile.bad.includes(week)?2:0));
    if(done){expected.strength++;expected.kgReps+=round(weight/(state.unit==='lb'?2.2046226218:1))*reps;if(rpe!=='')expected.knownRpe++;}
    return {reps,weight,rpe,done};});
   rows.push({name:e.name,type:'strength',sets});
  }
  if(profile.mode==='mixed'&&week%2===0){rows.push({name:names[6],type:'strength',trackBy:'duration',sets:[{duration:30,weight:0,rpe:'',done:true},{duration:25,weight:0,rpe:'',done:false}]});expected.timed++;expected.timedSeconds+=30;}
  // A free-form draft is not a prescribed completion; use explicit performed
  // sets only in this fixture rather than accidentally saving unchecked rows.
  if(!session)for(const row of rows)if(row.sets)row.sets=row.sets.filter(set=>set.done);
  const intent=session?{role:session.role,goal:session.goal,prescription:session.prescription,schedule:{id:session.id,revisionAt:session.revisionAt}}:null;
  const workout=W.fromDraft({unit:state.unit,date:d,rows,sessionIntent:intent},key());
  const before=state.workouts.length;state=W.apply(state,workout,null,null,Core.estimated1RM,key,stamp(d,18));
  const saved=state.workouts.find(w=>w.id===workout.id);actual.set(saved.id,expected);
  if(session)ledger.get(session.id).status='linked';
  check(state.workouts.length===before+1,'exactly one saved workout');
  const strength=saved.exercises.filter(e=>e.type==='strength'&&e.trackBy!=='duration').flatMap(e=>e.sets);
  const timed=saved.exercises.filter(e=>e.trackBy==='duration').flatMap(e=>e.sets);
  check(strength.length===expected.strength&&strength.every(s=>s.done===true)&&timed.length===expected.timed,'confirmed performed sets only');
  check(Math.abs(strength.reduce((n,s)=>n+s.weight*s.reps,0)-expected.kgReps)<0.011,'unit conversion and rep totals');
  check(strength.filter(s=>s.rpe!=null).length===expected.knownRpe,'actual RPE missing versus prescribed');
  check(saved.exercises.filter(e=>e.type==='cardio').reduce((n,e)=>n+e.duration,0)===expected.minutes,'actual cardio minutes');
  if(session&&week===10){
   assert.throws(()=>W.apply(state,{...workout,id:key()},null,null,Core.estimated1RM,key,stamp(d,19)),/already/);checks['duplicate linked workout rejected']=(checks['duplicate linked workout rejected']||0)+1;
  }
  if(!corrections&&week>=29&&strength.length){
   const old=structuredClone(saved),edited=structuredClone(saved),set=edited.exercises.find(e=>e.type==='strength'&&e.trackBy!=='duration').sets[0];set.reps++;
   // Corrections preserve the original RPE and exact captured prescription.
   expected.kgReps+=set.weight;state=W.apply(state,edited,{id:old.id,original:old},null,Core.estimated1RM,key,stamp(d,19));corrections++;
   check(state.workouts.length===before+1&&state.workoutRevisions.length>0,'correction creates revision, not duplicate');
  }
 }
 function nutrition(i,week,d){
  if(profile.gaps.includes(week)||i%11===0)return;
  const complete=i%5!==0,knownProtein=i%19!==0,protein=profile.protein+(i%9)*3-12,kcal=profile.calories+(i%7)*30-90;
  const foods=[{name:'Synthetic meal',serving:'portion',servings:1,calories:kcal,protein:knownProtein?protein:null}];
  const row={date:d,complete,foods,...N.totals(foods)};state.nutrition.unshift(row);foodRows.set(d,{complete,protein:knownProtein?protein:null,calories:kcal});
 }
 function verifyNutrition(d){
  for(const n of [7,28]){
   const from=at(d,1-n),r=NC.review(state,{start:from,end:d,keys:['protein','calories']});
   for(const metric of ['protein','calories']){
    const known=[...foodRows].filter(([day,v])=>day>=from&&day<=d&&v.complete&&v[metric]!=null).map(([,v])=>v[metric]);
    const average=known.length?known.reduce((x,y)=>x+y,0)/known.length:null;
    check(r.values[metric].knownDays===known.length&&(average===null?r.values[metric].average===null:Math.abs(r.values[metric].average-average)<0.00051),'daily complete nutrient windows');
   }
  }
 }
 function query(d,text){
  const before=json(state),reply=Coach.answer(state,text,{asOf:d,now:stamp(d,22),unit:state.unit});
  check(reply&&reply.readOnly===true&&typeof reply.text==='string'&&json(state)===before,'Coach read-only replies');return reply;
 }
 function backup(d){
  const payload=Integrity.addBackupManifest(state,{exportedAt:stamp(d,22),releaseVersion:Core.RELEASE_VERSION});
  const imported=JSON.parse(json(payload));check(Integrity.verifyBackupManifest(imported).verified,'quarterly verified backup');
  const restored=Core.normalizeState(imported);
  check(Integrity.auditImportPreservation(state,restored).status==='pass','quarterly restore preserves collections');
  check(json(restored.workouts)===json(state.workouts),'quarterly restore preserves actual workouts');
  const corrupted=structuredClone(imported);corrupted.workouts[0].notes='changed';
  check(!Integrity.verifyBackupManifest(corrupted).verified,'altered backup rejected');
  state=restored;
 }
 for(let i=0;i<365;i++){
  const d=at(start,i),week=1+Math.floor(i/7),weekday=i%7;
  if(weekday===0&&week<=52&&(week-1)%4===0)makeBlock(week,d);
  nutrition(i,week,d);verifyNutrition(d);
  if(weekday===0&&profile.returnWeeks.includes(week)){
   const expected=[...actual.values()].map(x=>x.date).sort().at(-1),r=Continuity.returnReview(state,{asOf:d,now:stamp(d,12)});
   check(r.last===expected,'return review last actual activity');
   if(profile.mode==='mixed'&&week===21){check(!r.relevant,'recent independent cardio prevents false inactivity claim');}
   else{check(r.relevant&&r.gapDays>=7,'observed interrupted training distinguished from rest');returns++;}
   const f=Focus.inspect(state,{asOf:d,now:stamp(d,12)});check(f.stats.last===expected,'Home and Coach agree on last saved activity');
   query(d,f.question);checkpoint('return-'+week,d,state,f.kind);
  }
  // Cancel remaining future sessions in one reviewed program. Historic logs
  // still belong to that program, not the next plan.
  if(week===47&&weekday===0&&block&&profile.mode==='mixed'){
   const preview=Cancel.inspect(state,{programId:block.id,kind:block.kind,asOf:d});
   const before=json(state.workouts);state=Cancel.cancel(state,preview,{reason:'Synthetic schedule change',confirmed:true,asOf:d,now:stamp(d,10)});
   for(const session of preview.sessions)ledger.get(session.id).status='cancelled';
   check(json(state.workouts)===before,'cancelled program preserves saved history');
  }
  const row=S.list(state.scheduledSessions).find(x=>x.date===d&&x.status==='scheduled');
  if(row){
   if(week===11&&weekday===1)change(row,{date:at(d,1),reason:'Synthetic shift change'},d);
   else if(profile.gaps.includes(week)){
    if(week%2===0||weekday===1)change(row,{status:'skipped',reason:'Synthetic missed workout'},d);
   }else if(week===31&&weekday===3)change(row,{status:'cancelled',reason:'Synthetic calendar change'},d);
   else log(d,week,row,week%7===0?'partial':'normal');
  }else if(!block&&week<=4&&[1,5].includes(weekday)||profile.mode==='mixed'&&week===20&&weekday===6||week%13===0&&weekday===6)log(d,week,null);
  if(weekday===6&&week<=52){
   if(block&&!(profile.mode==='mixed'&&week>=47&&week<=48)&&!profile.gaps.includes(week)){
    const wk=week-block.week+1,opts={programId:block.id,week:wk,asOf:d,now:stamp(d,20)},bad=profile.bad.includes(week);
    if(block.kind==='custom-program'){
     state=CR.save(state,block.id,wk,{sleep:bad?'poor':'adequate',fatigue:bad?'elevated':'usual',soreness:'usual',sessionExperience:bad?'modified':'as-planned'},{...opts,confirmed:true});
     reviewed++;
    }else if(wk<=3){
     opts.recovery={sleep:bad?'worse':'usual',fatigue:bad?'worse':'usual',soreness:'usual',discomfort:'none'};
     const report=P.analyze(state,opts),without=P.analyze({...state,nutrition:[]},opts);
     check(json(report.findings)===json(without.findings),'nutrition alone never changes reviewed lift decisions');
     const choices=Object.fromEntries(liftKeys.map(l=>[l,report.findings[l].decision==='reduce'?'reduce':'keep']));
     const before=json(state.workouts);state=P.apply(state,report,choices,{...opts,confirmed:true});
     check(json(state.workouts)===before,'approved future decisions preserve history');approved++;
    }
   }
   if(week%4===0){
    const focus=Focus.inspect(state,{asOf:d,now:stamp(d,22)});
    query(d,focus.question);query(d,'How much protein did I average over the last 7 days?');
    check(focus.stats.savedWorkouts===actual.size,'daily focus counts actual saved workouts');
   }
   if(week%13===0){backup(d);checkpoint('quarter-'+week,d,state,Focus.inspect(state,{asOf:d,now:stamp(d,22)}).kind);}
  }
 }
 const opts={asOf:end,now:stamp(end,22),unit:state.unit},report=query(end,'Review my training over the past year'),r=report.evidence[0],totals={linked:0,skipped:0,unconfirmed:0,cancelled:0,scheduled:0,ambiguous:0};
 for(const v of ledger.values())totals[v.status==='scheduled'?'unconfirmed':v.status]++;
 const linked=[...actual.values()].filter(x=>x.link),independent=[...actual.values()].filter(x=>!x.link),sum=(list,k)=>list.reduce((n,x)=>n+x[k],0),strength=sum(linked,'strength'),timed=sum(linked,'timed'),cardio=sum(linked,'cardio');
 check(json(r.totals)===json(totals),'annual exact linked/skipped/unconfirmed/cancelled counts');
 check(r.blocks.length===programs&&r.outside===independent.length,'all program blocks and independent workouts');
 check(r.adherence===Math.round(1000*totals.linked/(totals.linked+totals.skipped))/10,'resolved-session adherence only');
 check(r.blocks.reduce((n,b)=>n+b.sets,0)===strength&&r.blocks.reduce((n,b)=>n+b.actual,0)===sum(linked,'knownRpe'),'annual attributed confirmed strength and actual effort');
 check(r.activity.cardioEntries===cardio&&r.activity.cardioMinutes===sum(linked,'minutes')&&r.activity.timedSets===timed&&r.activity.timedSeconds===sum(linked,'timedSeconds'),'annual separate cardio and timed activity');
 check(Math.abs(r.activity.km-sum(linked,'km'))<0.001&&Math.abs(r.activity.mi-sum(linked,'mi'))<0.001,'distance units kept separate');
 check(r.independent.workouts===independent.length&&r.independent.strengthSets===sum(independent,'strength')&&r.independent.activity.cardioEntries===sum(independent,'cardio'),'independent activity not credited to program');
 check(state.workouts.length===actual.size&&new Set(state.workouts.map(w=>w.id)).size===actual.size,'annual saved record uniqueness');
 check(state.nutrition.length===foodRows.size,'annual food records preserved');
 check(Focus.inspect(state,opts).stats.savedWorkouts===actual.size,'year-end recorded workout count');
 query(end,'What should I change next block?');
 checkpoint('end',end,state,'history');
 return {profile:profile.name,days:365,programs,workouts:actual.size,strengthSets:sum([...actual.values()],'strength'),timedSets:sum([...actual.values()],'timed'),cardio:sum([...actual.values()],'cardio'),cardioMinutes:sum([...actual.values()],'minutes'),nutrition:foodRows.size,totals,adherence:r.adherence,returns,reviewed,approved,corrections,checks};
}
module.exports={profiles,runProfile};
