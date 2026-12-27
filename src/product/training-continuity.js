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
 return {inspect,evidence,scheduleMeta,conversation,referenceDate};
});
