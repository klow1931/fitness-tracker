/* v2.48 — deterministic "today to train" session state. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./schedule'),require('./session-intent'),()=>require('./programming-profile'));
 else root.LoadnoteTodayTraining=factory(root.LoadnoteSchedule,root.LoadnoteIntent,()=>root.LoadnoteProgrammingProfile);
})(typeof globalThis!=='undefined'?globalThis:this,function(Schedule,Intent,profileApi){
 'use strict';
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 // Preview one scheduled strength exposure without reprogramming or touching a draft.
 // Loads stay in stored kg; the UI alone converts to the athlete's chosen units.
 const cleanName=x=>String(x??'').trim().replace(/\s+/g,' ').toLowerCase();
 const known=x=>x!=null&&String(x).trim()!==''&&Number.isFinite(Number(x));
 const validLoad=x=>known(x)&&Number(x)>=0;
 const validReps=x=>known(x)&&Number.isInteger(Number(x))&&Number(x)>0;
 const validRpe=x=>known(x)&&Number(x)>=1&&Number(x)<=10;
 function sameExercise(planned,logged){
  if(!logged||logged.type==='cardio'||logged.type==='practice'||logged.trackBy==='duration')return false;
  if((planned.loadConvention||'total')!==(logged.loadConvention||'total'))return false;
  if(planned.exerciseId)return logged.exerciseId===planned.exerciseId;
  return !logged.exerciseId&&cleanName(logged.name)===cleanName(planned.name);
 }
 function previousStrength(state,planned,day,{includeToday=false,target=null}={}){
  const cutoff=day+'T23:59:59.999Z';
  // If a historical result was corrected AFTER this view's date, skip it
  // instead of leaking the future correction into an earlier preview.
  const revisedLater=new Set((state?.workoutRevisions||[])
   .filter(r=>r?.workoutId!=null&&typeof r.recordedAt==='string'&&r.recordedAt>cutoff)
   .map(r=>String(r.workoutId)));
  const before=(state?.workouts||[]).filter(w=>Schedule.date(w?.date)&&(w.date<day||(includeToday&&w.date===day))&&(!w.createdAt||typeof w.createdAt==='string'&&w.createdAt<=cutoff))
   .sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  const seen=new Set(),duplicates=new Set();
  for(const workout of before){const id=String(workout.id??'');if(seen.has(id))duplicates.add(id);seen.add(id);}
  for(const workout of before){
   if(!workout.id||duplicates.has(String(workout.id))||revisedLater.has(String(workout.id)))continue;
   const matched=(workout.exercises||[]).filter(e=>sameExercise(planned,e));
   if(matched.length!==1)continue;
   const working=(matched[0].sets||[]).filter(s=>validLoad(s?.weight)&&validReps(s?.reps)&&!s.warmup&&!s.isWarmup&&s.type!=='warmup'&&!s.skipped&&!s.failed&&!['skipped','failed','warmup','incomplete'].includes(s.status)&&s.done!==false&&s.completed!==false);
   // A back-off does not erase a matching top set in this exposure. Do not
   // search older outings or prefer a set merely because its RPE was recorded.
   let set=working.at(-1);
   if(target)for(let i=working.length-1;i>=0;i--){
    const candidate=working[i];
    if(matchesDose(target,Number(candidate.weight),Number(candidate.reps))){set=candidate;break;}
   }
   if(set)return {date:workout.date,weightKg:Number(set.weight),reps:Number(set.reps),rpe:validRpe(set.rpe)?Number(set.rpe):null};
  }
  return null;
 }
 function matchesDose(target,weight,reps){
  return Intent.sameSet({
   weight:target.weightKg,reps:target.reps,
   ...(target.minReps!=null&&target.maxReps!=null?{minReps:target.minReps,maxReps:target.maxReps}:{})
  },{weight,reps},'reps');
 }
 // A same-dose prior set is a check against the current plan, not an
 // adaptive proposal. A single set never justifies a new load or a plan write.
 function recommendation(state,planned,target,prior,day){
  const noData=reason=>({kind:'insufficient',reason});
  try{
   if(state?.programmingProfiles?.length){
    const Profile=profileApi();
    if(!Profile)return noData('Your training restrictions could not be checked. Review the plan before changing the load.');
    const profile=Profile.current(state.programmingProfiles,day+'T23:59:59.999Z')?.context;
    if(profile&&(Profile.intakeHold(profile)||profile.intake?.activity==='within-reported-limits'||profile.avoidedExerciseIds.includes(planned.exerciseId)))
     return {kind:'review',reason:'Your profile has a restriction that needs review. This set comparison does not clear it.'};
   }
  }catch{return noData('Your training restrictions could not be checked. Review the plan before changing the load.');}
  if(!prior)return noData('No saved working set matches this exercise and load setup. Log a comparable set before adjusting.');
  if(Date.parse(day)-Date.parse(prior.date)>28*86400000)return noData('The last recorded set is more than four weeks old. Log a recent comparable set before adjusting.');
  if(!matchesDose(target,prior.weightKg,prior.reps))return noData('The last set used different weight or reps. It does not support changing this target.');
  if(target.targetRpe==null)return noData('This planned set has no effort target, so there is no effort comparison to make.');
  if(prior.rpe==null)return noData('Effort was not recorded for that set. Log how hard a comparable set feels before adjusting.');
  if(prior.rpe>target.targetRpe)return {kind:'review',reason:'The last comparable set felt harder than the planned effort. Review the target before training.'};
  return {kind:'keep',reason:'The last comparable set was at or below the planned effort. One set is not enough to raise the load.'};
 }
 function sessionContext(state,session,day,{includeToday=false}={}){
  if(!session?.prescription?.plannedExercises)return null;
  for(const planned of session.prescription.plannedExercises){
   if(planned?.type==='cardio'||planned?.type==='practice'||planned?.trackBy==='duration'||!planned?.name)continue;
   const first=(planned.sets||[]).find(s=>validLoad(s?.weight)&&validReps(s?.reps));
   if(!first)continue;
   const target={weightKg:Number(first.weight),reps:Number(first.reps),...(validReps(first.minReps)&&validReps(first.maxReps)?{minReps:Number(first.minReps),maxReps:Number(first.maxReps)}:{}),targetRpe:validRpe(first.targetRpe)?Number(first.targetRpe):null};
   const previous=previousStrength(state,planned,day,{includeToday,target});
   return {name:planned.name,exerciseId:planned.exerciseId||null,loadConvention:planned.loadConvention||'total',target,previous,
    previousMatchesTarget:!!previous&&matchesDose(target,previous.weightKg,previous.reps),
    recommendation:recommendation(state,planned,target,previous,day),
    notice:'The target is the current scheduled prescription; last performance is a prior recorded set, not an automatic progression recommendation.'};
  }
  return null;
 }
 function inspect(state,{day,draft=null}={}){
  if(!Schedule.date(day))throw Error('Choose a valid training date');
  const current=Schedule.list(state?.scheduledSessions||[]).filter(s=>s.date===day);
  const workouts=state?.workouts||[],draftScheduleId=draft?.sessionIntent?.schedule?.id||null;
  const loggedToday=workouts.filter(w=>w?.date===day&&Array.isArray(w.exercises)&&w.exercises.length>0).length;
  const sessions=current.map(s=>{
    const linked=workouts.filter(w=>w?.sessionIntent?.schedule?.id===s.id);
    const status=linked.length===1?'completed':linked.length>1?'ambiguous':s.status;
    const plannedExercises=s.prescription?.plannedExercises||[];
    return {id:s.id,name:s.name,date:s.date,status,role:s.role||'unspecified',goal:s.goal||'',revisionAt:s.revisionAt,
      exerciseCount:plannedExercises.length,setCount:plannedExercises.reduce((n,e)=>n+(e.type==='cardio'?1:(e.sets||[]).length),0),
      exercises:plannedExercises.slice(0,4).map(e=>({name:e.name,sets:e.type==='cardio'?1:(e.sets||[]).length})),
      draftOpen:draftScheduleId===s.id,workoutId:linked.length===1?linked[0].id:null,performanceContext:sessionContext(state,s,day)};
  });
  const openDraft=!!(draft&&((draft.rows||[]).some(r=>r.name||(r.sets||[]).some(s=>s.reps||s.duration||s.weight||s.rpe))||draftScheduleId));
  const active=sessions.find(s=>s.draftOpen)||sessions.find(s=>s.status==='scheduled')||null;
  const completed=sessions.filter(s=>s.status==='completed').length;
  let upcoming=null;
  if(!active&&!openDraft){
   const linkedIds=new Set(workouts.map(w=>w?.sessionIntent?.schedule?.id).filter(Boolean));
   const next=Schedule.list(state?.scheduledSessions||[],day+'T23:59:59.999Z').find(s=>s.date>day&&s.status==='scheduled'&&!linkedIds.has(s.id));
   const context=next&&sessionContext(state,next,day,{includeToday:true});
   if(context)upcoming={id:next.id,name:next.name,date:next.date,performanceContext:context};
  }
  // A scheduled draft from another day is still recoverable work, not a
  // license to replace it with today's scheduled session.
  return {version:1,day,sessions,active,upcoming,openDraft,unlinkedDraft:openDraft&&!sessions.some(s=>s.draftOpen),completed,loggedToday,
    summary:active?.draftOpen?'Workout in progress':openDraft?'Unfinished workout ready to resume':active?'Today’s scheduled workout is ready':completed?'Today’s scheduled training is logged':loggedToday?'Training logged today':'No workout is scheduled today'};
 }
 return {inspect,sessionContext,previousStrength};
});
