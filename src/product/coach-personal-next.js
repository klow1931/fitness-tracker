/* A single read-only daily Coach focus, shared across Home and Coach. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./schedule'),require('./decision-readiness'),require('./training-continuity'));
 else root.LoadnoteCoachPersonalNext=factory(root.LoadnoteSchedule,root.LoadnoteReadiness,root.LoadnoteTrainingContinuity);
})(typeof globalThis!=='undefined'?globalThis:this,function(Schedule,Readiness,Continuity){
 'use strict';
 const PROMPTS=Object.freeze({
  draft:'Review my unfinished training',review:'Review my training context',recovery:'Review my recovery and next session',
  returning:'Review my return to training',today:'Review my training focus today',logged:'Review my logged training milestone',
  upcoming:'Review my upcoming training',history:'Review my recent training focus',start:'Review my first training step'
 });
 const move=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);

 function inspect(state,{asOf,now=new Date().toISOString(),dayEnd,hasDraft=false}={}){
  if(!Schedule.date(asOf)||!Number.isFinite(Date.parse(now)))throw Error('Choose a valid training date');
  const result=(kind,title,detail,extra={})=>({kind,title,detail,question:PROMPTS[kind],...extra});
  // Drafts always win; no saved-history claim is made about entered sets.
  if(hasDraft)return result('draft','Your workout is waiting','Resume the unfinished workout before planning another session.');
  now=new Date(now).toISOString();
  const end=Schedule.dayBoundary(asOf,dayEnd),cutoff=now<end?now:end;
  const ids=new Map();
  for(const w of state.workouts||[])if(w?.id)ids.set(String(w.id),(ids.get(String(w.id))||0)+1);
  const logs=Readiness.workoutsAt(state,asOf,cutoff,false).workouts.filter(w=>w?.id&&(ids.get(String(w.id))||0)<=1&&(w.createdAt==null||Number.isFinite(Date.parse(w.createdAt))&&Date.parse(w.createdAt)<=Date.parse(cutoff))&&Continuity.hasRecordedActivity(w));
  const days=[...new Set(logs.map(w=>w.date))],recent=days.filter(d=>d>=move(asOf,-6));
  const last=days.at(-1)||null, gap=days.length>1?Math.round((Date.parse(last)-Date.parse(days.at(-2)))/86400000):0;
  // Celebrate recorded activity, never a PR, training streak, completed plan,
  // strength gain or inferred effort. Keep imported and same-day logs honest.
  const stats={savedWorkouts:logs.length,recentDays:recent.length,last,loggedToday:last===asOf,
   milestone:logs.length&&[1,5,10,25,50,100,250,500,1000].includes(logs.length)&&last===asOf?logs.length:null,
   resumedLog:gap>=7&&last===asOf?gap:null};
  const count=recent.length+' training day'+(recent.length===1?'':'s')+' recorded in the last 7 days.';
  let r;
  try{r=Continuity.returnReview(state,{asOf,now:cutoff,dayEnd:end});}
  catch{return result('review','Review your training history','I could not verify the saved schedule. Check Calendar before choosing your next session.',{stats});}
  const next=r.next,where=next?next.name+' · '+next.date:null;
  // Only an exact active program's dated, validated report can add to the
  // general weekly check-in. A later completed check-in is not backdated.
  let programRecovery=null;
  if(r.program)try{
   const Blocks=typeof module==='object'&&module.exports?require('./coach-block-review'):globalThis.LoadnoteCoachBlockReview;
   const p=r.program;
   const reviews=Blocks.recoveryRows(state,cutoff).filter(v=>v.id===p.id&&v.kind===p.kind&&v.week>=1&&
    v.date>=move(asOf,-6)&&v.date<=asOf&&v.date<=v.createdAt.slice(0,10)&&v.date>=move(p.startDate,v.week*7-1)&&
    move(p.startDate,v.week*7-1)<=p.endDate&&(!v.from||v.from===move(p.startDate,(v.week-1)*7)));
   const v=reviews.sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt)).at(-1);
   if(v)programRecovery={date:v.date,program:p.name,sleep:v.values.sleep,soreness:v.values.soreness,fatigue:v.values.fatigue,discomfort:v.values.discomfort||null};
  }catch{/* Do not infer recovery if a review cannot be validated. */}
  const flagged=programRecovery&&(['poor','worse','elevated'].some(v=>[programRecovery.sleep,programRecovery.soreness,programRecovery.fatigue].includes(v))||programRecovery.discomfort==='present');
  const concern=!!(r.concern||flagged);
  const conflictingLink=next&&logs.some(w=>w.sessionIntent?.schedule?.id===next.id);
  const extra={stats,next:conflictingLink?null:next,returning:r.relevant,recovery:r.checkIn,programRecovery,concern,restricted:r.restricted,protectedPhase:r.protectedPhase,ambiguous:r.ambiguous||!!conflictingLink};
  if(extra.ambiguous)return result('review','Check your training schedule',conflictingLink?'A saved workout is already linked to the upcoming session. Review the link in Calendar.':'More than one possible plan or session needs review. Choose the exact workout in Calendar.',extra);
  if(r.restricted)return result('recovery','Review your training restrictions','Your saved restrictions need review before choosing exercises or loads.',extra);
  if(r.relevant)return result('returning','Welcome back to your training review','Last saved activity '+r.gapDays+' days ago. Review your return and recovery before following the old targets.',{...extra,gapDays:r.gapDays,counts:r.counts});
  if(concern)return result('recovery','Check in before your next workout','Recent recorded recovery concerns deserve a review before adding load or volume.',extra);
  if(next&&r.protectedPhase)return result('review','Respect your planned recovery or event','Review '+where+' before adjusting the plan.',extra);
  if(next?.performance?.recommendation?.kind==='review')return result('review','Review the planned load',next.performance.recommendation.reason,extra);
  if(next?.date===asOf&&stats.loggedToday)return result('review','Training is already logged today','A scheduled session is still open. Check the saved workout and Calendar before starting another.',extra);
  if(next?.date===asOf)return result('today','Focus on today’s session',next.performance?.name?'Start your review with '+next.performance.name+'. Log actual reps, load and effort if known.':'Review the scheduled workout and log what you actually perform.',extra);
  if(last===asOf)return result('logged',stats.milestone?stats.milestone+' saved workout'+(stats.milestone===1?'':'s')+' with recorded work':stats.resumedLog?'Training is logged again':'Training logged today',
   stats.resumedLog?'A new workout is saved after a '+stats.resumedLog+'-day gap between recorded training days. '+count:count,extra);
  if(next)return result('upcoming','Your next session is on the calendar',where+'. '+(recent.length?count:'Review the planned targets when you’re ready.'),extra);
  if(last)return result('history','Keep building from your saved training',recent.length?count:'Last recorded training: '+last+'. Review history before deciding what comes next.',extra);
  return result('start','Start with one workout','Log familiar exercises or review a first program. Your history starts with what you actually record.',extra);
 }
 function answer(state,question,options={}){
  const q=String(question||'').trim().replace(/[?!.]+$/,'').toLowerCase();
  if(!Object.values(PROMPTS).some(p=>p.toLowerCase()===q))return null;
  let focus;
  try{focus=inspect(state,{...options,hasDraft:!!(options.hasDraft||options.live?.liveWorkout?.active||options.live?.sportWorkout)});}
  catch{return {text:'I could not verify the current training date. Review Calendar and saved history. Nothing changed.',source:'Offline Coach · personal training focus',readOnly:true,personalNextStep:true,actions:[],evidence:[]};}
  // A stale shortcut is only a request for the current readout. Never act on
  // a previously rendered session or infer a new dose from a milestone.
  const actions=[],lines=[focus.title+'. '+focus.detail];
  const followUps=[];
  if(focus.kind==='draft'){lines.push('Your entered work is not saved history yet. Use Train to resume it.');followUps.push('Review my last checked set');}
  else {
   if(focus.next&&!focus.ambiguous){
    if(!focus.detail.includes(focus.next.date)||!focus.detail.includes(focus.next.name))lines.push('Next scheduled: '+focus.next.name+' on '+focus.next.date+'.');
    actions.push({kind:'calendar-session',label:'Review scheduled session',sessionId:focus.next.id,date:focus.next.date,name:focus.next.name,state:'scheduled'});
   }else if(focus.kind!=='start')actions.push({kind:'calendar',label:'Review Calendar'});
   if(focus.kind==='returning'){
    lines.push(focus.counts.skipped+' explicitly skipped; '+focus.counts.unconfirmed+' unconfirmed. A missing log is not proof of absence.');
    followUps.push('How should I return to training?');
   }
   if(focus.recovery)lines.push('Saved check-in '+focus.recovery.date+': sleep '+focus.recovery.sleep+', soreness '+focus.recovery.soreness+', fatigue '+focus.recovery.fatigue+'.');
   if(focus.programRecovery){const p=focus.programRecovery;lines.push('Saved program check-in for '+p.program+' ('+p.date+'): sleep '+p.sleep+', soreness '+p.soreness+', fatigue '+p.fatigue+(p.discomfort? ', discomfort '+p.discomfort:'')+'.');}
   if(!focus.recovery&&!focus.programRecovery&&['returning','recovery','today','review'].includes(focus.kind))lines.push('Recent recovery is not established.');
   if(focus.restricted||focus.protectedPhase)lines.push('Preserve restrictions, recovery sessions and event timing until reviewed. This is not clearance to train.');
   if(['returning','recovery','review'].includes(focus.kind))actions.push({kind:'check-in',label:'Review recovery check-in'});
   if(focus.stats?.savedWorkouts)lines.push('Your history contains '+focus.stats.savedWorkouts+' saved workouts with recorded work. This does not prove all planned sets were performed or strength increased.');
   if(focus.kind==='start')followUps.push('How do I get started?','Build a program');
   else followUps.push('How did this week go?','What should I change next block?');
  }
  lines.push('No workout or program changed.');
  return {text:lines.join(' '),source:'Offline Coach · personal training focus',readOnly:true,personalNextStep:true,evidence:[focus],actions,followUps,intent:{topic:'personal-training-focus'}};
 }
 return {inspect,answer,PROMPTS};
});
