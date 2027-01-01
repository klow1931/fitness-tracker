/* v2.51 — deterministic continuity from saved training to the next scheduled session. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./schedule'),require('./session-intent'));
 else root.LoadnoteTrainingContinuity=factory(root.LoadnoteSchedule,root.LoadnoteIntent);
})(typeof globalThis!=='undefined'?globalThis:this,function(Schedule,Intent){
 'use strict';
 const validRpe=x=>Number.isFinite(Number(x))&&Number(x)>=1&&Number(x)<=10;
 const strengthSets=workout=>(workout?.exercises||[]).filter(e=>e.type!=='cardio').flatMap(e=>{
   const measure=e.trackBy==='duration'?'duration':'reps';
   return (e.sets||[]).filter(s=>Number(s?.[measure])>0);
 });
 function scheduleMeta(state,session){
   if(!session)return null;
   const raw=(state?.scheduledSessions||[]).find(r=>r.id===session.id),first=raw?.revisions?.[0]?.context;
   const planned=session.prescription?.plannedExercises||[];
   return {...session,
     exerciseCount:planned.length,
     setCount:planned.reduce((n,e)=>n+(e.type==='cardio'?1:(e.sets||[]).length),0),
     revisionCount:raw?.revisions?.length||1,
     originalDate:first?.date||session.date,
     rescheduled:!!first?.date&&first.date!==session.date
   };
 }
 function evidence(workout){
   if(!workout)return null;
   const sets=strengthSets(workout),rpeSets=sets.filter(s=>validRpe(s.rpe)).length;
   const comparison=Intent.compare(workout),linked=!!workout.sessionIntent?.schedule?.id;
   const reason=workout.sessionIntent?.deviationReason||'none';
   const partial=!!comparison&&comparison.completedSets<comparison.plannedSets;
   const modifiedComplete=!!comparison&&!partial&&comparison.exactSets<comparison.plannedSets;
   return {
     linked,scheduleId:workout.sessionIntent?.schedule?.id||null,
     comparison,actualStrengthSets:sets.length,rpeSets,rpeCoverage:sets.length?Math.round(rpeSets/sets.length*1000)/10:null,
     partial,modifiedComplete,deviationReason:reason,deviationLabel:Intent.DEVIATION_REASONS?.[reason]||reason,
     deviationNotes:workout.sessionIntent?.deviationNotes||'',
     evidenceReady:linked&&sets.length>0&&!!comparison
   };
 }
 function inspect(state,{asOf,workoutId=null}={}){
   if(!Schedule.date(asOf))throw Error('Choose a valid continuity date');
   const workouts=state?.workouts||[],linkedIds=new Set(workouts.map(w=>w?.sessionIntent?.schedule?.id).filter(Boolean));
   const sessions=Schedule.list(state?.scheduledSessions||[]);
   const unresolvedOverdue=sessions.filter(s=>s.status==='scheduled'&&s.date<asOf&&!linkedIds.has(s.id)).map(s=>scheduleMeta(state,s));
   const upcoming=sessions.filter(s=>s.status==='scheduled'&&s.date>=asOf&&!linkedIds.has(s.id)).map(s=>scheduleMeta(state,s));
   const workout=workoutId==null?null:workouts.find(w=>String(w.id)===String(workoutId))||null;
   const workoutEvidence=evidence(workout);
   return {version:1,asOf,workoutId:workout?.id||null,workoutEvidence,
     unresolvedOverdue,next:upcoming[0]||null,upcomingCount:upcoming.length,
     notice:'Past scheduled sessions without a linked workout stay unresolved until the athlete marks them skipped, cancelled, rescheduled, or logs the session. Loadnote does not silently count them as missed.'};
 }
 // Read-only Calendar context for a conversation about missed training. Use
 // the visible training-week preference without rewriting program dates.
 const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
 const move=(iso,n)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 const weekday=iso=>(new Date(iso+'T12:00:00Z').getUTCDay()+6)%7;
 function referenceDate(asOf,when,{hypothetical=false,after=false}={}){
   if(!Schedule.date(asOf))return null;
   if(Schedule.date(when))return when;
   if(when==='today')return asOf;
   if(when==='yesterday')return move(asOf,-1);
   if(when==='tomorrow')return move(asOf,1);
   const modifier=typeof when==='string'?when.match(/^(last|next) (.+)$/):null;
   const index=days.findIndex(d=>d.toLowerCase()===(modifier?.[2]||when));
   if(index<0)return null;
   const delta=(index-weekday(asOf)+7)%7;
   return move(asOf,modifier?.[1]==='last'?(delta?delta-7:-7):modifier?.[1]==='next'?(delta||7):hypothetical||after?delta:delta?delta-7:0);
 }
 function conversation(state,{asOf,when=null,hypothetical=false,moveTo=null,weekStartsOn=0,previousWeek=false}={}){
   if(!Schedule.date(asOf))throw Error('Choose a valid continuity date');
   if(!Number.isInteger(weekStartsOn)||weekStartsOn<0||weekStartsOn>6)weekStartsOn=0;
   const from=move(asOf,-((weekday(asOf)-weekStartsOn+7)%7)-(previousWeek?7:0)),to=move(from,6);
   const rows=Schedule.rows(state?.scheduledSessions||[],state?.workouts||[],{asOf});
   const summarize=s=>({id:s.id,date:s.date,name:s.name,state:s.state,role:s.role,roleLabel:Intent.SESSION_ROLES[s.role]||'Not specified',
    exercises:(s.prescription?.plannedExercises||[]).slice(0,3).map(e=>e.name),workoutCount:s.workoutIds.length,workoutIds:s.workoutIds.map(String)});
   const date=referenceDate(asOf,when,{hypothetical}),destination=referenceDate(asOf,moveTo,{after:true});
   const week=rows.filter(s=>s.date>=from&&s.date<=to),counts={completed:0,skipped:0,cancelled:0,unconfirmed:0,scheduled:0};
   for(const row of week)counts[row.state]++;
   const upcoming=rows.filter(s=>s.state==='scheduled'&&s.date>=asOf&&s.date!==date);
   const remaining=week.filter(s=>s.state==='scheduled'&&s.date>=asOf);
   return {asOf,from,to,weekStartsOn,previousWeek,counts,date,destination,
    matches:date?rows.filter(s=>s.date===date).map(summarize):[],
    recentUnconfirmed:rows.filter(s=>s.state==='unconfirmed'&&s.date>=move(asOf,-14)).slice(-3).map(summarize),
    next:upcoming.slice(0,3).map(summarize),
    remainingDays:new Set(remaining.map(s=>s.date)).size,remaining:remaining.slice(0,4).map(summarize),
    conflicts:destination?rows.filter(s=>s.date===destination&&['scheduled','completed','unconfirmed'].includes(s.state)).map(summarize):[]};
 }

 // Review evidence only: same exercise identity is not proof that a planned
 // session or its prescribed dose was completed. Never link or count it as such.
 const norm=x=>String(x??'').trim().replace(/\s+/g,' ').toLowerCase();
 const working=e=>!!e&&(e.type==='strength'||!e.type)&&e.trackBy!=='duration';
 const recorded=s=>s&&!s.skipped&&!s.warmup&&s.type!=='warmup'&&s.done!==false&&s.completed!==false&&Number.isInteger(Number(s.reps))&&Number(s.reps)>0;
 const confirmed=s=>s.done===true||s.completed===true;
 function priorityEvidence(state,report,{sessionId=null,phaseProtected=false,ambiguous=false,capacity=null,capacityRemaining=false,knownAt=null,dayEnd}={}){
   const {asOf,from,to,destination}=report;
   const rows=Schedule.rows(state?.scheduledSessions||[],state?.workouts||[],{asOf,knownAt,dayEnd});
   // Include actual current corrected logs, independent or linked, never
   // future records, and avoid interpreting historical gaps as missed work.
   const ids=new Map();for(const w of state.workouts||[]){
     if(!w?.id||!Schedule.date(w.date)||w.date>asOf)continue;
     const id=String(w.id);ids.set(id,ids.has(id)?null:w);
   }
   const actual=[...ids.values()].filter(Boolean);
   const catalog=(state.exerciseCatalog||[]),owners=new Map();
   for(const c of catalog)for(const name of new Set([c.name,...(Array.isArray(c.aliases)?c.aliases:[])].map(norm).filter(Boolean))){
     if(!owners.has(name))owners.set(name,[]);
     owners.get(name).push(c);
   }
   const identity=e=>{
     if(!working(e)||!norm(e.name))return null;
     if(e.exerciseId!=null&&String(e.exerciseId).trim())return 'id:'+String(e.exerciseId);
     const matches=owners.get(norm(e.name))||[];
     if(matches.length===1&&matches[0].id!=null)return 'id:'+String(matches[0].id);
     return matches.length===0?'name:'+norm(e.name):null;
   };
   const logs=actual.map(w=>{
     const movements=(w.exercises||[]).filter(working).map(e=>{
       const sets=(e.sets||[]).filter(recorded);
       return {key:identity(e),name:e.name,sets:sets.length,confirmed:sets.filter(confirmed).length,
         knownEffort:sets.filter(s=>validRpe(s.rpe)).length,highEffort:sets.filter(s=>validRpe(s.rpe)&&Number(s.rpe)>=9).length};
     }).filter(e=>e.sets);
     return {id:String(w.id),date:w.date,linked:!!w.sessionIntent?.schedule?.id,scheduleId:w.sessionIntent?.schedule?.id||null,
       fatigueReported:w.sessionIntent?.deviationReason==='fatigue',movements,sets:movements.reduce((n,e)=>n+e.sets,0)};
   }).filter(w=>w.sets>0).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
   const weekLogs=logs.filter(w=>w.date>=from&&w.date<=to);
   const recent=logs.filter(w=>w.date>=move(asOf,-6));
   const recentDemand=recent.flatMap(w=>w.movements.map(e=>({...e,date:w.date,workoutId:w.id})));
   const reports=(state.coachingReviews||[]).filter(r=>r?.kind==='weekly'&&Schedule.date(r.asOf)&&r.asOf>=move(asOf,-6)&&r.asOf<=asOf&&
    typeof r.createdAt==='string'&&Number.isFinite(Date.parse(r.createdAt))&&(knownAt?Date.parse(r.createdAt)<=Date.parse(knownAt):r.createdAt.slice(0,10)<=asOf)&&r.checkIn&&
    ['unknown','adequate','poor'].includes(r.checkIn.sleep)&&['unknown','usual','elevated'].includes(r.checkIn.soreness)&&['unknown','usual','elevated'].includes(r.checkIn.fatigue))
    .sort((a,b)=>a.asOf.localeCompare(b.asOf)||a.createdAt.localeCompare(b.createdAt));
   const check=reports.at(-1),checkIn=check?{date:check.asOf,sleep:check.checkIn.sleep,soreness:check.checkIn.soreness,fatigue:check.checkIn.fatigue}:null;
   const concern=!!checkIn&&(checkIn.sleep==='poor'||checkIn.soreness==='elevated'||checkIn.fatigue==='elevated')||recent.some(w=>w.fatigueReported);
   const plannedKeys=r=>[...new Map((r.prescription?.plannedExercises||[]).filter(working).map(e=>[identity(e),e.name]).filter(([key])=>key)).entries()];
   const plans=new Map(rows.map(r=>[r.id,plannedKeys(r)]));
   const candidates=rows.filter(r=>r.date>=from&&r.date<=to&&r.date>=asOf&&r.state==='scheduled');
   const compare=(r,day=r.date)=>{
     const keys=plans.get(r.id)||[],names=new Map(keys);
     const matchingLogs=logs.filter(w=>w.date>=from&&w.date<=to||w.date===r.date);
     const matches=matchingLogs.flatMap(w=>w.movements.filter(e=>e.key&&names.has(e.key)).map(e=>({workoutId:w.id,date:w.date,linked:w.linked,
       key:e.key,matchingMovement:names.get(e.key),sets:e.sets,confirmed:e.confirmed,knownEffort:e.knownEffort,highEffort:e.highEffort})));
     const sameDay=matches.filter(m=>m.date===r.date&&!m.linked);
     const recentMatch=recentDemand.filter(e=>e.key&&names.has(e.key)&&e.date>=move(day,-2)&&e.date<=day);
     const upcomingOverlap=rows.filter(other=>other.id!==r.id&&other.state==='scheduled'&&other.date>=asOf&&other.date>=move(day,-1)&&other.date<=move(day,7)&&
       (plans.get(other.id)||[]).some(([key])=>names.has(key))).map(other=>({id:other.id,date:other.date,name:other.name,role:other.role}));
     const adjacent=upcomingOverlap.filter(other=>other.date<=move(day,1));
     const covered=keys.filter(([key,name])=>matches.some(m=>m.key===key&&m.confirmed>0)).length;
     const primary=['heavy-exposure','testing','volume','technique'].includes(r.role);
     const overlaps=matches.length>0||recentMatch.length>0||adjacent.length>0;
     const identityComplete=(r.prescription?.plannedExercises||[]).filter(working).every(e=>identity(e));
     // Ordering is a review queue, not a prescription or recovery ranking.
     // Do not prefer a heavy session merely because it is heavy.
     const category=phaseProtected||ambiguous||concern?'review-protected':!keys.length||!identityComplete?'unknown':
       overlaps?'review-overlap':primary&&weekLogs.length?'review-first':'review-role';
     return {id:r.id,date:r.date,name:r.name,role:r.role,category,nearDate:day,plannedMovements:keys.map(([,name])=>name),
       coveredMovements:covered,matchingSets:matches.reduce((n,m)=>n+m.sets,0),sameDayUnlinked:sameDay,
       matchingWorkouts:[...new Map(matches.map(m=>[m.workoutId,{id:m.workoutId,date:m.date,linked:m.linked}])).values()],
       recentMatch:recentMatch.map(e=>({date:e.date,name:e.name,sets:e.sets,highEffort:e.highEffort,workoutId:e.workoutId})),adjacent,upcomingOverlap};
   };
   const rank={'review-first':0,'review-role':1,'review-overlap':1,unknown:1,'review-protected':1};
   const canOrder=weekLogs.length>0&&!phaseProtected&&!ambiguous&&!concern;
   const queue=candidates.map(r=>compare(r)).sort((a,b)=>(canOrder?rank[a.category]-rank[b.category]:0)||a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
   const selected=rows.find(r=>r.id===sessionId);
   const missed=selected?compare(selected,destination&&destination>=asOf?destination:asOf):null;
   const highEffort=recentDemand.reduce((n,e)=>n+e.highEffort,0),knownEffort=recentDemand.reduce((n,e)=>n+e.knownEffort,0),sets=recentDemand.reduce((n,e)=>n+e.sets,0);
   const dayCount=new Set(weekLogs.map(w=>w.date)).size;
   return {from,to,asOf,week:{workouts:weekLogs.length,days:dayCount,independent:weekLogs.filter(w=>!w.linked).length,
     sets:weekLogs.reduce((n,w)=>n+w.sets,0)},recent:{from:move(asOf,-6),sets,knownEffort,highEffort,
     fatigueReports:recent.filter(w=>w.fatigueReported).map(w=>({id:w.id,date:w.date}))},checkIn,concern,phaseProtected,ambiguous,
     capacity:capacityRemaining?capacity:null,remainingDays:report.remainingDays,queue:queue.slice(0,12),missed,
     notice:'Observed working-set entries only; unmarked completion and missing effort remain unknown. Exact movement overlap is not prescription completion or a recovery score.'};
 }
 // Both strength/timed sets and the logger's exercise-level cardio
 // observations are actual saved activity. Planned, failed and warmup-only
 // rows are never enough to establish a return or milestone.
 const positive=v=>(typeof v==='number'||typeof v==='string'&&v.trim())&&Number.isFinite(Number(v))&&Number(v)>0;
 const performed=v=>v&&v.done!==false&&v.completed!==false&&!v.skipped&&!v.failed&&!v.warmup&&!v.isWarmup&&!['skipped','failed','warmup','incomplete'].includes(v.status)&&v.type!=='warmup';
 function hasRecordedActivity(workout){
   return (workout?.exercises||[]).some(e=>e&&((e.type==='cardio'&&performed(e)&&[e.duration,e.distance].some(positive))||
     (e.sets||[]).some(s=>performed(s)&&[s.reps,s.duration,s.distance].some(positive))));
 }
 // A missing log is not proof of detraining. Derive a dated observation, then
 // keep reported absence, saved outcomes and the current prescription separate.
 function returnReview(state,{asOf,now=new Date().toISOString(),dayEnd,reportedDays=null}={}){
   if(!Schedule.date(asOf)||!Number.isFinite(Date.parse(now)))throw Error('Choose a valid return date');
   const end=Schedule.dayBoundary(asOf,dayEnd),cutoff=now<end?now:end;
   const Readiness=typeof module==='object'&&module.exports?require('./decision-readiness'):globalThis.LoadnoteReadiness;
   const Follow=typeof module==='object'&&module.exports?require('./coach-followthrough'):globalThis.LoadnoteCoachFollowthrough;
   const Lifecycle=typeof module==='object'&&module.exports?require('./program-lifecycle'):globalThis.LoadnoteProgramLifecycle;
   const Today=typeof module==='object'&&module.exports?require('./today-training'):globalThis.LoadnoteTodayTraining;
   const dup=new Set(),seen=new Set();
   for(const w of state.workouts||[]){const id=String(w.id);if(seen.has(id))dup.add(id);seen.add(id);}
   const logs=Readiness.workoutsAt(state,asOf,cutoff,false).workouts.filter(w=>w.id&&!dup.has(String(w.id))&&(w.createdAt==null||Number.isFinite(Date.parse(w.createdAt))&&Date.parse(w.createdAt)<=Date.parse(cutoff)));
   const actual=logs.filter(hasRecordedActivity);
   const last=actual.at(-1)?.date||null,gapDays=last?Math.round((Date.parse(asOf)-Date.parse(last))/86400000):null;
   const from=last?move(last,1):reportedDays?move(asOf,-reportedDays):null;
   const rows=Schedule.rows(Schedule.validate(state.scheduledSessions||[]),logs,{asOf,knownAt:cutoff,dayEnd:end});
   const counts={skipped:0,unconfirmed:0,cancelled:0,completed:0};
   for(const r of rows)if(from&&r.date>=from&&r.date<asOf&&Object.hasOwn(counts,r.state))counts[r.state]++;
   const context=Follow.datedContext(state,{asOf,now:cutoff,dayEnd:end});
   const program=context.active?.length===1?context.active[0]:null;
   const nextRows=rows.filter(r=>r.state==='scheduled'&&r.date>=asOf).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
   const nextDay=nextRows[0]?.date,first=nextRows.filter(r=>r.date===nextDay),next=first.length===1?first[0]:null;
   const selected=Lifecycle.select(state,asOf),phase=selected.selection==='active'?Lifecycle.progress(selected.program,asOf):null;
   const protectedPhase=!!(selected.selection==='active'&&(selected.program.kind==='meet-cycle'||['deload','peaking','taper'].includes(phase?.phase)))||['testing','deload'].includes(next?.role)||/\b(?:deload|taper|peaking|meet day|test day)\b/i.test(next?.name||'');
   const ambiguous=context.status==='ambiguous'||selected.status==='ambiguous'||first.length>1||!!(program&&next&&context.next&&next.id!==context.next.id);
   const week=conversation(state,{asOf}),recovery=priorityEvidence({...state,workouts:logs,coachingReviews:(state.coachingReviews||[]).filter(v=>v.createdAt<=cutoff)},week,{knownAt:cutoff,dayEnd:end});
   let restricted=false;
   if(state.programmingProfiles?.length){
     const Profile=typeof module==='object'&&module.exports?require('./programming-profile'):globalThis.LoadnoteProgrammingProfile;
     const profile=Profile.current(state.programmingProfiles,cutoff)?.context;
     restricted=!!profile&&(Profile.intakeHold(profile)||profile.intake?.activity==='within-reported-limits'||(next?.prescription?.plannedExercises||[]).some(e=>profile.avoidedExerciseIds.includes(e.exerciseId)));
   }
   const conflict=reportedDays!=null&&gapDays!=null&&gapDays<Math.max(1,reportedDays-3);
   const days=reportedDays??gapDays;
   const band=days==null?'unknown':days<7?'short':days<14?'one-week':days<21?'two-weeks':days<28?'three-weeks':'four-plus';
   const relevant=gapDays>=7&&(counts.skipped+counts.unconfirmed)>0&&!counts.completed;
   return {asOf,last,gapDays,reportedDays,band,counts,from,relevant,conflict,program,ambiguous,protectedPhase,restricted,checkIn:recovery.checkIn,concern:recovery.concern,
     next:next?{id:next.id,date:next.date,name:next.name,state:'scheduled',performance:Today.sessionContext({...state,workouts:logs},next,asOf)}:null};
 }
 return {inspect,evidence,scheduleMeta,conversation,referenceDate,priorityEvidence,returnReview,hasRecordedActivity};
});
