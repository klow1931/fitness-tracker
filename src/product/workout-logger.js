/* v1.2: recoverable workout drafts and logger validation. History stays in the existing schema. */
const LOGGER_DRAFT_KEY = 'loadnote-workout-draft-v1';
let lastLoggerDraftStamp=0;
function validLoggerNumber(value, min, max = Infinity, integer = false) {
  return value !== '' && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max && (!integer || Number.isInteger(Number(value)));
}
function readLoggerDraft() {
  return LoadnoteDraftRecovery.read(localStorage,LOGGER_DRAFT_KEY,LoadnoteDraft.normalize);
}
function loggerHasContent() {
  return !!pendingPrescription || !!pendingSessionTiming || [...document.querySelectorAll('#exercise-rows input:not([type=checkbox]), #wo-notes, #session-intent input, #session-intent select')].some(i => i.value !== '');
}
function captureLoggerDraft() {
  const value = (row, selector) => row.querySelector(selector)?.value || '';
  return { version: 3, date: document.getElementById('wo-date').value, notes: document.getElementById('wo-notes').value,
    unit: currentUnit(), program: pendingProgramSession, edit: workoutEdit, sessionIntent: readSessionIntentDraft(), updatedAt: (lastLoggerDraftStamp=Math.max(Date.now(),lastLoggerDraftStamp+1)),
    rows: [...document.querySelectorAll('#exercise-rows > div')].map(row => ({
      type: row.dataset.type, trackBy: row.dataset.trackBy,cardioDone:!!row.querySelector('.cardio-done')?.checked,
      name:value(row,'.ex-name'),note:value(row,'.ex-note'),duration:value(row,'.cardio-duration'),distance:value(row,'.cardio-distance'),distanceUnit:value(row,'.cardio-distance-unit'),avgHr:value(row,'.cardio-hr'),
      sets:[...row.querySelectorAll('.sets-container > div')].map(s=>({reps:value(s,'.set-reps'),duration:value(s,'.set-duration'),weight:value(s,'.set-weight'),rpe:value(s,'.set-rpe'),done:!!s.querySelector('.set-done-check')?.checked,showCompletion:!!s.querySelector('.set-done-check'),...(s.dataset.recordedIncomplete==='true'?{recordedIncomplete:true}:{}),...(s.dataset.prescribedExercise&&s.dataset.prescribedRpe?{prescribedRpe:Number(s.dataset.prescribedRpe),prescribedExercise:s.dataset.prescribedExercise}:{})}))
    })) };
}
function saveLoggerDraft() {
  const status = document.getElementById('logger-draft-status');
  if (!status) return;
  if(loggerHasContent())window.clearWorkoutRecap?.();
  let saved=false,health='failed';
  try {
    if (loggerHasContent()) {
      const result=LoadnoteDraftRecovery.write(localStorage,LOGGER_DRAFT_KEY,captureLoggerDraft());
      saved=result.saved;
      health=!saved?'failed':result.redundant?'saved':'degraded';
      status.textContent=!saved
        ? 'Draft not saved. Keep this page open and retry. A training backup does not contain unfinished sets.'
        : result.redundant
          ? 'Draft saved on this device'
          : result.recoveryOnly
            ? 'Draft saved in recovery copy · main copy unavailable. Retry for second copy.'
            : 'Draft saved on this device · recovery copy unavailable. Retry for second copy.';
    } else {
      saved=LoadnoteDraftRecovery.clear(localStorage,LOGGER_DRAFT_KEY);
      health=saved?'saved':'failed';
      status.textContent=saved?'Draft saves on this device as you train.':'Draft could not be cleared. Retry before closing.';
    }
  } catch (_) { status.textContent = 'Draft not saved. Keep this page open and retry. A training backup does not contain unfinished sets.'; }
  const failure=document.getElementById('logger-draft-failure');
  if(failure)failure.hidden=health!=='failed';
  window.LoadnoteDraftSaveHealth=health;
  window.refreshTrainingCockpitSaveStatus?.();
  updateLoggerSummary();
  renderPrescriptionSummary();
  updateSessionComparisons();
  window.LoadnoteSetGuidanceUI?.render();
  return saved;
}
function updateLoggerSummary() {
  let total = 0, done = 0;
  document.querySelectorAll('#exercise-rows .sets-container').forEach(c => {
    [...c.children].forEach((s, i) => {
      const label = s.querySelector('.set-number');
      if (label && label.textContent !== String(i + 1)) label.textContent = String(i + 1);
      if (s.querySelector('.set-done-check')?.checked) done++;
      total++;
    });
  });
  document.getElementById('logger-summary').textContent = `${document.querySelectorAll('#exercise-rows > div').length} exercises · ${done}/${total} sets checked`;
  if(typeof updateTrainingFlow==='function')updateTrainingFlow();
}
function loggerValidationFailure(input,message){showToast(message,'error');if(window.LoadnoteAccessibility)return window.LoadnoteAccessibility.reportError(input,message);input?.focus();return false;}
function validateWorkoutForm() {
  window.LoadnoteAccessibility?.clearErrors();
  const completedOnly=!!pendingPrescription&&!workoutEdit;
  for (const row of document.querySelectorAll('#exercise-rows > div')) {
    row.classList.remove('training-collapsed');
    if(completedOnly&&row.dataset.type==='cardio'&&!row.querySelector('.cardio-done')?.checked)continue;
    const eligible=input=>!completedOnly||!input.closest('.sets-container > div')||!!input.closest('.sets-container > div').querySelector('.set-done-check')?.checked;
    const name = row.querySelector('.ex-name');
    const entered = [...row.querySelectorAll('input[type=number]')].some(i => eligible(i)&&(i.value !== '' || i.validity.badInput));
    if (entered && !name.value.trim()) return loggerValidationFailure(name,'Name every exercise with entered values.');
    for (const input of row.querySelectorAll('input[type=number]')) {
      if(!eligible(input))continue;
      const isReps = input.classList.contains('set-reps');
      const isRpe = input.classList.contains('set-rpe');
      if (input.validity.badInput || (input.value !== '' && !validLoggerNumber(input.value, Number(input.min || 0), isRpe ? 10 : Infinity, isReps))) {
        return loggerValidationFailure(input,isRpe ? 'RPE must be between 1 and 10.' : 'Use valid, nonnegative values and whole-number reps.');
      }
    }
    for (const set of row.querySelectorAll('.sets-container > div')) {
      const measure = set.querySelector('.set-reps, .set-duration');
      if(!eligible(measure))continue;
      const load=set.querySelector('.set-weight');
      if(Number(measure.value)>0&&load&&load.value.trim()==='')return loggerValidationFailure(load,'Enter the load you used, or explicitly enter 0 for bodyweight / no added load. A blank load is unknown.');
      if ([...set.querySelectorAll('input[type=number]')].some(i => i.value !== '') && !measure.value) {
        return loggerValidationFailure(measure,'Enter reps or hold seconds for each filled set.');
      }
    }
    if (name.value.trim() && row.dataset.type === 'cardio' && !(Number(row.querySelector('.cardio-duration').value) > 0 || Number(row.querySelector('.cardio-distance').value) > 0)) {
      return loggerValidationFailure(row.querySelector('.cardio-duration'),'Enter a duration or distance for cardio.');
    }
  }
  return true;
}
function initWorkoutLogger() {
  const draft = readLoggerDraft();
  lastLoggerDraftStamp=Math.max(lastLoggerDraftStamp,Number(draft?.updatedAt)||0);
  const container = document.getElementById('exercise-rows');
  if (!container) return;
  if (draft) {
    // The unfinished workout is checkpointed synchronously, but the general
    // unit preference uses a debounced IndexedDB write. An immediate reload
    // (especially during an offline interruption) can therefore recover a
    // newer draft than the stored preference. Honor the draft's explicit unit
    // so the athlete sees the same entered weights, not converted values.
    if (draft.unit !== currentUnit()) {
      data.unit = draft.unit;
      updateUnitToggle();
      document.querySelectorAll('.unit-label').forEach(el => el.textContent = unitLabel());
      const plateBar = document.getElementById('plate-bar');
      if (plateBar) plateBar.value = draft.unit === 'lb' ? 45 : 20;
      saveData(data);
    }
    container.innerHTML = '';
    draft.rows.forEach(saved => {
      addExerciseRow({ type: saved.type, trackBy: saved.trackBy, sets: (saved.sets || []).map(s=>({done:s.done,showCompletion:s.showCompletion||s.done,recordedIncomplete:s.recordedIncomplete,prescribedRpe:s.prescribedRpe,prescribedExercise:s.prescribedExercise})) });
      const row = container.lastElementChild;
      const put = (target,selector,value) => { const input=target.querySelector(selector); if(input) input.value=value ?? ''; };
      put(row,'.ex-name',saved.name); put(row,'.ex-note',saved.note);
      if(row.querySelector('.cardio-done'))row.querySelector('.cardio-done').checked=!!saved.cardioDone;
      for (const key of ['duration','distance','avgHr','distanceUnit']) put(row, {duration:'.cardio-duration',distance:'.cardio-distance',avgHr:'.cardio-hr',distanceUnit:'.cardio-distance-unit'}[key],saved[key]);
      [...row.querySelectorAll('.sets-container > div')].forEach((set,i) => {
        const values=saved.sets[i];
        for (const key of ['reps','duration','weight','rpe']) put(set,'.set-'+key,values[key]);
        const weight=set.querySelector('.set-weight');
        if(weight.value !== '' && draft.unit !== currentUnit()) weight.value=Math.round(Number(weight.value)*(currentUnit()==='lb'?2.2046226218:1/2.2046226218)*100)/100;
      });
      row.querySelectorAll('.set-done-check').forEach(c => c.parentElement.classList.toggle('set-row-done', c.checked));
    });
    document.getElementById('wo-date').value = draft.date;
    document.getElementById('wo-notes').value = draft.notes;
    pendingProgramSession = draft.program || null;
    workoutEdit = draft.edit || null;
    restoreSessionIntentDraft(draft.sessionIntent);
    document.getElementById('logger-draft-status').textContent = 'Recovered your unfinished workout';
  } else resetSessionIntent();
  const panel = document.getElementById('workout-log-card');
  panel.addEventListener('input', saveLoggerDraft);
  panel.addEventListener('change', saveLoggerDraft);
  document.getElementById('retry-logger-draft')?.addEventListener('click',saveLoggerDraft);
  new MutationObserver(saveLoggerDraft).observe(container, { childList: true, subtree: true });
  window.addEventListener('pagehide', saveLoggerDraft);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveLoggerDraft(); });
  updateLoggerSummary();
  refreshSessionMode();
  updateSessionComparisons();
  initRestTimer();
  document.getElementById('workout-review').addEventListener('cancel',event=>{if(window.loggerSaving)event.preventDefault();else reviewedSession=null;});
}
if (typeof module !== 'undefined') module.exports = { validLoggerNumber };
