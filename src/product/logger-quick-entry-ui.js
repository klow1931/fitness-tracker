/* v2.74 — one-tap RPE, completion, and exercise-aware next-set flow. */
(function(){
 'use strict';
 let focusedSet=null,lastCompletion=null;
 function fingerprint(set){const row=set.closest('#exercise-rows > div');return JSON.stringify([currentUnit(),document.getElementById('wo-date')?.value,row?.querySelector('.ex-name')?.value,...[...set.querySelectorAll('input')].map(i=>i.type==='checkbox'?i.checked:i.value)]);}
 function canUndo(){return !!lastCompletion?.set?.isConnected&&lastCompletion.set.querySelector('.set-done-check')?.checked&&fingerprint(lastCompletion.set)===lastCompletion.after;}
 function undo(){
  if(!canUndo()){lastCompletion=null;window.refreshTrainingCockpit?.();return false;}
  const entry=lastCompletion;lastCompletion=null;
  entry.set.querySelector('.set-rpe').value=entry.rpe;
  entry.set.querySelector('.set-done-check').checked=false;entry.set.classList.remove('set-row-done');
  window.LoadnoteRestTimer?.restoreCheckpoint?.(entry.restBefore,entry.restAfter);
  focusedSet=entry.set;window.LoadnoteTrainingCockpitUI?.onSetUndone?.();
  saveLoggerDraft();updateTrainingFlow();refresh();window.refreshGymFloorUI?.();window.refreshTrainingCockpit?.();
  showToast('Set completion undone; load and reps kept','info');return true;
 }
 const H=()=>window.LoadnoteLoggerQuickEntry;
 function snapshot(set){return {reps:set.querySelector('.set-reps')?.value||'',duration:set.querySelector('.set-duration')?.value||'',done:!!set.querySelector('.set-done-check')?.checked};}
 function ensureCheck(set){
  let check=set.querySelector('.set-done-check');if(check)return check;
  check=document.createElement('input');check.type='checkbox';check.className='set-done-check';check.setAttribute('aria-label','Mark set done');check.title='Mark set done';
  check.addEventListener('change',()=>{set.classList.toggle('set-row-done',check.checked);if(check.checked&&data.gymMode)startRest(90);});
  const number=set.querySelector('.set-number');number?.after(check);return check;
 }
 function bar(set){
  let host=set.querySelector('.quick-set-entry');if(host)return host;
  host=document.createElement('div');host.className='quick-set-entry';host.hidden=true;
  const chips=H().RPE_VALUES.map(v=>'<button type="button" class="quick-rpe-chip" data-quick-rpe="'+v+'">'+v+'</button>').join('');
  host.innerHTML='<span class="quick-set-label">Log set · tap RPE</span><details class="beginner-effort-options" open><summary>Effort (optional)</summary><div class="quick-rpe-chips">'+chips+'</div></details><button type="button" class="quick-done-no-rpe" data-quick-done>Done without RPE</button><button type="button" class="btn-primary quick-complete-guided" data-quick-complete>Complete set</button>';
  // Keep numeric-input focus until the completion click is delivered. Safari
  // can otherwise blur the input on mousedown, write a checkpoint, and move
  // this button when a save warning appears before mouseup. Keyboard clicks
  // retain their native activation; completion still runs through complete().
  host.querySelectorAll('button').forEach(button=>button.addEventListener('mousedown',event=>{if(event.button===0)event.preventDefault();}));
  set.appendChild(host);return host;
 }
 function setState(set,active){
  set.classList.toggle('logger-active-set',active);
  const guided=!!window.LoadnoteBeginnerUI?.early?.().guided;
  const host=bar(set);host.hidden=!(active&&(guided||H().entered(snapshot(set))));
  const effort=host.querySelector('.beginner-effort-options');
  if(effort.dataset.guided!==String(guided)){effort.dataset.guided=String(guided);effort.open=!guided;}
  let heading=set.querySelector('.beginner-set-label');
  if(!heading){heading=document.createElement('p');heading.className='beginner-set-label';set.prepend(heading);}
  const units=(set.querySelector('.set-duration')?'Seconds':'Reps')+' · Weight ('+unitLabel()+') · RPE optional';if(heading.textContent!==units)heading.textContent=units;
  const needsLoad=set.querySelector('.set-weight')?.value.trim()==='';
  const label=host.querySelector('.quick-set-label');
  const nextLabel=needsLoad?'Enter load (0 for bodyweight) to log':'Log set · tap RPE';
  // Avoid redundant DOM writes: the logger observes these rows for changes.
  if(label&&label.textContent!==nextLabel)label.textContent=nextLabel;
  host.querySelectorAll('[data-quick-rpe],[data-quick-done],[data-quick-complete]').forEach(button=>{const disabled=needsLoad||(guided&&!H().entered(snapshot(set)));if(button.disabled!==disabled)button.disabled=disabled;});
 }
 function rows(){return [...document.querySelectorAll('#exercise-rows .sets-container > div')];}
 function activeSet(){
  const all=rows(),eligible=all.filter(s=>H().entered(snapshot(s))&&!s.querySelector('.set-done-check')?.checked);
  if(focusedSet?.isConnected&&!focusedSet.querySelector('.set-done-check')?.checked)return focusedSet;
  return eligible[0]||(window.LoadnoteBeginnerUI?.early?.().guided?all.find(s=>!s.querySelector('.set-done-check')?.checked):null)||null;
 }
 function refresh(){
  if(!window.LoadnoteLoggerQuickEntry)return;const active=activeSet();
  for(const set of rows())setState(set,set===active);
 }
 function complete(set,rpe){
  if(!set?.isConnected||set.querySelector('.set-done-check')?.checked)return false;
  const row=set.closest('#exercise-rows > div'),name=row?.querySelector('.ex-name');
  // Null is the explicit 'Done without RPE' action; undefined retains typed effort.
  const effort=rpe===null?'':rpe===undefined?(set.querySelector('.set-rpe')?.value??''):rpe;
  const values={...snapshot(set),name:name?.value||'',trackBy:row?.dataset.trackBy,weight:set.querySelector('.set-weight')?.value??'',rpe:effort};
  const invalid=H().completionError(values);
  if(invalid){loggerValidationFailure(invalid.field==='name'?name:set.querySelector('.set-'+invalid.field),invalid.message);return false;}
  window.LoadnoteAccessibility?.clearErrors();
  const entry={set,rpe:set.querySelector('.set-rpe')?.value||'',restBefore:window.LoadnoteRestTimer?.checkpoint?.()};
  const input=set.querySelector('.set-rpe');if(rpe!==undefined&&input){input.value=rpe===null?'':String(H().normalizeRpe(rpe));input.dispatchEvent(new Event('input',{bubbles:true}));}
  const check=ensureCheck(set);check.checked=true;check.dispatchEvent(new Event('change',{bubbles:true}));
  entry.restAfter=window.LoadnoteRestTimer?.checkpoint?.();entry.after=fingerprint(set);lastCompletion=entry;
  if(window.LoadnoteRestTimer?.snapshot?.().active&&document.activeElement?.matches?.('#exercise-rows input'))document.activeElement.blur();
  const all=rows(),index=all.indexOf(set);focusedSet=null;saveLoggerDraft();updateTrainingFlow();refresh();
  const model=all.map(row=>({done:!!row.querySelector('.set-done-check')?.checked})),nextIndex=window.LoadnoteGymFloor?.nextUnfinishedIndex(model,index)??-1,next=nextIndex>=0?all[nextIndex]:null;
  if(next){
    const transitioned=window.LoadnoteTrainingCockpitUI?.onSetComplete?.(set,next)||false;
    focusedSet=transitioned?null:next;refresh();
    if(!transitioned){
      // Wait for cockpit/dock layout updates before locating the next entry.
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(next.isConnected)next.scrollIntoView({block:'center',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}));
      const weight=next.querySelector('.set-weight'),measure=next.querySelector('.set-reps,.set-duration'),rpeInput=next.querySelector('.set-rpe');
      const target=weight&&weight.value===''?weight:measure&&measure.value===''?measure:rpeInput||measure||weight;
      // Rest is a pause in entry, not a request to open the next numeric keyboard.
      if(window.LoadnoteRestTimer?.snapshot?.().active){
        if(document.activeElement?.matches?.('#exercise-rows input'))document.activeElement.blur();
      }else setTimeout(()=>{if(!next.isConnected||!check.checked||window.LoadnoteRestTimer?.snapshot?.().active)return;target?.focus({preventScroll:true});try{target?.select();}catch{}},120);
    }
  }
  window.refreshGymFloorUI?.();window.refreshTrainingCockpit?.();
  return true;
 }
 document.addEventListener('focusin',event=>{
  const input=event.target.matches?.('.set-reps,.set-duration,.set-weight,.set-rpe')?event.target:null;
  const set=input?.closest?.('.sets-container > div');
  if(set){focusedSet=set;refresh();}
 });
 document.addEventListener('click',event=>{
  const chip=event.target.closest?.('[data-quick-rpe]');if(chip){const set=chip.closest('.sets-container > div');if(set)complete(set,chip.dataset.quickRpe);return;}
  const completeButton=event.target.closest?.('[data-quick-complete]');if(completeButton){const set=completeButton.closest('.sets-container > div');if(set)complete(set,undefined);return;}
  const done=event.target.closest?.('[data-quick-done]');if(done){const set=done.closest('.sets-container > div');if(set)complete(set,null);}
 });
 window.refreshLoggerQuickEntry=refresh;
 window.completeLoggerSetQuickly=complete;
 window.LoadnoteQuickCompletionUndo={canUndo,undo};
})();
