/* Program follow-through coordinates existing validated reviews; it never applies them. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./program-lifecycle'),require('./weekly-coaching'),require('./custom-program-weekly-review'),require('./coach-longitudinal'),require('./schedule'),require('./coach-support'),require('./decision-readiness'));else root.LoadnoteCoachFollowthrough=factory(root.LoadnoteProgramLifecycle,root.LoadnoteWeeklyCoaching,root.LoadnoteCustomProgramWeeklyReview,root.LoadnoteLongitudinalCoach,root.LoadnoteSchedule,root.LoadnoteCoachSupport,root.LoadnoteReadiness);})(typeof globalThis!=='undefined'?globalThis:this,function(Lifecycle,Weekly,Custom,Long,Schedule,Support,Readiness){
 'use strict';
 const NOTICE='Logged outcomes describe what happened. They do not establish a training change caused improvement, medical readiness, or permission to increase targets. Future changes require the existing reviewed workflow and your approval.';
 const wants=q=>!/\b(?:calories|protein|nutrition|diet|bodyweight|weight loss)\b/i.test(q)&&/\b(?:is (?:my|this) (?:program|plan) working|am i on track|program follow.?through|review (?:my )?program results|what needs (?:to )?chang(?:e|ing) next week|what should (?:we|i) review next|compare (?:my )?plan (?:with|to) results)\b/i.test(q);

 const move=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 function programs(state,cutoff,{includeArchived=false}={}){
  const Builder=typeof module==='object'&&module.exports?require('./program-builder'):globalThis.LoadnoteBuilder;
  const Cancellation=typeof module==='object'&&module.exports?require('./program-cancellation'):globalThis.LoadnoteProgramCancellation;
  if(!includeArchived&&(state.programCancellations||[]).some(c=>c.revisions?.some(r=>r.recordedAt>cutoff)))throw Error('Later cancellation history exists.');
  const visibleCancellations=includeArchived?{...state,programCancellations:Cancellation.validate(state.programCancellations||[]).map(c=>({...c,revisions:c.revisions.filter(r=>r.recordedAt<=cutoff)})).filter(c=>c.revisions.length)}:state;
  const other=Lifecycle.programs(state,{includeCancelled:includeArchived}).filter(p=>p.record.scheduledAt<=cutoff&&(!p.record.createdAt||p.record.createdAt<=cutoff));
  const visible=Schedule.list(Schedule.validate(state.scheduledSessions||[]),cutoff);
  const built=Builder.validate(state.reviewedPrograms||[]).filter(p=>p.scheduledAt&&p.scheduledAt<=cutoff&&(includeArchived||!Cancellation.isCancelled(state,p.id,'reviewed-program'))&&visible.some(r=>r.id.startsWith('builder:'+p.id+':')&&r.prescription?.source?.referenceId===p.id)).map(p=>({
   id:p.id,kind:'reviewed-program',name:p.config.name,startDate:p.config.startDate,endDate:move(p.config.startDate,27),totalWeeks:4,prefix:'builder:'+p.id+':',record:p}));
  const archived=includeArchived?((typeof module==='object'&&module.exports?require('./custom-program'):globalThis.LoadnoteCustomProgram).validate(state.customPrograms||[])).filter(p=>p.scheduledAt&&p.scheduledAt<=cutoff&&p.replacedBy&&!other.some(x=>x.kind==='custom-program'&&x.id===p.id)).map(p=>({id:p.id,kind:'custom-program',name:p.config.name,startDate:p.config.startDate,endDate:move(p.config.startDate,p.config.weeks*7-1),totalWeeks:p.config.weeks,prefix:'custom:'+p.id+':',record:p})):[];
  return [...other,...built,...archived].map(p=>includeArchived?{...p,archived:Cancellation.isCancelled(visibleCancellations,p.id,p.kind)||!!(p.record.replacedBy&&p.record.replacedAt<=cutoff)}:p);
 }
 function datedContext(state,{asOf,now=new Date().toISOString(),dayEnd,weekStart=globalThis.LoadnoteWeekStart?.get?.()??0,lastWeek=false,programId=null,programKind=null}={}){
  if(!Schedule.date(asOf)||!Number.isFinite(Date.parse(now)))throw Error('Choose a valid training review date');
  const end=Schedule.dayBoundary(asOf,dayEnd),cutoff=now<end?now:end;
  const all=programs(state,cutoff),records=Schedule.validate(state.scheduledSessions||[]),workouts=Readiness.workoutsAt(state,asOf,cutoff,false).workouts;
  const rows=Schedule.rows(records,workouts,{asOf,knownAt:cutoff,dayEnd:end});
  const I=typeof module==='object'&&module.exports?require('./session-intent'):globalThis.LoadnoteIntent;
  const offset=(new Date(asOf+'T12:00:00Z').getUTCDay()+6)%7,week=move(asOf,-((offset-(Number.isInteger(weekStart)&&weekStart>=0&&weekStart<7?weekStart:0)+7)%7));
  const from=lastWeek?move(week,-7):week,through=lastWeek?move(week,-1):asOf,scheduledThrough=lastWeek?through:move(week,6);
  const owner=(p,r)=>r.id.startsWith(p.prefix)&&r.prescription?.source?.referenceId===p.id;
  const active=all.filter(p=>p.startDate<=asOf&&p.endDate>=asOf||p.startDate>asOf&&rows.some(r=>owner(p,r)&&r.state==='completed'&&r.date<=asOf));
  let candidates=programId?all.filter(p=>p.id===programId&&(!programKind||p.kind===programKind)):lastWeek?all.filter(p=>p.startDate<=through&&p.endDate>=from):active;
  // Calendar-week recap can straddle a program change; never pick one by recency.
  if(!programId&&!lastWeek&&!candidates.length)candidates=all.filter(p=>p.startDate<=through&&p.endDate>=from);
  const describe=p=>({id:p.id,kind:p.kind,name:p.name,startDate:p.startDate,endDate:p.endDate});
  if(candidates.length>1)return {status:'ambiguous',from,through,active:active.map(describe),candidates:candidates.map(describe)};
  const p=candidates[0]||null,owned=p?rows.filter(r=>owner(p,r)):[],window=owned.filter(r=>r.date>=from&&r.date<=scheduledThrough);
  const counts={completed:0,skipped:0,unconfirmed:0,cancelled:0,scheduled:0,ambiguous:0};
  const completed=[];
  for(const r of window){
   if(r.state!=='completed'){counts[r.state]++;continue;}
   const logs=workouts.filter(w=>w.sessionIntent?.schedule?.id===r.id&&w.date>=from&&w.date<=through);
   const w=logs[0],revision=records.find(v=>v.id===r.id)?.revisions.filter(v=>v.recordedAt<=w?.createdAt).at(-1);
   let validLink=false;try{validLink=revision?.recordedAt===w?.sessionIntent?.schedule?.revisionAt&&revision.context.date===w.date&&revision.context.status==='scheduled'&&JSON.stringify(I.prescription(w.sessionIntent.prescription))===JSON.stringify(revision.context.prescription);}catch{}
   if(r.workoutIds.length!==1||logs.length!==1||!validLink){
    counts.ambiguous++;continue;
   }
   counts.completed++;completed.push(logs[0]);
  }
  const H=typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory;
  const targetFor=H?.targetResolver?.(state,workouts,asOf),effort=new Map();
  for(const w of completed)for(const e of w.exercises||[]){
   if(e.exerciseId==null||e.type==='cardio'||e.type==='practice'||e.trackBy==='duration')continue;
   const name=(state.exerciseCatalog||[]).find(c=>c.id===e.exerciseId)?.name;
   if(!name)continue;
   const g=effort.get(e.exerciseId)||{name,sets:0,actual:0,paired:0,above:0,below:0,at:0};
   for(const set of e.sets||[]){
    if(!set||set.done!==true&&set.completed!==true||set.done===false||set.completed===false||set.skipped||set.failed||set.warmup||set.isWarmup||['warmup','failed','skipped','incomplete'].includes(set.status)||set.type==='warmup'||!Number.isInteger(Number(set.reps))||Number(set.reps)<=0)continue;
    g.sets++;const actual=Number.isFinite(set.rpe)&&set.rpe>=1&&set.rpe<=10?set.rpe:null;
    if(actual!==null)g.actual++;
    const t=targetFor?.(w,e,set)?.value;
    if(t!=null&&actual!=null){g.paired++;g[actual>t?'above':actual<t?'below':'at']++;}
   }
   effort.set(e.exerciseId,g);
  }
  const otherUnresolved=rows.filter(r=>r.state==='unconfirmed'&&r.date<from&&(!p||!owner(p,r))).length;
  const earlierUnresolved=owned.filter(r=>r.state==='unconfirmed'&&r.date<from).length;
  const outside=workouts.filter(w=>w.date>=from&&w.date<=through&&!completed.some(c=>c.id===w.id)).length;
  const next=owned.find(r=>r.state==='scheduled'&&r.date>=asOf)||null,progress=p?Math.min(p.totalWeeks,Math.max(1,Math.floor((Date.parse(through)-Date.parse(p.startDate))/(7*86400000))+1)):null;
  return {status:p?'ready':'empty',program:p?describe(p):null,active:active.map(describe),programWeek:progress,totalWeeks:p?.totalWeeks||null,from,through,scheduledThrough,counts,planned:window.length,otherUnresolved,earlierUnresolved,outside,completed:completed.map(w=>({id:w.id,date:w.date})),effort:[...effort.values()],next:next?{id:next.id,date:next.date,name:next.name}:null};
 }
 function contextText(r){
  if(r.status==='ambiguous')return 'More than one reviewed program covers the requested dates: '+r.candidates.map(p=>p.name).join('; ')+'. Choose the exact program; I will not combine their outcomes.';
  const current=r.active.length===1?'Current scheduled program: '+r.active[0].name+'. ':r.active.length>1?'Multiple current programs are scheduled; review overlaps. ':'No single current scheduled program is established. ';
  if(r.status==='empty')return current+r.from+'–'+r.through+': '+r.outside+' saved workout(s) outside a verified program. Review Calendar before assigning them to a plan. '+(r.otherUnresolved?r.otherUnresolved+' older session(s) remain unresolved. ':'')+'No workout or program changed.';
  const c=r.counts;
  return current+r.program.name+' · program week '+r.programWeek+' of '+r.totalWeeks+' · '+r.from+'–'+r.through+'. '+c.completed+'/'+r.planned+' scheduled sessions completed; '+c.skipped+' explicitly skipped, '+c.unconfirmed+' outcome unconfirmed, '+c.cancelled+' cancelled, '+c.scheduled+' still scheduled'+(c.ambiguous?', '+c.ambiguous+' ambiguous linked session(s) excluded':'')+'. '+
   (r.outside?r.outside+' other saved workout(s) are not credited to this program. ':'')+
   (r.earlierUnresolved?r.earlierUnresolved+' earlier session(s) in this program remain unresolved. ':'')+
   (r.otherUnresolved?r.otherUnresolved+' older session(s) outside this program remain unresolved; they do not replace the current review. ':'')+
   r.effort.filter(g=>g.sets).slice(0,6).map(g=>g.name+': '+g.sets+' completed sets, '+g.actual+' actual RPE, '+g.paired+' comparable prescribed/actual pairs'+(g.paired?' ('+g.above+' above, '+g.at+' at, '+g.below+' below target)':'')+'.').join(' ')+
   (r.next?' Next scheduled session: '+r.next.name+' on '+r.next.date+'.':'')+' Missing or unresolved work is not a skipped workout. Effort targets are not actual RPE. No workout or program changed.';
 }
 function answerContext(state,question,options={}){
  if(Support.health(question)||Support.kind(question)==='urgent-support')return null;
  const q=String(question||'').trim().replace(/[?!.]+$/,'');
  const direct=/^(?:how (?:was|has been|did) (?:my )?training (?:this|last) week(?: go)?|how (?:was|did) (?:my |this |last )?training week(?: go)?|(?:what|which) (?:training )?program am i (?:on|following|running)(?: right now)?|what(?:'s| is) my current (?:training )?program|what week (?:of my program )?am i in)$/i.test(q);
  const generic=/^(?:how did (?:this|my|last) week go|review (?:my |this |last )?week|weekly program review)$/i.test(q);
  if(!direct&&!generic)return null;
  try{
   const report=datedContext(state,{...options,lastWeek:/\blast week\b/i.test(q)});
   if(generic&&!report.active.some(p=>p.kind==='reviewed-program')&&report.program?.kind!=='reviewed-program'&&!report.candidates?.some(p=>p.kind==='reviewed-program'))return null;
   return {text:contextText(report),source:'Offline Coach · current training context',readOnly:true,exactLoggedVolume:true,evidence:[report],actions:[report.program&&!/\blast week\b/i.test(q)?{kind:'coach-followthrough',label:'Review plan and logged results',programId:report.program.id,programKind:report.program.kind}:{kind:'calendar',label:'Review Calendar'}],intent:{topic:'current-training-context'}};
  }catch{return {text:'I could not validate the dated Calendar and program evidence. Review the saved plan before comparing training. No workout or program changed.',source:'Offline Coach · current training context',readOnly:true,exactLoggedVolume:true,evidence:[],actions:[],intent:{topic:'current-training-context'}};}
 }
 function inspect(state,{asOf,now=new Date().toISOString(),programId=null,programKind=null,question=''}={}){
  if(!Schedule.date(asOf)||!Number.isFinite(Date.parse(now))||new Date(now).toISOString()!==now||asOf>now.slice(0,10))throw Error('Choose a valid review date');
  const cutoff=now<asOf+'T23:59:59.999Z'?now:asOf+'T23:59:59.999Z';
  // Rather than let future cancellation metadata alter a past review, ask for
  // the current dated review. The owning engine remains authoritative.
  if((state.programCancellations||[]).some(c=>c.revisions?.some(r=>r.recordedAt>cutoff)))throw Error('Later cancellation history exists. Review at the current date before interpreting program follow-through.');
  const all=programs(state,cutoff);
  let candidates=all.filter(p=>p.startDate<=asOf&&p.endDate>=asOf);
  const named=all.filter(p=>String(question).toLowerCase().includes(p.name.toLowerCase()));
  if(programId)candidates=all.filter(p=>p.id===programId&&(!programKind||p.kind===programKind));
  else if(named.length)candidates=named;
  else if(!candidates.length){const end=all.filter(p=>p.endDate<asOf).map(p=>p.endDate).sort().at(-1);candidates=all.filter(p=>p.endDate===end);}
  if(candidates.length!==1){const logs=Readiness.workoutsAt(state,asOf,cutoff,false).workouts;return {status:candidates.length?'ambiguous':'empty',candidates:candidates.map(p=>({id:p.id,kind:p.kind,name:p.name,startDate:p.startDate,endDate:p.endDate,linkedLogs:logs.filter(w=>w.createdAt&&w.createdAt<=cutoff&&String(w.sessionIntent?.schedule?.id||'').startsWith(p.prefix)).length})),notice:NOTICE,readOnly:true};}
  const p=candidates[0],program={id:p.id,kind:p.kind,name:p.name},options={asOf,now:cutoff,programId:p.id,programKind:p.kind};
  let review,summary,route;
  if(p.kind==='custom-program'){
   const raw=Custom.inspect(state,p.id,options);const {checkIn,...safe}=raw;review=safe;summary=Custom.explain(raw);route='custom';
  }else if(p.kind==='reviewed-program'){const raw=datedContext(state,{asOf,now:cutoff,programId:p.id,programKind:p.kind});review=raw;summary=contextText(raw);route='builder';
  }else if(['meet-cycle','phase-program'].includes(p.kind)){review=Weekly.review(state,options);summary=Weekly.summary(review);route='weekly';}
  else return {status:'dedicated',program,summary:'Review this plan through its dedicated '+(p.kind==='sport-program'?'sport':'muscle-growth')+' review. Powerlifting adjustment rules cannot be substituted for it.',notice:NOTICE,readOnly:true};
  let outcomes=null;try{outcomes=Long.inspect(state,{asOf,now:cutoff}).learning;}catch{}
  return {status:review.status,program,review,summary,route,outcomes:outcomes?{recorded:outcomes.recorded,observed:outcomes.observed,unobserved:outcomes.unobserved}:null,asOf,cutoff,notice:NOTICE,readOnly:true};
 }
 function explain(r){
  if(r.status==='empty')return 'No single scheduled program is available for this date. Review or schedule a plan first.';
  if(r.status==='ambiguous')return 'Which program should I review? '+r.candidates.map(p=>p.name).join('; ')+'. Program evidence will not be combined.';
  const outcomes=r.outcomes?' Across the saved approved-change history, '+r.outcomes.observed+' of '+r.outcomes.recorded+' changes have observed follow-up. Those totals are not proof this program caused an improvement.':'';
  return (r.summary||'A validated review is not available.')+outcomes+' '+r.notice;
 }
 function answer(state,question,options={}){
  if(!wants(question)||Support.health(question)||Support.kind(question)==='urgent-support')return null;
  try{const r=inspect(state,{...options,question});return {text:explain(r),source:'Offline Coach · program follow-through',readOnly:true,intent:{topic:'program-followthrough'},evidence:[r],actions:[{kind:'coach-followthrough',label:r.status==='ambiguous'?'Choose the program to review':'Review plan and logged results',programId:r.program?.id,programKind:r.program?.kind}],followUps:['What are my saved coaching preferences?']};}
  catch{return {text:'The program evidence could not be validated for this date. Review saved program history and dates before interpreting results. No change was proposed.',source:'Offline Coach · program follow-through unavailable',readOnly:true,evidence:[],actions:[{kind:'lifecycle',label:'Review program status'}]};}
 }
 return {wants,inspect,explain,answer,answerContext,datedContext,programs,NOTICE};
});
