/* v3.92: first-workout path and action-driven, read-only guidance. */
(function(){
 'use strict';
 const model=window.LoadnoteBeginnerExperience;
 let preference=model.normalize(),loaded=false,viewIsExplicit=false,guideAnchor=null,fastOptionsAnchor=null;
 let freshWeb=false,firstWorkoutSession=false;
 function load(){if(!loaded){try{preference=model.read(localStorage);}catch{}loaded=true;}return preference;}
 function initialize(state){
  try{
   const raw=localStorage.getItem(model.KEY);
   viewIsExplicit=raw!==null;
   preference=raw===null&&model.isNewAthlete(state)?model.normalize({view:'simple'}):model.read(localStorage);
  }catch{preference=model.normalize();viewIsExplicit=false;}
  try{
   freshWeb=!window.Capacitor?.isNativePlatform?.()&&model.isNewAthlete(state)&&
    !(typeof readLoggerDraft==='function'&&readLoggerDraft());
  }catch{freshWeb=false;}
  if(freshWeb){
   const button=document.querySelector('[data-beginner-entry="log"]');
   const label=document.getElementById('first-workout-entry-label');
   if(label)label.textContent='Log your first workout';
   if(button){button.setAttribute('aria-labelledby','first-workout-entry-label');button.setAttribute('aria-describedby','first-workout-entry-description');}
  }
  loaded=true;apply();
 }
 function change(patch){
  try{preference=model.write(localStorage,load(),patch);viewIsExplicit=true;}
  catch{apply();window.showToast?.('Could not save your view preference on this device. Nothing was changed.','error');return false;}
  apply();return true;
 }
 function early(){return model.earlyTraining(typeof data==='undefined'?{}:data,{asOf:typeof today==='function'?today():null,preference:load()});}
 function refreshPresentation(){
  const guided=early().guided;
  document.body.classList.toggle('loadnote-guided-training',guided);
  for(const options of document.querySelectorAll('.beginner-exercise-options')){
   const compact=guided&&!document.body.classList.contains('training-execution-active');
   if(options.dataset.guided!==String(compact)){options.dataset.guided=String(compact);options.open=!compact;}
  }
  return guided;
 }
 function refreshHomeImport(){
  if(typeof data==='undefined'||window.Capacitor?.isNativePlatform?.())return;
  const host=document.getElementById('simple-view-banner');if(!host)return;
  let action=document.getElementById('home-bring-program');
  const card=document.getElementById('onboarding-card');
  const returning=(!model.isNewAthlete(data)||!!load().entry||!!data.onboardingDismissed)&&(!card||card.classList.contains('hidden'));
  if(!action&&returning){
   action=document.createElement('button');action.type='button';action.id='home-bring-program';action.className='btn-secondary';
   action.textContent='Import training';action.onclick=()=>openImportChoice(action);
   host.prepend(action);
  }
  if(action)action.hidden=!returning;
 }
 function openImportChoice(trigger=document.activeElement){
  if(document.getElementById('home-import-choice')?.open)return;
  const d=document.createElement('dialog');
  d.id='home-import-choice';d.className='card schedule-dialog custom-program-dialog';
  d.setAttribute('aria-labelledby','home-import-title');
  d.innerHTML='<h2 id="home-import-title">What are you importing?</h2><p>Choose where your training belongs. Nothing is saved or scheduled yet.</p>'+
   '<div class="beginner-secondary-choices"><button type="button" class="onboard-tip" data-import-choice="history"><span><b>Import completed workouts</b><span class="beginner-entry-desc">Actual sets, weights and dates from training you already did.</span></span></button>'+
   '<button type="button" class="onboard-tip" data-import-choice="program"><span><b>Import a future program</b><span class="beginner-entry-desc">Planned workouts and targets. Resume an unfinished program draft here.</span></span></button></div>'+
   '<button type="button" class="btn-secondary" data-import-choice="cancel">Cancel</button>';
  let selected=false;
  d.addEventListener('close',()=>{d.remove();if(!selected&&trigger?.isConnected)trigger.focus();},{once:true});
  d.querySelector('[data-import-choice="cancel"]').onclick=()=>d.close();
  d.querySelector('[data-import-choice="history"]').onclick=()=>{
   if(!window.LoadnoteWorkoutHistoryImportUI?.open||window.loggerSaving)return;
   selected=true;d.close();d.remove();
   window.showTab?.('workouts');window.showSubTab?.('workouts','wo-history');
   document.querySelector('[data-workout-action="import-completed-spreadsheet"]')?.focus();
   window.LoadnoteWorkoutHistoryImportUI.open();
  };
  d.querySelector('[data-import-choice="program"]').onclick=()=>{
   if(!window.LoadnoteCustomProgramUI?.openQuick)return;
   selected=true;d.close();d.remove();trigger?.focus();
   window.LoadnoteCustomProgramUI.openQuick();
  };
  document.body.append(d);d.showModal();d.querySelector('[data-import-choice="history"]').focus();
 }
 function apply(){
  const p=load();
  document.body.classList.toggle('loadnote-simple-view',p.view==='simple');
  // Fresh installs default to a calm presentation, but do not remove
  // established Home routes before an athlete explicitly chooses first logging.
  document.body.classList.toggle('loadnote-first-workout',p.entry==='log'||viewIsExplicit&&p.view==='simple');
  const banner=document.getElementById('simple-view-banner');if(banner)banner.hidden=false;
  const homeToggle=document.getElementById('simple-show-all');if(homeToggle){homeToggle.setAttribute('aria-pressed',String(p.view==='simple'));const current=homeToggle.querySelector('[data-home-current]'),action=homeToggle.querySelector('[data-home-action]');if(current)current.textContent=p.view==='simple'?'Simple Home':'Full Home';if(action)action.textContent=p.view==='simple'?'Use Full Home':'Use Simple Home';}
  const choice=document.getElementById('beginner-simple-choice');if(choice)choice.checked=p.view==='simple';
  const toggle=document.getElementById('profile-simple-view');if(toggle){toggle.setAttribute('aria-pressed',String(p.view==='simple'));toggle.textContent=p.view==='simple'?'On':'Off';}
  const card=document.getElementById('onboarding-card');if(card&&p.entry)card.classList.add('hidden');
  refreshPresentation();renderGuide();refreshHomeImport();
  if(typeof invalidateViews==='function')invalidateViews();
  window.renderBeginnerCoach?.();
  window.LoadnoteHistoryClarityUI?.layout?.();
  window.LoadnoteSimpleHomeUI?.render?.();
 }
 function firstWorkoutEntry(){return freshWeb&&!load().entry&&typeof data!=='undefined'&&model.isNewAthlete(data);}
 function enter(entry,{preserveView=false,trigger=document.activeElement}={}){
  const startFirst=entry==='log'&&firstWorkoutEntry();
  const simple=document.getElementById('beginner-simple-choice')?.checked;
  // Opening a preview is not a choice to replace Home or change training.
  if(entry==='program'){openImportChoice(trigger);return;}
  if(!change({entry,view:preserveView?load().view:simple?'simple':'full'}))return;
  if(entry==='log'){
   if(startFirst)firstWorkoutSession=true;
   renderGuide();
   window.openFastStartLogger?.({compact:true,focusFirstWorkout:startFirst});
   return;
  }
  if(entry==='help'){window.LoadnoteBeginnerProgramUI?.open();return;}
 }
 function observations(){
  const rows=[...document.querySelectorAll('#exercise-rows > div')];
  const namedExercise=rows.some(row=>!!row.querySelector('.ex-name')?.value.trim());
  const enteredSet=rows.some(row=>{
   if(!row.querySelector('.ex-name')?.value.trim())return false;
   if(row.dataset.type==='cardio')return Number(row.querySelector('.set-duration')?.value)>0||
    Number(row.querySelector('[data-cardio-duration]')?.value)>0;
   return [...row.querySelectorAll('.logger-set')].some(set=>
    Number(set.querySelector('.set-reps')?.value)>0||Number(set.querySelector('.set-duration')?.value)>0);
  });
  return {namedExercise,enteredSet,reviewOpen:!!document.getElementById('workout-review')?.open};
 }
 function renderGuide(){
  refreshPresentation();
  const host=document.getElementById('beginner-workout-guide');if(!host)return;
  if(!guideAnchor){guideAnchor=document.createComment('Workout guide position');host.before(guideAnchor);}
  const rows=document.getElementById('exercise-rows');
  if(early().guided&&rows){if(rows.nextElementSibling!==host)rows.after(host);}
  else if(guideAnchor.nextSibling!==host)guideAnchor.after(host);
  // The setup disclosure remains reachable without preceding the set entry.
  const fastOptions=document.getElementById('train-fast-options');
  if(fastOptions){
   if(!fastOptionsAnchor){fastOptionsAnchor=document.createComment('Workout options position');fastOptions.before(fastOptionsAnchor);}
   if(early().guided&&rows){if(host.nextElementSibling!==fastOptions)host.after(fastOptions);}
   else if(fastOptionsAnchor.nextSibling!==fastOptions)fastOptionsAnchor.after(fastOptions);
  }
  const p=load(),editing=typeof workoutEdit!=='undefined'&&!!workoutEdit;
  const workouts=typeof data!=='undefined'?(data.workouts||[]):[];
  const units=document.getElementById('first-workout-units');
  if(units)units.hidden=!firstWorkoutSession||editing||workouts.length>0||p.entry!=='log';
  host.hidden=p.guide!=='active'||editing||(workouts.length>0&&p.entry===null);
  const obs=observations(),index=model.guideStage(obs);
  const compact=early().guided||document.body.classList.contains('training-execution-active')&&!obs.reviewOpen;
  if(host.dataset.compact!==String(compact)){host.open=!compact;host.dataset.compact=String(compact);}
  const reviewTip=document.getElementById('beginner-review-tip');
  if(reviewTip)reviewTip.hidden=host.hidden||!obs.reviewOpen;
  if(host.hidden)return;
  if(host.dataset.guideStage===String(index))return;
  host.dataset.guideStage=String(index);
  const step=model.steps[index];
  host.innerHTML='<summary>Workout tips</summary><p class="more-hint">First workout · '+(index+1)+' of 4</p>'+
   '<h3>'+step.title+'</h3><p>'+step.body+'</p>'+
   '<div class="beginner-actions"><button type="button" class="btn-secondary" data-guide="skip">Hide tips</button></div>'+
   '<p class="more-hint">These tips follow your actions. Only Save workout records your session.</p>';
  host.querySelector('[data-guide="skip"]')?.addEventListener('click',()=>{
   if(change({guide:'skipped'}))document.getElementById('workout-mode-title')?.focus({preventScroll:true});
  });
 }
 function preferencesHTML(){
  const p=load();return '<div class="profile-preference-row simple-home-preference"><div><b>Simple Home</b><p class="more-hint" id="profile-simple-help">Simpler training screens and history. Your workouts and programming are unchanged. Saved on this device.</p></div><button type="button" class="btn-secondary" id="profile-simple-view" aria-label="Simple Home" aria-describedby="profile-simple-help" aria-pressed="'+(p.view==='simple')+'">'+(p.view==='simple'?'On':'Off')+'</button></div><div class="profile-guide-actions"><button type="button" class="btn-secondary" id="profile-replay-guide">Replay workout tips</button><button type="button" class="btn-secondary" id="profile-starting-choices">Choose how to start</button></div>';
 }
 function bindPreferences(host){
  host.querySelector('#profile-simple-view')?.addEventListener('click',()=>change({view:load().view==='simple'?'full':'simple'}));
  host.querySelector('#profile-replay-guide')?.addEventListener('click',()=>{
   if(change({guide:'active',step:0,entry:load().entry||'log'})){
    const guide=document.getElementById('beginner-workout-guide');if(guide)delete guide.dataset.guideStage;
    window.openFastStartLogger?.({compact:true});renderGuide();if(guide)guide.open=true;
    guide?.scrollIntoView({block:'start'});
   }
  });
  host.querySelector('#profile-starting-choices')?.addEventListener('click',()=>{
   if(change({entry:null})){
    window.showTab?.('dashboard');const card=document.getElementById('onboarding-card');
    card?.classList.remove('hidden');card?.scrollIntoView({block:'start'});
    card?.querySelector('[data-beginner-entry=log]')?.focus();
   }
  });
 }
 function saved({editing=false}={}){if(!editing){firstWorkoutSession=false;if(load().guide==='active')change({guide:'complete'});else {renderGuide();refreshHomeImport();}}}
 window.LoadnoteBeginnerUI={start:entry=>enter(entry,{preserveView:true}),apply,initialize,renderGuide,preferencesHTML,bindPreferences,saved,early,refreshPresentation,refreshHomeImport,firstWorkoutEntry,selected:()=>!!load().entry,entry:()=>load().entry};
 document.addEventListener('DOMContentLoaded',()=>{
  apply();
  document.querySelectorAll('[data-beginner-entry]').forEach(b=>b.addEventListener('click',event=>enter(b.dataset.beginnerEntry,{trigger:event.currentTarget})));
  document.getElementById('beginner-simple-choice')?.addEventListener('change',event=>change({view:event.currentTarget.checked?'simple':'full'}));
  document.getElementById('simple-show-all')?.addEventListener('click',()=>change({view:load().view==='simple'?'full':'simple'}));
  const refresh=event=>{
   if(!event.target?.closest?.('#exercise-rows,#workout-review,[data-workout-action],#training-cockpit'))return;
   requestAnimationFrame(renderGuide);
  };
  for(const action of ['input','change','click'])document.addEventListener(action,refresh,true);
 });
})();
