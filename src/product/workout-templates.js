    // ========== Templates & Repeat Last ==========
    function fillWorkoutForm(exercises, notes, preserveRpe = false, intentOptions = {}) {
      if((exercises||[]).some(e=>e.type==='practice')){showToast('Use the dedicated sport session recorder from Calendar; practice is not strength work.','info');return false;}
      if (loggerHasContent() && !confirm('Replace the current workout draft?')) return false;
      if(intentOptions.source?.type==='repeated-workout')exercises=exercises.map(e=>{const copy={...e};if(copy.type==='cardio'){delete copy.avgHr;delete copy.targetAvgHr;}return copy;});
      window.LoadnoteEditUndoUI?.clear('logger');
      clearWorkoutRecap();
      pendingProgramSession = null;
      resetSessionEdit();
      resetSessionIntent();
      document.getElementById('wo-date').value = today();
      document.getElementById('wo-notes').value = notes || '';
      document.getElementById('exercise-rows').innerHTML = '';
      (exercises || []).forEach(ex => {
        if (ex.type === 'cardio') {
          addExerciseRow({
            name: ex.name,
            type: 'cardio',
            duration: ex.duration,
            distance: ex.distance,
            distanceUnit: ex.distanceUnit || 'km',
            avgHr: preserveRpe ? ex.avgHr : '', cardioDone: preserveRpe
          });
        } else {
          addExerciseRow({
            name: ex.name,
            type: 'strength',
            trackBy: ex.trackBy === 'duration' || (ex.sets || []).some(s => s.duration > 0 && !(s.reps > 0)) ? 'duration' : 'reps',
            sets: (ex.sets || []).map(s => {
              // Editing history is not a new confirmation of every old set.
              // Repeating a workout or loading a template never transfers completion.
              const recordedIncomplete=preserveRpe&&(s.done===false||s.completed===false);
              const done=preserveRpe&&!recordedIncomplete&&(s.done===true||s.completed===true);
              return {reps:s.reps,duration:s.duration,weight:s.weight,rpe:preserveRpe?s.rpe:'',done,
                showCompletion:!!intentOptions.source||!!intentOptions.restore?.prescription||done||recordedIncomplete,
                recordedIncomplete,...(preserveRpe&&Number.isFinite(s.prescribedRpe)&&s.prescribedRpe>=1&&s.prescribedRpe<=10?{prescribedRpe:s.prescribedRpe,prescribedExercise:ex.name}:{})};
            })
          });
        }
      });
      if (!(exercises || []).length) addExerciseRow();
      if(intentOptions.restore)restoreSessionIntentDraft(intentOptions.restore);
      else if(intentOptions.source)setPrescriptionFromExercises(exercises,intentOptions.source,intentOptions);
    }

    function repeatLastWorkout(options={}) {
      // Optional exact ID is for first-week handoff. Default continues to
      // repeat the newest saved workout, retaining the established Train flow.
      const id=options?.sourceId;
      const last=id==null?data.workouts[0]:
       (data.workouts||[]).find(w=>String(w.id)===String(id));
      if(!last){if(!options?.quiet)alert('No previous workouts found.');return false;}
      if(fillWorkoutForm(last.exercises,last.notes?'Repeat of '+formatDate(last.date):'',false,{
       source:{type:'repeated-workout',referenceId:last.id,label:formatDate(last.date)},
       role:last.sessionIntent?.role,goal:last.sessionIntent?.goal
      })===false)return false;
      // Copied sets are editable, NOT completed. Only the real Save workout
      // workflow may create a historical training record.
      saveLoggerDraft();
      if(options?.quiet)showToast('Previous sets loaded as a starting point. Check today’s work and mark only sets completed.','info');
      else alert('Loaded last workout. Adjust weights/reps or hold times as needed, then Save.');
      return true;
    }

    function saveCurrentAsTemplate() {
      const exercises = LoadnoteSession.fromDraft(captureLoggerDraft(), null, {template:true}).exercises;
      if (!exercises.length) return alert('Add at least one exercise first.');
      const name = prompt('Template name:', exercises.map(e => e.name).slice(0, 3).join(' / '));
      if (!name) return;
      data.templates = data.templates || [];
      data.templates.push({ id: Date.now(), name: name.trim(), exercises, created: today() });
      saveData(data);
      renderTemplates();
      alert('Template saved!');
    }

    function loadTemplate(id) {
      if (!id) return;
      const t = (data.templates || []).find(x => String(x.id) === String(id));
      if (!t) return;
      if (fillWorkoutForm(t.exercises, '', false, {source:{type:'template',referenceId:t.id,label:t.name}}) === false) return;
      document.getElementById('template-select').value = '';
      alert('Template loaded. Adjust and Save when ready.');
    }

    function deleteTemplate(id) {
      if (!confirm('Delete this template?')) return;
      data.templates = (data.templates || []).filter(t => String(t.id) !== String(id));
      saveData(data);
      renderTemplates();
    }

    function saveWorkoutAsTemplate(workoutId) {
      const w = data.workouts.find(x => String(x.id) === String(workoutId));
      if (!w) return;
      const name = prompt('Template name:', w.exercises.map(e => e.name).slice(0, 3).join(' / '));
      if (!name) return;
      data.templates = data.templates || [];
      data.templates.push({ id: Date.now(), name: name.trim(), exercises: w.exercises, created: today() });
      saveData(data);
      renderTemplates();
      alert('Template saved from history!');
    }

    function renderTemplates() {
      const listEl = document.getElementById('templates-list');
      const sel = document.getElementById('template-select');
      const templates = data.templates || [];
      if (sel) {
        sel.innerHTML = '<option value="">Load template…</option>' +
          templates.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('');
      }
      if (!listEl) return;
      if (!templates.length) {
        listEl.innerHTML = '<p class="text-slate-500">No templates yet. Save one from the form or from history.</p>';
        return;
      }
      listEl.innerHTML = templates.slice().reverse().map(t => `
        <div class="border border-slate-200 rounded-lg p-2 flex justify-between items-center">
          <div>
            <span class="font-medium">${escapeHtml(t.name)}</span>
            <span class="text-slate-500 text-xs ml-2">${t.exercises.length} exercises · ${formatDate(t.created)}</span>
          </div>
          <div class="flex gap-2">
            <button data-template-id="${escapeHtml(t.id)}" data-workout-action="load-template" class="text-xs text-indigo-600 hover:underline">Load</button>
            <button data-template-id="${escapeHtml(t.id)}" data-workout-action="delete-template" class="btn-danger text-xs">Delete</button>
          </div>
        </div>
      `).join('');
    }
