/* v2.77 — Today → fast-start training handoff. */
(function(){
 'use strict';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let trainLaunchRequested=false,focusCache=null;

 function loggerDraft(){try{return typeof readLoggerDraft==='function'?readLoggerDraft():null;}catch{return null;}}
 function meaningfulDraftRows(draft){return (draft?.rows||[]).filter(row=>row?.name||(row?.sets||[]).some(set=>set?.reps||set?.duration||set?.weight||set?.rpe));}
 function draftDetail(draft){return draft?.date?'Draft from '+esc(draft.date)+(meaningfulDraftRows(draft)[0]?.name?' · '+esc(meaningfulDraftRows(draft)[0].name):''):'Unfinished training';}
 function draftNotice(draft){return draft&&window.LoadnoteDraftSaveHealth!=='failed'?'Your unfinished workout is saved on this device.':'Your unfinished workout is still open. Keep this page open and retry draft save if needed.';}
 function sessionContext(active,lifecycle,belongs){
  let session=null;
  if(active&&belongs&&window.LoadnoteProgramWorkoutViewer)try{session=LoadnoteProgramWorkoutViewer.day(data,today(),{asOf:today()}).find(s=>s.id===active.id)||null;}catch{}
  const p=belongs?lifecycle?.progress:null;
  return {session,meta:[p?'Week '+p.week+' of '+p.totalWeeks+(p.phaseLabel?' · '+p.phaseLabel+(p.phaseWeek?' '+p.phaseWeek:''):''):'',session?.estimatedMinutes?'~'+session.estimatedMinutes+' min':''].filter(Boolean).join(' · ')};
 }
 function focusLine(active){return active?.goal?'<p class="workout-session-focus"><b>Focus:</b> '+esc(active.goal)+'</p>':'';}
 function exercisePreview(active){
  const rows=active.exercises.map(e=>'<li><b>'+esc(e.name)+'</b><span>'+esc(e.sets)+' set'+(e.sets===1?'':'s')+'</span></li>').join('');
  const extra=active.exerciseCount-active.exercises.length;
  return '<details class="today-session-preview"><summary>Planned exercises · '+active.exerciseCount+'</summary><ul role="list">'+rows+'</ul>'+(extra>0?'<p class="more-hint">'+extra+' more in the full workout.</p>':'')+'</details>';
 }
 function localReviewDate(){
  const clock=new Date(),dayEnd=new Date(clock.getFullYear(),clock.getMonth(),clock.getDate()+1);dayEnd.setMilliseconds(-1);
  return {asOf:localDateKey(clock),now:clock.toISOString(),dayEnd:dayEnd.toISOString()};
 }
 function performanceLine(active,{upcoming=false}={}){
  const evidence=active?.performanceContext;
  let returning=null;
  try{const r=window.LoadnoteTrainingContinuity?.returnReview(data,localReviewDate());if(r?.relevant&&active&&(r.ambiguous||r.next?.id===active.id))returning=r;}catch{}
  const returnLine=returning?'Last saved activity '+returning.gapDays+' days ago; '+returning.counts.skipped+' explicitly skipped, '+returning.counts.unconfirmed+' unconfirmed. Review the return session and recovery before following old targets. Missing logs are not proof of absence.':'';
  if(!evidence)return returning?'<p class="more-hint" data-return-review>'+esc(returnLine)+'</p>':'';
  const weight=kg=>{
   const value=Number(kg);
   if(!Number.isFinite(value))return 'Load unknown';
   return String(Math.round(toDisplay(value)*100)/100)+' '+unitLabel();
  };
  const target=evidence.target,prior=evidence.previous;
  const convention={'per-hand':' per hand',stack:' on stack',added:' added'}[evidence.loadConvention]||'';
  const dose=(s,rpe)=>weight(s.weightKg)+convention+' × '+(s.minReps!=null&&s.maxReps!=null?s.minReps+'–'+s.maxReps:s.reps)+(rpe!=null?' @'+rpe:'');
  const last=prior?(evidence.previousMatchesTarget?'Last logged comparable set (':'Last logged set (')+esc(prior.date)+'): '+esc(dose(prior,prior.rpe)):'No earlier exact-identity logged set';
  const recommendation=returning?{kind:'review',reason:returnLine+(returning.restricted?' Your saved training restrictions need review.':'')+(evidence.recommendation.kind==='review'?' '+evidence.recommendation.reason:'')}:evidence.recommendation;
  const label=returning?'Review your return to training':{keep:'Keep the planned load',review:'Review the planned load',insufficient:'Not enough data to adjust'}[recommendation.kind];
  return '<section class="next-session-card" data-next-session-recommendation="'+esc(recommendation.kind)+'" aria-label="Next-session recommendation">'+
   '<p class="next-session-card-label"><b>'+esc(label)+'</b></p>'+
   (upcoming?'<p class="more-hint">Next scheduled: '+esc(active.name)+' · '+esc(active.date)+'</p>':'')+
   '<p class="today-performance-line" data-today-performance><b>'+esc(evidence.name)+'</b> · Target: '+esc(dose(target,target.targetRpe))+' · '+last+'</p>'+
   '<p>'+esc(recommendation.reason)+'</p><p class="more-hint">Your plan has not changed.</p></section>';
 }
 function nextScheduledCard(report,lifecycle){
  const next=report.upcoming;if(!next)return '';
  const id=lifecycle?.program?.id;
  const belongs=id&&(next.id.startsWith('phase:'+id+':')||next.id.startsWith('meet:'+id+':'));
  if(belongs&&['resolve-overdue','review-week','review-phase','review-programs'].includes(lifecycle.nextAction?.kind))return '';
  return performanceLine(next,{upcoming:true});
 }
 function ensureFastStartUI(){
  if(typeof document==='undefined'||typeof document.getElementById!=='function')return;
  if(!document.getElementById('fast-start-style')){
   const style=document.createElement('style');style.id='fast-start-style';style.textContent=`
    #train-launcher{display:none}
    body.train-launch-mode #train-launcher{display:block}
    body.train-launch-mode #workout-log-card,
    body.train-launch-mode #panel-workouts>.section-tabs,
    body.train-launch-mode #panel-workouts>p,
    body.train-launch-mode #workout-recap,
    body.train-launch-mode #training-blocks{display:none!important}
    .train-launch-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin-bottom:1rem}
    .train-launch-head h2{margin:.15rem 0 .25rem}
    .next-session-card{display:grid;gap:.3rem;margin:.65rem 0;padding:.7rem .8rem;border:1px solid var(--line,#dce3f0);border-radius:.8rem;color:var(--ink,#182344);background:var(--surface,#fff);background:color-mix(in srgb,var(--surface) 94%,var(--brand) 6%);min-width:0;overflow-wrap:anywhere}
    .next-session-card p{margin:0;line-height:1.45}
    .today-personal-focus{margin-top:.7rem;padding-top:.65rem;border-top:1px solid var(--border);min-width:0;overflow-wrap:anywhere}
    .today-personal-focus>button{white-space:normal;max-width:100%;text-align:left}
    .next-session-card-label{font-size:1rem}
    .train-launch-preview{display:grid;gap:.55rem;margin:1rem 0}
    .train-launch-exercise{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.75rem .85rem;border:1px solid var(--border);border-radius:.8rem;background:var(--surface-soft,#f8fafc)}
    .train-launch-actions,.train-launch-secondary{display:flex;gap:.65rem;flex-wrap:wrap;align-items:center}
    .train-launch-secondary{margin-top:1rem;padding-top:1rem;border-top:1px solid var(--border)}
    .train-launch-secondary-label{width:100%;font-size:.78rem;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.04em}
    #train-fast-options{display:none;align-items:center;gap:.65rem;flex-wrap:wrap;margin:.5rem 0 1rem;padding:.7rem .8rem;border:1px dashed var(--border);border-radius:.8rem}
    body.train-fast-start-active:not(.training-execution-active) #train-fast-options{display:flex}
    body.train-fast-start-active:not(.train-fast-options-open):not(.training-execution-active) #workout-log-card [data-fast-start-secondary="true"]{display:none!important}
    body.training-execution-active #train-fast-options{display:none!important}
    @media(max-width:640px){.train-launch-actions>.btn-primary,.train-launch-actions>.btn-secondary{flex:1 1 100%}.train-launch-secondary>.btn-secondary{flex:1 1 calc(50% - .4rem)}}
   `;document.head.appendChild(style);
  }
  const log=document.getElementById('workout-log-card');
  if(log&&!document.getElementById('train-launcher')){const launcher=document.createElement('section');launcher.id='train-launcher';launcher.className='card';launcher.setAttribute('aria-live','polite');log.before(launcher);}
  if(log&&!document.getElementById('train-fast-options')){
   const options=document.createElement('div');options.id='train-fast-options';options.innerHTML='<button type="button" class="btn-secondary" data-fast-options-toggle aria-expanded="false">Workout options</button><span class="more-hint">Date, notes and setup</span>';
   const cockpit=document.getElementById('training-cockpit');(cockpit||log.firstChild)?.after?.(options);options.querySelector('[data-fast-options-toggle]').addEventListener('click',()=>{document.body.classList.toggle('train-fast-options-open');const open=document.body.classList.contains('train-fast-options-open');options.querySelector('button').textContent=open?'Hide workout options':'Workout options';options.querySelector('button').setAttribute('aria-expanded',String(open));});
  }
  const title=document.getElementById('workout-mode-title'),head=title?.parentElement;
  if(head){[...head.children].slice(1).forEach(el=>el.dataset.fastStartSecondary='true');}
  const dateGrid=document.getElementById('wo-date')?.closest('.grid');if(dateGrid)dateGrid.dataset.fastStartSecondary='true';
  const timing=document.getElementById('session-timing-summary')?.parentElement;if(timing)timing.dataset.fastStartSecondary='true';
  for(const id of ['workout-plan-context','session-intent','logger-draft-status']){const el=document.getElementById(id);if(el)el.dataset.fastStartSecondary='true';}
 }
 function closeLaunchMode(){document.body.classList.remove('train-launch-mode');trainLaunchRequested=false;}
 function openFastStartLogger({compact=true,focusFirstWorkout=false}={}){
  if(window.LoadnoteBeginnerUI?.early?.().guided)window.clearWorkoutRecap?.();
  ensureFastStartUI();closeLaunchMode();document.body.classList.toggle('train-fast-start-active',!!compact);document.body.classList.remove('train-fast-options-open');
  showTab('workouts');showSubTab('workouts','wo-log');window.refreshTrainingCockpit?.();
  requestAnimationFrame(()=>{ensureFastStartUI();window.LoadnoteBeginnerUI?.renderGuide();const units=document.getElementById('first-workout-units');if(focusFirstWorkout&&units&&!units.hidden){units.focus({preventScroll:true});document.getElementById('workout-log-card')?.scrollIntoView({block:'start'});return;}const guide=document.getElementById('beginner-workout-guide'),cockpit=document.getElementById('training-cockpit'),first=document.querySelector('#exercise-rows > div');(window.LoadnoteBeginnerUI?.early?.().guided&&first?first:guide&&!guide.hidden?guide:cockpit&&!cockpit.hidden?cockpit:first||document.getElementById('workout-mode-title'))?.scrollIntoView({block:'start'});});
 }
 function leaveFastStart(destination){closeLaunchMode();document.body.classList.remove('train-fast-start-active','train-fast-options-open');destination();}
 // Re-read at the action boundary. A stored draft, a live-only draft
 // (including a failed checkpoint), or an edit must win over a new Start.
 function trainingContext(){
  const draft=loggerDraft(),report=LoadnoteTodayTraining.inspect(data,{day:today(),draft}),active=report.active;
  let live=false;
  try{live=typeof loggerHasContent==='function'&&loggerHasContent()||!!workoutEdit||
   [...document.querySelectorAll('#exercise-rows input')].some(input=>input.validity?.badInput);}catch{}
  if((draft||live)&&!report.openDraft){report.openDraft=true;report.unlinkedDraft=!active?.draftOpen;}
  const lifecycle=window.LoadnoteProgramLifecycleUI?.currentReport?.()||null;
  const belongs=!!(active&&lifecycle?.program&&['phase:','meet:','hypertrophy:','sport:'].some(prefix=>active.id.startsWith(prefix+lifecycle.program.id+':')));
  const lifecycleGate=belongs&&['resolve-overdue','review-week','review-phase','review-programs'].includes(lifecycle.nextAction?.kind);
  return {draft,report,active,lifecycle,belongs,lifecycleGate};
 }
 function hasDraft(){
  try{return !!(loggerDraft()||typeof loggerHasContent==='function'&&loggerHasContent()||typeof workoutEdit!=='undefined'&&workoutEdit||[...document.querySelectorAll('#exercise-rows input')].some(input=>input.validity?.badInput));}catch{return false;}
 }
 // Polling quick Coach can refresh every second while the rest timer runs.
 // Reuse a short-lived readout only for unchanged list references/counts.
 // Home and an actual question always recompute from current state.
 function personalFocus({report=null,fresh=false}={}){
  try{
   const dated=localReviewDate(),day=dated.asOf,draft=!!(report?.openDraft||hasDraft()),now=Date.now();
   const sources=['workouts','workoutRevisions','scheduledSessions','coachingReviews','programReviews','customProgramWeeklyReviews','reviewedPrograms','customPrograms','programCancellations','programmingProfiles','trainingBlocks'].map(key=>[data[key],data[key]?.length]);
   if(!fresh&&focusCache?.state===data&&focusCache.day===day&&focusCache.draft===draft&&now>=focusCache.at&&now-focusCache.at<5000&&
    sources.every(([ref,length],i)=>ref===focusCache.sources[i][0]&&length===focusCache.sources[i][1]))return focusCache.result;
   const result=window.LoadnoteCoachPersonalNext?.inspect(data,{...dated,hasDraft:draft})||null;
   focusCache={state:data,day,draft,at:now,sources,result};return result;
  }catch{return null;}
 }
 function renderPersonalFocus(host,report,lifecycleGate){
  if(report.openDraft||lifecycleGate||window.LoadnoteBeginnerTrainingUI?.questions?.()||host.querySelector('#beginner-first-week'))return;
  const focus=personalFocus({report,fresh:true});
  if(!focus||focus.kind==='start'||focus.kind==='draft')return;
  const section=document.createElement('div');section.className='today-personal-focus';section.dataset.personalFocus=focus.kind;
  section.innerHTML='<p class="more-hint"><b>'+esc(focus.title)+'</b> · '+esc(focus.detail)+'</p><button type="button" class="btn-secondary" data-personal-question>'+esc(focus.question)+'</button>';
  section.querySelector('button').onclick=()=>{
   // Re-read before opening Coach. A newer unfinished draft is never replaced.
   const current=personalFocus({fresh:true});if(!current)return;
   showTab('coach');showSubTab('coach','co-chat');void window.LoadnoteCoachCompanionUI?.ask(current.question);
  };
  host.append(section);
 }
 function runTrainingAction(action,{sessionId=null,revisionAt=null,sourceId=null}={}){
  if(window.loggerSaving)return false;
  const {report,active,lifecycle,lifecycleGate}=trainingContext();
  if(report.openDraft){openFastStartLogger({compact:!document.getElementById('workout-edit-banner')||document.getElementById('workout-edit-banner').hidden});return true;}
  if(action==='resume'){
   window.showToast?.('There is no unfinished workout to resume. Choose Start workout when ready.','info');render();renderTrainLauncher();return false;
  }
  if(action==='today')action='start';
  if(action==='start'||action==='review'){
   // Do not silently start a different session after a rendered target changed.
   if(!sessionId||!active||active.id!==sessionId||revisionAt&&active.revisionAt!==revisionAt){
    window.showToast?.('Today’s training changed. Review the updated workout first.','info');render();renderTrainLauncher();return false;
   }
   if(lifecycleGate){closeLaunchMode();window.LoadnoteProgramLifecycleUI?.route?.(lifecycle);return true;}
   if(action==='review'){
    window.showToast?.('Program review status changed. Review today’s workout first.','info');render();renderTrainLauncher();return false;
   }
   window.startScheduledWorkout?.(sessionId);
   requestAnimationFrame(()=>{if(loggerDraft()?.sessionIntent?.schedule?.id===sessionId)openFastStartLogger({compact:true});});
   return true;
  }
  if(action==='repeat'){
   if(window.repeatLastWorkout?.({sourceId,quiet:!!sourceId})===true){openFastStartLogger({compact:true});return true;}
   return false;
  }
  if(action==='empty'){
   if(typeof clearWorkoutForm==='function'){clearWorkoutForm(true);saveLoggerDraft?.();}
   openFastStartLogger({compact:true});return true;
  }
  return false;
 }
 function otherActions(report,primaryAction){
  const parts=[];
  if(!report?.openDraft&&(data.workouts||[]).length)parts.push('<button type="button" class="btn-secondary" data-train-repeat>Repeat last workout</button>');
  if(!report?.openDraft&&(data.templates||[]).length)parts.push('<button type="button" class="btn-secondary" data-train-templates>Choose template</button>');
  if(!report?.openDraft&&primaryAction!=='empty')parts.push('<button type="button" class="btn-secondary" data-train-empty>Start empty workout</button>');
  parts.push('<button type="button" class="btn-secondary" data-train-history>Workout history</button>');
  return parts.length?'<div class="train-launch-secondary"><span class="train-launch-secondary-label">Other ways to train</span>'+parts.join('')+'</div>':'';
 }
 function bindLauncher(host,active){
  host.querySelector('[data-train-primary]')?.addEventListener('click',event=>runTrainingAction(event.currentTarget.dataset.trainPrimary,{sessionId:active?.id,revisionAt:active?.revisionAt}));
  host.querySelector('[data-train-repeat]')?.addEventListener('click',()=>runTrainingAction('repeat'));
  host.querySelector('[data-train-templates]')?.addEventListener('click',()=>leaveFastStart(()=>{showTab('workouts');showSubTab('workouts','wo-templates');}));
  host.querySelector('[data-train-history]')?.addEventListener('click',()=>leaveFastStart(()=>{showTab('workouts');showSubTab('workouts','wo-history');}));
  host.querySelector('[data-train-empty]')?.addEventListener('click',()=>runTrainingAction('empty'));
 }
 function renderTrainLauncher(){
  if(!trainLaunchRequested)return;
  ensureFastStartUI();
  const editBanner=document.getElementById('workout-edit-banner');if(editBanner&&!editBanner.hidden){openFastStartLogger({compact:false});return;}
  showSubTab('workouts','wo-log');
  const host=document.getElementById('train-launcher');if(!host)return;
  const {draft,report,active,lifecycle,belongs,lifecycleGate}=trainingContext();
  document.body.classList.add('train-launch-mode');document.body.classList.remove('train-fast-start-active','train-fast-options-open');
  let title='',subtitle='',badge='',preview='',primaryAction='',primaryLabel='';
  if(active?.draftOpen){
   title=active.name;subtitle='Your scheduled workout is already in progress.';badge='In progress';primaryAction='resume';primaryLabel='Resume workout';
   preview=exercisePreview(active);
  }else if(report.unlinkedDraft){
   const rows=meaningfulDraftRows(draft);title='Workout in progress';subtitle=draftNotice(draft)+' Resume it before starting something new.';badge='Resume first';primaryAction='resume';primaryLabel='Resume workout';
   preview=rows.slice(0,4).map(row=>'<div class="train-launch-exercise"><b>'+esc(row.name||'Exercise')+'</b><span>'+esc((row.sets||[]).length)+' set'+((row.sets||[]).length===1?'':'s')+'</span></div>').join('');
  }else if(active){
   title=active.name;subtitle=lifecycleGate?lifecycle.nextAction.label:(active.goal||'Today’s scheduled workout is ready.');badge=lifecycleGate?'Review first':'Ready';primaryAction=lifecycleGate?'review':'start';primaryLabel=lifecycleGate?lifecycle.nextAction.label:'Start workout';
   preview=exercisePreview(active);
  }else if(report.completed||report.loggedToday){
   title='Training logged';subtitle=report.completed?'Today’s scheduled training is complete. Start another session only if you intend to train again.':'Your workout is saved for today. You can train again or review your history.';badge='Complete';primaryAction='empty';primaryLabel='Start another workout';
  }else{
   title='What are you training today?';subtitle='Nothing is scheduled today. Start simple, repeat something familiar, or choose a saved template.';badge='Open training';primaryAction='empty';primaryLabel='Start workout';
  }
  host.innerHTML='<div class="train-launch-head"><div><p class="eyebrow">Train</p><h2>'+esc(title)+'</h2><p>'+esc(subtitle)+'</p></div><span class="badge">'+esc(badge)+'</span></div>'+(report.unlinkedDraft?'<p class="more-hint">'+draftDetail(draft)+'</p>':active?'<p class="more-hint">'+esc(sessionContext(active,lifecycle,belongs).meta)+'</p>':'')+(active&&!report.openDraft&&!lifecycleGate?performanceLine(active):nextScheduledCard(report,lifecycle))+'<div class="train-launch-actions"><button type="button" class="btn-primary" data-train-primary="'+esc(primaryAction)+'">'+esc(primaryLabel)+'</button></div>'+preview+otherActions(report,primaryAction);
  bindLauncher(host,active);
 }
 function requestTrainLauncher(){trainLaunchRequested=true;requestAnimationFrame(renderTrainLauncher);}

 function render(){
  const host=document.getElementById('today-training');if(!host||!window.LoadnoteTodayTraining)return;
  const {draft,report,active,lifecycle,belongs,lifecycleGate}=trainingContext();
  const continuity=window.LoadnoteTrainingContinuity?.inspect(data,{asOf:today()})||null;
  const continuityHtml=window.LoadnoteTrainingContinuityUI?.home(continuity)||'';
  const context=sessionContext(active,lifecycle,belongs),sessionMeta=context.meta;
  if(active?.draftOpen){

   host.innerHTML='<div class="today-training-head"><div><p class="eyebrow">Today</p><h2>'+esc(active.name)+'</h2><p>Workout in progress</p></div><span class="badge">In progress</span></div>'+(sessionMeta?'<p class="more-hint">'+esc(sessionMeta)+'</p>':'')+focusLine(active)+'<p class="more-hint">'+active.exerciseCount+' planned exercise'+(active.exerciseCount===1?'':'s')+' · '+active.setCount+' planned set'+(active.setCount===1?'':'s')+'.</p><div class="today-training-actions"><button type="button" class="btn-primary" data-today-resume data-today-action="resume">Resume workout</button></div>'+exercisePreview(active);
  }else if(report.unlinkedDraft){
   host.innerHTML='<p class="eyebrow">Today</p><h2>Workout in progress</h2><p>'+draftDetail(draft)+'</p><p>'+esc(draftNotice(draft))+' Resume it before starting a new scheduled session.</p><button type="button" class="btn-primary" data-today-resume data-today-action="resume">Resume workout</button>';
  }else if(active){

   const adaptation=window.LoadnoteAdaptationExplanation?.forSession(data,active.id);
   const adaptationHtml=window.LoadnoteAdaptationExplanationUI?.render(adaptation)||'';
   const viewWorkout=belongs&&window.LoadnoteProgramWorkoutViewerUI?'<button type="button" class="btn-secondary" data-today-view-workout>View workout</button>':'';
   host.innerHTML='<div class="today-training-head"><div><p class="eyebrow">Today</p><h2>'+esc(active.name)+'</h2><p>'+esc(lifecycleGate?lifecycle.nextAction.label:sessionMeta||'Scheduled training')+'</p></div><span class="badge">'+(lifecycleGate?'Review first':'Ready')+'</span></div>'+focusLine(active)+'<p class="more-hint">'+active.exerciseCount+' planned exercise'+(active.exerciseCount===1?'':'s')+' · '+active.setCount+' planned set'+(active.setCount===1?'':'s')+'. Targets are planned; log what you do.</p>'+(lifecycleGate?'':performanceLine(active))+adaptationHtml+'<div class="today-training-actions"><button type="button" class="btn-primary" '+(lifecycleGate?'data-today-lifecycle':'data-today-train="'+esc(active.id)+'"')+'>'+esc(lifecycleGate?lifecycle.nextAction.label:'Start workout')+'</button>'+viewWorkout+'<button type="button" class="btn-secondary" data-today-calendar>Calendar</button></div>'+exercisePreview(active);
  }else if(report.completed||report.loggedToday){
   const count=report.loggedToday||report.completed;
   host.innerHTML='<p class="eyebrow">Today</p><h2>Training logged</h2><p>'+count+' workout'+(count===1?'':'s')+' saved today.</p>'+nextScheduledCard(report,lifecycle)+continuityHtml+'<div class="today-training-actions"><button type="button" class="btn-primary" data-today-resume data-today-action="empty">Start another workout</button><button type="button" class="btn-secondary" data-today-history>View workout history</button><button type="button" class="btn-secondary" data-today-calendar>View calendar</button></div>';
  }else{
   const onboarding=document.getElementById('onboarding-card'),firstRun=onboarding&&!onboarding.classList.contains('hidden');
   host.innerHTML=(firstRun&&document.body.classList.contains('loadnote-welcome-focus')?'<h2>Your calendar</h2><p>Plan training whenever you’re ready.</p>':'<p class="eyebrow">Today</p><h2>No workout scheduled</h2><p>Train freely or use Calendar to schedule a reviewed plan.</p>')+nextScheduledCard(report,lifecycle)+continuityHtml+'<div class="today-training-actions">'+(firstRun?'':'<button type="button" class="btn-primary" data-today-resume data-today-action="empty">Start workout</button>')+'<button type="button" class="btn-secondary" data-today-calendar>Open calendar</button></div>';
  }
  host.querySelector('[data-today-train]')?.addEventListener('click',e=>runTrainingAction('start',{sessionId:e.currentTarget.dataset.todayTrain,revisionAt:active?.revisionAt}));
  host.querySelector('[data-today-lifecycle]')?.addEventListener('click',()=>runTrainingAction('review',{sessionId:active?.id,revisionAt:active?.revisionAt}));
  host.querySelector('[data-today-view-workout]')?.addEventListener('click',()=>window.LoadnoteProgramWorkoutViewerUI?.open?.(lifecycle?.program?.id,active?.id));
  host.querySelector('[data-today-resume]')?.addEventListener('click',event=>runTrainingAction(event.currentTarget.dataset.todayAction));
  host.querySelector('[data-today-history]')?.addEventListener('click',()=>{showTab('workouts');showSubTab('workouts','wo-history');});
  host.querySelector('[data-today-calendar]')?.addEventListener('click',()=>showTab('calendar'));
  window.LoadnoteBeginnerFirstWeekUI?.render?.(host,data,{asOf:today(),report,continuity});
  renderPersonalFocus(host,report,lifecycleGate);
 }

 document.addEventListener('click',event=>{if(event.target.closest?.('#tab-workouts,.mobile-nav-btn[data-tab="workouts"]'))requestTrainLauncher();},true);
 window.LoadnoteTodayTrainingUI={action:runTrainingAction,personalFocus,hasDraft};
 window.renderTodayTraining=render;
 window.renderTrainLauncher=renderTrainLauncher;
 window.openFastStartLogger=openFastStartLogger;
 window.requestTrainLauncher=requestTrainLauncher;
 ensureFastStartUI();
})();
