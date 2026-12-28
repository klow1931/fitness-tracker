/* v7.41 — early-session presentation. No workout or programming mutations. */
(function(){
 'use strict';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function history(){showTab('workouts');showSubTab('workouts','wo-history');}
 function firstSteps(){
  const early=window.LoadnoteBeginnerUI?.early?.();
  return !!early?.guided||!!(document.body.classList.contains('loadnote-simple-view')&&
   typeof data!=='undefined'&&!window.LoadnoteBeginnerExperience?.hasSavedActivity(data));
 }
 function train(){showTab('workouts');showSubTab('workouts','wo-log');window.requestTrainLauncher?.();}
 function ask(question){
  showTab('coach');showSubTab('coach','co-chat');
  if(question)void window.LoadnoteCoachCompanionUI?.ask(question);
  else window.revealNavigationTarget?.('chat-input');
 }
 function questions(){return firstSteps()?['How do I get started?','How do I log my workout?','What does RPE mean?','Build a program','App help']:null;}
 function progress(report){
  const early=window.LoadnoteBeginnerUI?.early?.();if(!early||!firstSteps())return null;
  const milestones=report.summary?.milestones||[],hasWorkouts=early.workouts.length>0;
  const html='<div class="progress-story-head"><div><p class="eyebrow">YOUR PROGRESS</p><h2>'+(hasWorkouts?'Your training is taking shape.':'Your progress starts here.')+'</h2>'+(hasWorkouts?'<p>'+early.weekCount+' workout'+(early.weekCount===1?'':'s')+' saved in the last 7 days.</p>':'')+'</div></div>'+
   '<p class="beginner-progress-next">'+(hasWorkouts?'You have a starting point! Repeat an exercise and log the weight, reps and effort if you know it. Comparable sessions help show change over time.':'Your first saved workout will appear here. Log today’s workout or import completed training. No personal record needed.')+'</p>'+
   (hasWorkouts?'<p class="more-hint">Too early to call a strength trend. Keep your actual training history separate from plans and estimates.</p>':'')+
   (hasWorkouts?'<div class="beginner-progress-list">'+early.recent.map(w=>'<article><b>'+esc(formatDate(w.date))+'</b><p>'+w.exercises.map(e=>esc(e.name)).join(' · ')+'</p><button type="button" class="btn-secondary" data-beginner-progress-workout="'+esc(w.id)+'">View workout</button></article>').join('')+'</div>':'')+
   (milestones.length?'<details><summary>Recent milestones</summary>'+milestones.map(m=>'<p>'+esc(m.headline)+'</p>').join('')+'</details>':'')+
   '<div class="beginner-progress-actions"><button type="button" class="btn-primary" data-beginner-progress-log>Go to Train</button><button type="button" class="btn-secondary" data-beginner-progress-history>Workout history</button>'+(hasWorkouts?'':'<button type="button" class="btn-secondary" data-beginner-progress-import>Import completed workouts</button>')+'</div>'+
   '<details class="progress-story-method"><summary>How to read these stories</summary><p class="more-hint">'+esc(report.summary?.note||'Progress summarizes saved training. These stories do not create a readiness score or prove what caused a result.')+'</p></details>';
  return {html,bind:host=>{
   host.querySelector('[data-beginner-progress-log]').onclick=train;
   host.querySelector('[data-beginner-progress-history]').onclick=history;
   host.querySelector('[data-beginner-progress-import]')?.addEventListener('click',()=>{history();window.LoadnoteWorkoutHistoryImportUI?.open();});
   for(const button of host.querySelectorAll('[data-beginner-progress-workout]'))button.onclick=()=>{
    const record=(data.workouts||[]).find(w=>String(w.id)===button.dataset.beginnerProgressWorkout);
    if(record)openWorkoutHistoryRecord(record);
   };
  }};
 }
 function coach(){
  const guided=!!window.LoadnoteBeginnerUI?.refreshPresentation?.();
  for(const [sub,id] of [['co-programs','beginner-coach-plan'],['co-today','beginner-coach-today']]){
   const parent=document.querySelector('[data-panel="coach"][data-sub="'+sub+'"]');if(!parent)continue;
   let host=document.getElementById(id);
   if(!guided&&(sub!=='co-today'||!firstSteps())){host?.remove();document.body.classList.remove('beginner-coach-expanded');continue;}
   if(!host){host=document.createElement('section');host.id=id;host.className='card';parent.prepend(host);}
   let plans=[];try{plans=LoadnoteBeginnerProgram.saved(data,LoadnoteBeginnerProgramUI.dateOptions());}catch{}
   const expanded=document.body.classList.contains('beginner-coach-expanded');
   const today=sub==='co-today',draft=typeof readLoggerDraft==='function'&&readLoggerDraft()||typeof loggerHasContent==='function'&&loggerHasContent();
   // For someone who hasn't chosen a plan, allow a conversation before setup.
   host.innerHTML=(today&&!draft?'<div class="beginner-coach-intro"><p class="eyebrow">MEET YOUR COACH</p><h2>Not sure where to start?</h2><p>Ask a question in your own words. Coach can help offline, without an account.</p><div class="beginner-progress-actions"><button type="button" class="btn-primary" data-beginner-coach-question>How do I get started?</button><button type="button" class="btn-secondary" data-beginner-coach-effort>What does RPE mean?</button></div></div>':'')+'<p class="eyebrow">YOUR TRAINING</p><h2>'+(plans.length?'Your saved training plan':'Start with one workout')+'</h2><p>'+
    (plans.length?plans.map(p=>esc(p.config.name)).join(' · '):'Log exercises you know, or create a simple first plan. No max or account is required.')+'</p>'+
    '<div class="beginner-progress-actions"><button type="button" class="'+(today?'btn-secondary':'btn-primary')+'" data-beginner-coach-train>Go to Train</button><button type="button" class="btn-secondary" data-beginner-coach-plan>'+(plans.length?'Review saved plan':'Create my first plan')+'</button><button type="button" class="btn-secondary" data-beginner-coach-ask>Ask Coach</button></div>'+
    (guided?'<button type="button" class="btn-secondary" data-beginner-coach-tools aria-expanded="'+expanded+'">'+(expanded?'Hide training tools':'More training tools')+'</button>':'');
   host.querySelector('[data-beginner-coach-train]').onclick=train;
   host.querySelector('[data-beginner-coach-question]')?.addEventListener('click',()=>ask('How do I get started?'));
   host.querySelector('[data-beginner-coach-effort]')?.addEventListener('click',()=>ask('What does RPE mean?'));
   host.querySelector('[data-beginner-coach-plan]').onclick=()=>plans.length?LoadnoteBeginnerProgramUI.openSaved():LoadnoteBeginnerProgramUI.open();
   host.querySelector('[data-beginner-coach-ask]').onclick=()=>ask();
   host.querySelector('[data-beginner-coach-tools]')?.addEventListener('click',()=>{document.body.classList.toggle('beginner-coach-expanded');coach();});
  }
 }
 window.LoadnoteBeginnerTrainingUI={progress,coach,firstSteps,questions};
 window.renderBeginnerCoach=coach;
})();
