/* Reviewed, device-local Custom Program Studio: no server upload or silent schedule. */
(function(){
 'use strict';
 const M=()=>window.LoadnoteCustomProgram,I=()=>window.LoadnoteCustomProgramImport;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const W=()=>window.LoadnoteWeekStart;
 const blank=(start)=>({week:'1',day:W().days[Number.isInteger(W().dayIndex(start))?W().dayIndex(start):W().get()],exercise:'',type:'strength',sets:'3',reps:'5',weight:'',unit:'',rpe:'',rest:'',minutes:'',percent:'',percentBasis:'',reference:'',referenceUnit:'',roundTo:'',notes:''});
 const nextTrainingWeek=()=>W().onOrAfter(today());
 let rows=[blank()],source={kind:'manual',name:''},preview=null,diffChanges=null,busy=false,weeklyBusy=false,page=0,copiedFrom=null,reasonState={},undoStack=[],lastSnapshot=null,lastEditAt=0,draftTimer=null,saveSucceeded=false,selectedRows=new Set(),bulkPreview=null;
 const PAGE=15;
 const DRAFT_KEY='loadnote:custom-program-studio-draft:v1',DRAFT_AGE=30*24*60*60*1000;
 const clone=x=>JSON.parse(JSON.stringify(x));
 function storedDraft(){try{const raw=localStorage.getItem(DRAFT_KEY);if(!raw)return null;const obj=JSON.parse(raw),s=obj?.snapshot,age=Date.now()-obj?.savedAt;return obj?.version===1&&Number.isFinite(age)&&age>=0&&age<DRAFT_AGE&&Array.isArray(s?.rows)&&s.rows.length<=1500&&s.config&&typeof s.config.name==='string'&&typeof s.config.start==='string'&&s.source&&typeof s.source.kind==='string'&&typeof s.source.name==='string'?s:null;}catch{return null;}}
 function clearDraft(){clearTimeout(draftTimer);try{localStorage.removeItem(DRAFT_KEY);}catch{}}
 function readReason(d){const kind=d.querySelector('#custom-change-kind');if(kind)reasonState={kind:kind.value,detail:d.querySelector('#custom-change-detail').value,coachVisible:d.querySelector('#custom-coach-share').checked,notes:d.querySelector('#custom-notes').value,confirmed:d.querySelector('#custom-confirm').checked,exerciseReasons:[...d.querySelectorAll('[data-change-kind]')].map(el=>({changeIndex:Number(el.dataset.changeKind),change:diffChanges?.[Number(el.dataset.changeKind)]||null,kind:el.value,detail:d.querySelector('[data-change-detail="'+el.dataset.changeKind+'"]').value})).filter(e=>e.kind)};else if(d.querySelector('#custom-notes'))reasonState={...reasonState,notes:d.querySelector('#custom-notes').value,confirmed:d.querySelector('#custom-confirm').checked};}
 function syncRows(d){d.querySelectorAll('[data-custom-row]').forEach(card=>{const i=Number(card.dataset.customRow);if(!rows[i])return;card.querySelectorAll('[data-field]').forEach(el=>rows[i][el.dataset.field]=el.value);});}
 function snapshot(d){syncRows(d);readReason(d);return {rows:clone(rows),source:clone(source),copiedId:copiedFrom?.id||null,page,config:{name:d.querySelector('#custom-name').value,weeks:d.querySelector('#custom-weeks').value,start:d.querySelector('#custom-start').value,unit:d.querySelector('#custom-unit').value},reason:clone(reasonState)};}
 function autosave(d){clearTimeout(draftTimer);draftTimer=setTimeout(()=>{if(!d.open||saveSucceeded)return;try{const state={version:1,savedAt:Date.now(),snapshot:snapshot(d)},json=JSON.stringify(state);if(json.length>1024*1024)throw Error('Draft exceeds the 1 MB local limit');localStorage.setItem(DRAFT_KEY,json);d.querySelector('#custom-draft-status').textContent='Draft saved.';}catch(e){d.querySelector('#custom-draft-status').textContent='Draft not stored: '+e.message;}},350);}
 function changed(d,structural=false){if(d.dataset.quickImport)d.dataset.quickTouched='true';const before=lastSnapshot;if(before&&(structural||Date.now()-lastEditAt>800)){undoStack.push(clone(before));if(undoStack.length>20)undoStack.shift();}lastEditAt=Date.now();lastSnapshot=snapshot(d);d.querySelector('#custom-undo').disabled=!undoStack.length;autosave(d);}
 function restore(d,state){selectedRows.clear();bulkPreview=null;rows=clone(state.rows);source=clone(state.source);page=state.page||0;reasonState=clone(state.reason||{});copiedFrom=(data.customPrograms||[]).find(p=>p.id===state.copiedId)||null;d.querySelector('#custom-name').value=state.config.name;d.querySelector('#custom-weeks').value=state.config.weeks;d.querySelector('#custom-range-end').value=state.config.weeks;d.querySelector('#custom-start').value=state.config.start;d.querySelector('#custom-unit').value=state.config.unit;renderRows(d);invalidate(d);lastSnapshot=snapshot(d);}
 function undo(d){if(!undoStack.length)return;const previous=undoStack.pop();restore(d,previous);lastEditAt=0;d.querySelector('#custom-undo').disabled=!undoStack.length;autosave(d);}
 function render(){
   const host=document.getElementById('custom-program-studio');if(!host||!M())return;
   const records=M().validate(data.customPrograms||[]);
   host.innerHTML='<div class="decision-section-heading"><span class="eyebrow">YOUR PROGRAM</span><h3>Custom Program Studio</h3><p>Write your own week-by-week plan, or import CSV, Excel, PDF, text or standalone program JSON. Copy a saved plan to edit it, review exactly what changed, and optionally share your reasoning with Coach. The original remains intact.</p></div>'+
     '<button type="button" class="btn-primary" id="custom-studio-open">Write or upload a program</button>'+(storedDraft()?'<div class="custom-program-preview"><p>There is an unfinished draft saved on this browser.</p><button type="button" class="btn-primary" id="custom-resume">Resume unfinished draft</button> <button type="button" class="btn-secondary" id="custom-discard">Discard draft</button></div>':'')+
     '<div class="mt-3">'+(records.length?records.slice().reverse().map(p=>'<details class="more-details"><summary><b>'+esc(p.config.name)+'</b> · '+p.config.weeks+' weeks · '+p.sessions.length+' sessions · '+(p.replacedBy?'Superseded':p.scheduledAt?'Scheduled':'Reviewed')+'</summary><p class="more-hint">'+esc(p.source.kind==='manual'?'Written in Loadnote':'Imported from '+p.source.kind.toUpperCase())+' · '+esc(p.source.name)+' · Saved '+esc(p.createdAt.slice(0,10))+'</p><p>'+p.entries.length+' prescriptions. '+p.warnings.map(esc).join(' ')+'</p>'+revisionHtml(p,records)+'<div class="programming-workspace-actions">'+(p.scheduledAt?'<button type="button" class="btn-secondary" data-custom-insights="'+esc(p.id)+'">Plan and training check</button>':p.revision&&records.some(x=>x.id===p.revision.parentId&&x.scheduledAt&&!x.replacedBy)?'<button type="button" class="btn-primary" data-custom-replace="'+esc(p.id)+'">Apply edits to future Calendar</button><button type="button" class="btn-secondary" data-custom-schedule="'+esc(p.id)+'">Schedule separately</button>':'<button type="button" class="btn-primary" data-custom-schedule="'+esc(p.id)+'">Schedule this program</button>')+(p.scheduledAt?'':'<button type="button" class="btn-secondary" data-custom-insights="'+esc(p.id)+'">Check program</button>')+'<button type="button" class="btn-secondary" data-custom-copy="'+esc(p.id)+'">Copy to edit</button><button type="button" class="btn-secondary" data-custom-export="'+esc(p.id)+'">Export program JSON</button></div><div data-custom-report="'+esc(p.id)+'"></div></details>').join(''):'<p class="more-hint">No personal programs saved yet. Your imported plan is stored on this device and included in Loadnote backup and sync data after you approve it.</p>')+'</div><p id="custom-studio-status" role="status"></p>';
   host.querySelector('#custom-studio-open').onclick=()=>open();
   host.querySelectorAll('[data-custom-schedule]').forEach(b=>b.onclick=()=>schedule(b.dataset.customSchedule));
   host.querySelectorAll('[data-custom-replace]').forEach(b=>b.onclick=()=>replace(b.dataset.customReplace));
   if(host.querySelector('#custom-resume'))host.querySelector('#custom-resume').onclick=()=>{const saved=storedDraft();if(saved)open(null,saved);};
   if(host.querySelector('#custom-discard'))host.querySelector('#custom-discard').onclick=()=>{if(confirm('Discard your unfinished local program draft?')){clearDraft();render();}};
   host.querySelectorAll('[data-custom-copy]').forEach(b=>b.onclick=()=>open(records.find(p=>p.id===b.dataset.customCopy)));
   host.querySelectorAll('[data-custom-insights]').forEach(b=>b.onclick=()=>report(b.dataset.customInsights));
   host.querySelectorAll('[data-custom-export]').forEach(b=>b.onclick=()=>exportProgram(records.find(p=>p.id===b.dataset.customExport)));
 }
 function revisionHtml(p,records){
   const v=p.revision;if(!v)return '';
   const parent=records.find(x=>x.id===v.parentId),reason=M().REASONS[v.reason.kind];
   return '<div class="custom-program-preview"><p><b>Edited copy of '+esc(parent?.config.name||'an earlier program')+'</b> · '+v.changeCount+' recorded change(s)</p><details class="more-details"><summary>Review changes and your reason</summary>'+v.changes.map((x,i)=>'<p>'+esc(x)+(v.exerciseReasons||[]).filter(r=>r.changeIndex===i).map(r=>' <span class="more-hint">Reason: '+esc(M().REASONS[r.kind])+(r.detail?' · '+esc(r.detail):'')+'</span>').join('')+'</p>').join('')+(v.changeCount>v.changes.length?'<p class="more-hint">'+(v.changeCount-v.changes.length)+' additional changes not listed here.</p>':'')+'<p><b>Your overall reason:</b> '+esc(reason)+(v.reason.detail?' · '+esc(v.reason.detail):'')+'</p><p class="more-hint">'+(v.reason.coachVisible?'You allowed Coach to discuss these reasons.':'Reasons saved privately in the program; Coach can see what changed, but not why.')+'</p></details></div>';
 }
 function dialog(){let d=document.getElementById('custom-program-dialog');if(!d){d=document.createElement('dialog');d.id='custom-program-dialog';d.className='card schedule-dialog custom-program-dialog';document.body.append(d);}return d;}
 function openQuick(){
   const recovered=storedDraft();
   open(recovered?(data.customPrograms||[]).find(p=>p.id===recovered.copiedId):null,recovered,{quick:!recovered?.copiedId});
 }
 function open(record,recovered=null,{quick=false}={}){
   if(busy||dialog().open)return;if(!recovered&&storedDraft()&&!confirm('An unfinished draft is saved here. Start something new and replace that draft?'))return;
   preview=null;diffChanges=null;page=0;copiedFrom=record||null;source={kind:'manual',name:''};reasonState={};undoStack=[];saveSucceeded=false;lastEditAt=0;selectedRows.clear();bulkPreview=null;
   rows=record?record.entries.map(r=>({week:r.week,day:M().dayNames[r.weekday],exercise:r.name,type:r.type,sets:r.sets??'',reps:r.minReps!=null?r.minReps+'-'+r.maxReps:r.reps??'',weight:r.percent!=null?'':r.weightKg??'',unit:r.percent!=null?r.referenceUnit:'kg',rpe:r.rpe??'',rest:r.rest??'',minutes:r.minutes??'',percent:r.percent??'',percentBasis:r.percentBasis||'',reference:r.reference??'',referenceUnit:r.referenceUnit||'',roundTo:r.roundTo??'',notes:r.notes||''})):[blank()];
   const d=dialog();d.innerHTML='<div class="custom-program-heading"><p class="eyebrow">PERSONAL PROGRAM STUDIO</p><h2>'+(record?'Edit a copy of '+esc(record.config.name):'Write or import your training program')+'</h2><p>Your file is read locally. The original file is not uploaded, retained or sent to Coach. Only prescriptions you explicitly approve are saved.'+(record?' Editing this copy never changes its original or already scheduled workouts.':'')+'</p></div><form id="custom-program-form"><div class="custom-program-config"><label>Program name<input class="input" id="custom-name" maxlength="120" required value="'+esc(record?.config.name||'')+'" placeholder="My 12-week powerlifting program"></label><label>Program weeks<input class="input" id="custom-weeks" type="number" min="1" max="52" value="'+(record?.config.weeks||12)+'" required></label><label>Week 1 start date<input class="input" id="custom-start" type="date" required value="'+esc(record?.config.startDate||nextTrainingWeek())+'"></label><label>Default weight unit for blank file rows<select id="custom-unit" class="input"><option value="">Choose if the file omits units</option><option value="lb">Pounds (lb)</option><option value="kg">Kilograms (kg)</option></select></label></div><details class="more-details" open><summary>Upload a file or paste a program</summary><p class="more-hint">CSV/TSV and Excel need Week, Day, Exercise, and Sets plus Reps (or a Sets × Reps column such as 3×5–8). For cardio use Type and Minutes. Distinguish % of training max and % of tested 1RM; split top and backoff sets into separate rows. Text/PDF works best with Week 1, Monday and lines such as Squat 4x5 @ 225 lb RPE 7. Text-based PDFs only; scanned pages need OCR elsewhere.</p><input type="file" class="input" id="custom-upload" accept=".csv,.tsv,.txt,.xlsx,.pdf,.json,text/csv,application/pdf"><div class="programming-workspace-actions"><button type="button" class="btn-secondary" id="custom-template">Download CSV example</button></div><label>Or paste week/day/exercise lines<textarea id="custom-paste" class="input" rows="4" placeholder="Week 1&#10;Monday&#10;Squat 4x5 @ 225 lb RPE 7"></textarea></label><button type="button" class="btn-secondary" id="custom-parse-text">Parse pasted text</button><p id="custom-import-info" role="status"></p></details><div class="programming-workspace-actions"><button type="button" class="btn-secondary" id="custom-add-row">Add exercise</button><button type="button" class="btn-secondary" id="custom-copy-week">Copy latest week into next week</button><span id="custom-count" class="more-hint"></span></div><details class="more-details" id="custom-bulk-tools"><summary>Edit selected exercises</summary><p class="more-hint">Select exercise rows below. Preview all affected targets before applying changes to the draft.</p><div class="custom-program-quick-grid"><label>Target<select class="input" id="custom-bulk-field"><option value="sets">Sets</option><option value="reps">Reps</option><option value="rpe">RPE cap</option><option value="rest">Rest (seconds)</option><option value="minutes">Cardio minutes</option></select></label><label>New value<input class="input" id="custom-bulk-value" type="number" min="1" step="1"></label><button type="button" class="btn-secondary" id="custom-bulk-preview-button">Preview selected edits</button><button type="button" class="btn-primary" id="custom-bulk-apply" disabled>Apply reviewed edits</button></div><p id="custom-bulk-preview" class="more-hint" role="status"></p></details><p id="custom-editor-state" class="more-hint" role="status">Unsaved draft · review before saving</p><div id="custom-editor-rows"></div><div class="programming-workspace-actions" id="custom-pages"></div><button type="button" class="btn-primary" id="custom-preview">Preview program and conflicts</button><div id="custom-preview-result" aria-live="polite"></div><p id="custom-error" role="alert"></p><button type="button" class="btn-secondary" id="custom-close">Close</button></form>';
   delete d.dataset.quickTouched;
   if(quick)setupQuick(d);
   else delete d.dataset.quickImport;
   if(!record){
     const date=d.querySelector('#custom-start');
     const weekPicker=W().renderPicker({id:'custom-week-start',onChange:weekday=>{
       readRows(d);
       date.value=W().onOrAfter(date.value||today(),weekday);
       if(rows.length===1&&!rows[0].exercise.trim()){rows[0].day=W().days[weekday];renderRows(d);}
       date.dispatchEvent(new Event('input',{bubbles:true}));
     }});
     date.closest('label').before(weekPicker);
   }
   const screenshotAnchor=d.querySelector('#custom-upload').closest('label')||d.querySelector('#custom-upload');
   const getStart=()=>d.querySelector('#custom-start').value||nextTrainingWeek();
   const weekdayOf=date=>W().dayIndex(date);
   window.LoadnoteScreenshotImportUI?.add(screenshotAnchor,'program',(value,grid)=>{
     const parsed=I().pasted(value);
     if(grid){
       parsed.startDate=W().onOrAfter(getStart(),grid.weekStartsOn);
     }
     setImported(d,parsed,{kind:parsed.source,name:grid?.source==='paste-grid'?'Pasted spreadsheet grid':'Screenshot'});
   },{initialWeekday:()=>weekdayOf(getStart()),receiveCompleted:(value,transfer)=>{
     d.close();showTab('workouts');showSubTab('workouts','wo-history');
     window.LoadnoteWorkoutHistoryImportUI.open(transfer?.source==='paste-grid'?{gridText:value}:{screenshotText:value});
   }});
   d.querySelector('#custom-copy-week').insertAdjacentHTML('afterend','<label class="custom-program-jump">Jump to week<select id="custom-jump-week" class="input" aria-label="Jump to first exercise in week"></select></label><button type="button" class="btn-secondary" id="custom-undo" disabled>Undo last edit</button>');
   d.querySelector('#custom-pages').insertAdjacentHTML('afterend','<details id="custom-quick-tools" class="more-details"><summary>Quick edit across weeks</summary><p class="more-hint">These controls change only this editable draft. Undo reverses the last bulk edit. Review the full plan before saving or scheduling.</p><div class="custom-program-quick-grid"><label>Copy from week<input id="custom-copy-from" class="input" type="number" min="1" max="52" value="1"></label><label>Into empty week<input id="custom-copy-to" class="input" type="number" min="1" max="52" value="2"></label><button type="button" class="btn-secondary" id="custom-copy-chosen">Copy selected week</button></div><div class="custom-program-quick-grid"><label>Replace exact exercise name<input id="custom-swap-from" class="input" placeholder="e.g. Competition Bench"></label><label>With exercise<input id="custom-swap-to" class="input" placeholder="e.g. Paused Bench"></label><label>From week<input id="custom-range-start" class="input" type="number" min="1" max="52" value="1"></label><label>Through week<input id="custom-range-end" class="input" type="number" min="1" max="52" value="12"></label><button type="button" class="btn-secondary" id="custom-swap-apply">Preview and apply replacement</button></div><p class="more-hint">Exercise replacements keep your entered sets/reps but clear prior loads and RPE caps, which must be reviewed for the new movement.</p><p id="custom-quick-status" role="status"></p></details>');
   d.querySelector('#custom-error').insertAdjacentHTML('afterend','<p class="more-hint">Unfinished edits are stored on this browser only. They are not synced until you save the program; anyone using this browser may access them.</p><p id="custom-draft-status" class="more-hint" role="status">Not saved yet.</p>');
   d.querySelector('#custom-unit').value=record?'kg':currentUnit();
   d.querySelector('#custom-close').onclick=()=>{if(!quick||d.dataset.quickTouched)autosave(d);d.close();};
   d.querySelector('#custom-add-row').onclick=()=>{readRows(d);if(rows.length>=1500){error(d,'The program editor supports at most 1500 exercise rows.');return;}rows.push(blank(d.querySelector('#custom-start').value));page=Math.floor((rows.length-1)/PAGE);renderRows(d);changed(d,true);};
   d.querySelector('#custom-copy-week').onclick=()=>{readRows(d);try{const last=Math.max(0,...rows.map(r=>Number(r.week)||0)),next=last+1;if(next>Number(d.querySelector('#custom-weeks').value))throw Error('Increase the program length before copying another week.');rows=M().copyDraftWeek(rows,last,next);page=Math.floor((rows.length-1)/PAGE);renderRows(d);changed(d,true);}catch(e){error(d,e.message);}};
   d.querySelector('#custom-range-end').value=d.querySelector('#custom-weeks').value;
   d.querySelector('#custom-copy-chosen').onclick=()=>{readRows(d);try{const from=Number(d.querySelector('#custom-copy-from').value),to=Number(d.querySelector('#custom-copy-to').value);if(to>Number(d.querySelector('#custom-weeks').value))throw Error('The target week exceeds the program length');rows=M().copyDraftWeek(rows,from,to);page=Math.floor(rows.findIndex(r=>Number(r.week)===to)/PAGE);renderRows(d);changed(d,true);d.querySelector('#custom-quick-status').textContent='Copied week '+from+' into previously empty week '+to+'. Review the new dates and targets; Undo is available.';}catch(e){error(d,e.message);}};
   d.querySelector('#custom-swap-apply').onclick=()=>{readRows(d);try{const from=d.querySelector('#custom-swap-from').value,to=d.querySelector('#custom-swap-to').value,firstWeek=Number(d.querySelector('#custom-range-start').value),lastWeek=Number(d.querySelector('#custom-range-end').value);if(lastWeek>Number(d.querySelector('#custom-weeks').value))throw Error('The end week exceeds the program length');const next=M().swapDraftMovement(rows,{from,to,firstWeek,lastWeek});if(!confirm('Replace '+next.changed+' exact exercise row(s) in weeks '+firstWeek+'–'+lastWeek+'? Any old loads, percentage references and RPE caps will be cleared for your review; this will not change Calendar workouts.'))return;rows=next.rows;page=Math.floor(rows.findIndex(r=>String(r.exercise).trim().toLowerCase()===String(to).trim().toLowerCase()&&Number(r.week)>=firstWeek)/PAGE);renderRows(d);changed(d,true);d.querySelector('#custom-quick-status').textContent='Replaced '+next.changed+' exercise row(s); cleared old load/percentage/RPE fields in '+next.clearedTargets+'. Verify new movement targets, then preview the whole program. Undo is available.';}catch(e){error(d,e.message);}};
   d.querySelector('#custom-jump-week').onchange=()=>{const week=Number(d.querySelector('#custom-jump-week').value);readRows(d);const i=rows.findIndex(r=>Number(r.week)===week);if(i<0){error(d,'No exercises are assigned to week '+week+'.');return;}page=Math.floor(i/PAGE);renderRows(d);};
   d.querySelector('#custom-upload').onchange=async event=>{const input=event.currentTarget,file=input.files?.[0];if(!file)return;try{if(file.size>10*1024*1024)throw Error('Maximum file size is 10 MB');const parsed=await parseFile(file);if(d.open&&d.contains(input))setImported(d,parsed,{kind:parsed.source,name:file.name});}catch(e){if(d.open&&d.contains(input))error(d,e.message);}finally{input.value='';}};
   d.querySelector('#custom-template').onclick=()=>download('loadnote-program-example.csv',I().sample,'text/csv');
   d.querySelector('#custom-parse-text').onclick=()=>{try{const content=d.querySelector('#custom-paste').value,parsed=I().pasted(content);setImported(d,parsed,{kind:parsed.source,name:'Pasted program'});}catch(e){error(d,e.message);}};
   d.querySelector('#custom-bulk-preview-button').onclick=()=>{readRows(d);const output=d.querySelector('#custom-bulk-preview');try{
 const field=d.querySelector('#custom-bulk-field').value,value=d.querySelector('#custom-bulk-value').value;
 bulkPreview=M().bulkEditDraftRows(rows,[...selectedRows].sort((a,b)=>a-b),{[field]:value});
 output.textContent=bulkPreview.changed+' row(s) will change '+field+' to '+value+': '+bulkPreview.affected.map(x=>'Week '+x.week+' '+x.day+' · '+x.exercise+' (row '+x.row+')').join('; ')+'. Nothing changed yet.';
 d.querySelector('#custom-bulk-apply').disabled=false;
 }catch(e){bulkPreview=null;d.querySelector('#custom-bulk-apply').disabled=true;output.textContent=e.message;}};
 d.querySelector('#custom-bulk-apply').onclick=()=>{if(!bulkPreview)return;rows=bulkPreview.rows;selectedRows.clear();bulkPreview=null;renderRows(d);changed(d,true);d.querySelector('#custom-bulk-preview').textContent='Applied to unsaved draft. Undo is available; preview the program before saving.';d.querySelector('#custom-bulk-apply').disabled=true;};
 for(const id of ['custom-bulk-field','custom-bulk-value'])d.querySelector('#'+id).addEventListener('input',()=>{bulkPreview=null;d.querySelector('#custom-bulk-apply').disabled=true;d.querySelector('#custom-bulk-preview').textContent='Review the selection again before applying.';});
 d.querySelector('#custom-preview').onclick=()=>showPreview(d);
   d.querySelector('#custom-program-form').addEventListener('submit',e=>e.preventDefault());
   ['custom-name','custom-weeks','custom-start','custom-unit'].forEach(id=>d.querySelector('#'+id).addEventListener('input',()=>{if(id==='custom-weeks')d.querySelector('#custom-range-end').value=d.querySelector('#custom-weeks').value;invalidate(d);changed(d);}));
   d.querySelector('#custom-undo').onclick=()=>undo(d);
   d.querySelector('#custom-preview-result').addEventListener('input',()=>{readReason(d);changed(d);});
   d.querySelector('#custom-preview-result').addEventListener('change',()=>{readReason(d);changed(d);});
   d.onclose=()=>{if(!saveSucceeded&&(!quick||d.dataset.quickTouched)){clearTimeout(draftTimer);try{const state={version:1,savedAt:Date.now(),snapshot:snapshot(d)},json=JSON.stringify(state);if(json.length<=1024*1024)localStorage.setItem(DRAFT_KEY,json);}catch{}render();}};
   renderRows(d);if(recovered){restore(d,recovered);d.querySelector('#custom-draft-status').textContent='Draft recovered.';}else lastSnapshot=snapshot(d);
   d.showModal();if(quick){const first=recovered?d.querySelector('#custom-preview'):d.querySelector('[data-grid-import]')||d.querySelector('#custom-paste');first?.focus();}else autosave(d);
 }
 function setupQuick(d){
   d.dataset.quickImport='true';
   const form=d.querySelector('#custom-program-form');
   const config=form.querySelector('.custom-program-config'),upload=form.querySelector('details.more-details');
   d.querySelector('h2').textContent='Bring my program';
   d.querySelector('.custom-program-heading p:last-child').textContent='Import a future plan. Paste rows, choose a spreadsheet grid, or scan a screenshot. For completed training, choose the completed-workouts route on Home. Nothing is saved until you review it.';
   config.before(upload);
   upload.querySelector('summary').textContent='1. Choose how to import your training';
   upload.querySelector('.more-hint').textContent='Paste spreadsheet cells or upload a file. Include Week, Day, Exercise, and Sets plus Reps (or Sets × Reps). Label fixed loads lb or kg and distinguish % of training max from % of tested 1RM. Keep top and backoff sets on separate rows.';
   const paste=upload.querySelector('#custom-paste'),button=upload.querySelector('#custom-parse-text'),file=upload.querySelector('#custom-upload');
   paste.closest('label').firstChild.textContent='Paste CSV, spreadsheet cells, or training lines';
   paste.placeholder='Week,Day,Exercise,Sets,Reps,Weight,Unit\n1,Monday,Competition Squat,3,5,225,lb';
   button.textContent='Read pasted plan';
   const fileLabel=document.createElement('label');fileLabel.textContent='Choose CSV or another supported file';
   upload.insertBefore(fileLabel,file);fileLabel.append(file);
   const formats=document.createElement('p');formats.className='more-hint';
   formats.textContent='TSV, Excel, text, and Loadnote program JSON also work. Text-based PDF is best-effort; scanned files need text extraction first.';
   fileLabel.after(formats);
   upload.querySelector('.more-hint').after(paste.closest('label'),button);
   config.insertAdjacentHTML('beforebegin','<h3>2. Check dates and load units</h3>');
   config.querySelector('#custom-unit').closest('label').firstChild.textContent='Default unit only when a row has no unit';
   const editor=document.createElement('details');editor.id='custom-quick-editor';editor.className='more-details';
   editor.innerHTML='<summary>Correct exercise names, units, or targets</summary>';
   const previewButton=form.querySelector('#custom-preview');
   previewButton.before(editor);
   for(let child=config.nextElementSibling;child&&child!==editor;){
     const next=child.nextElementSibling;editor.append(child);child=next;
   }
   previewButton.textContent='3. Preview week one and check the full plan';
 }
 function inspectQuickImport(proposal,unit){
   const lookup=window.LoadnoteIntegrity?.resolveExercise;
   const names=new Map(),units={lb:0,kg:0,defaulted:0,unspecified:0};
   for(const [i,r] of rows.entries()){
     const e=proposal.entries[i],name=e.name,found=lookup?.(data.exerciseCatalog||[],name);
     if(!names.has(name))names.set(name,{name,match:found?.name||'',i});
     if(e.type!=='strength')continue;
     const declared=String(e.percent!=null?r.referenceUnit||r.unit||'':r.unit||'').trim().toLowerCase().replace(/^lbs$/,'lb');
     if(e.weightKg===null)units.unspecified++;
     else if(declared==='lb'||declared==='kg')units[declared]++;
     else units.defaulted++;
   }
   const count=names.size,first=proposal.sessions.filter(session=>session.week===1);
   return '<section class="custom-program-preview" aria-label="Import names and units"><h4>Check names and units</h4>'+
    '<p>'+units.lb+' explicit lb · '+units.kg+' explicit kg · '+units.defaulted+' using a chosen default'+(unit?' ('+esc(unit)+')':'')+' · '+units.unspecified+' with no load. Check these against your sheet. Fixed loads below retain their entered units.</p>'+
    '<details class="more-details"><summary>Review movement matches ('+count+')</summary><p>Known names or aliases match your exercise library. Unmatched names stay as written; we never guess a different exercise.</p><ul>'+
    [...names.values()].map(({name,match,i})=>'<li>'+esc(name)+' — '+esc(match?'Matches '+match:'Keep as a custom exercise')+' <button type="button" class="btn-secondary" data-import-edit-row="'+i+'">Edit row '+(i+1)+'</button></li>').join('')+'</ul></details></section>'+
    (!first.length?'<p class="more-hint"><b>Week 1 preview:</b> No sessions entered.</p>':'');
 }
  function error(d,message){
  const host=d.querySelector('#custom-error');host.textContent=message;
  d.querySelectorAll('.custom-program-inline-error').forEach(el=>el.remove());
  d.querySelectorAll('[data-custom-row] [aria-invalid="true"]').forEach(el=>el.removeAttribute('aria-invalid'));
  const match=/\bRow (\d+):/.exec(message),index=match?Number(match[1])-1:-1;
  if(index<0||index>=rows.length)return;
  const detail=message.split(':').slice(1).join(':').toLowerCase();
  const mapping=[[/percentage basis/,'percentBasis'],[/percentage reference unit/,'referenceUnit'],[/percentage reference|reference load/,'reference'],[/rounding/,'roundTo'],[/rep range|minimum reps|maximum reps|\\breps\\b/,'reps'],[/\bsets\b/,'sets'],[/\brpe\b/,'rpe'],[/rest/,'rest'],[/cardio minutes|\\bminutes\\b/,'minutes'],[/load unit/,'unit'],[/\bload\b/,'weight'],[/\bweek\b/,'week'],[/\bday\b/,'day'],[/exercise name/,'exercise']];
  const target=mapping.find(([pattern])=>pattern.test(detail))?.[1]||'exercise';
  const locate=()=>{
    const card=d.querySelector('[data-custom-row="'+index+'"]');
    if(!card)return;
    const quick=d.querySelector('#custom-quick-editor');if(quick)quick.open=true;
    card.querySelector('.custom-program-row-detail').open=true;
    if(['percentBasis','reference','referenceUnit','roundTo','percent'].includes(target))card.querySelector('.custom-program-percent').open=true;
    const field=card.querySelector('[data-field="'+target+'"]')||card.querySelector('[data-field="exercise"]');
    if(field){field.setAttribute('aria-invalid','true');const line=document.createElement('span');line.className='custom-program-inline-error';line.setAttribute('role','alert');line.textContent=detail.trim();field.closest('label')?.append(line);}
    field?.focus();
  };
  if(d.querySelector('[data-custom-row="'+index+'"]'))locate();
  const button=document.createElement('button');button.type='button';button.className='btn-secondary';button.textContent='Go to exercise row '+(index+1);
  button.onclick=()=>{syncRows(d);page=Math.floor(index/PAGE);renderRows(d);locate();};host.append(' ',button);
 }
 function invalidate(d){if(d.dataset.quickImport)reasonState.confirmed=false;preview=null;diffChanges=null;d.querySelector('#custom-preview-result').replaceChildren();error(d,'');}
 function readRows(d){syncRows(d);readReason(d);invalidate(d);}
 function renderRows(d){
   const max=Math.max(0,Math.ceil(rows.length/PAGE)-1);page=Math.max(0,Math.min(page,max));const from=page*PAGE,visible=rows.slice(from,from+PAGE);
   const field=(k,label,value,type='text')=>'<label data-custom-field="'+k+'">'+label+'<input class="input" data-field="'+k+'" type="'+(type==='number'&&String(value??'').trim()&&!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(String(value).trim())?'text':type)+'" value="'+esc(value??'')+'"></label>';
   d.querySelector('#custom-editor-rows').innerHTML=visible.map((r,k)=>{const i=from+k;return '<article class="custom-program-row" data-kind="'+(r.type==='cardio'?'cardio':'strength')+'" data-custom-row="'+i+'"><div class="custom-program-row-head"><b>Exercise '+(i+1)+' · '+esc(r.exercise||'Unnamed')+' · W'+esc(r.week)+' '+esc(r.day)+'</b><label class="custom-row-select"><input type="checkbox" data-select-row="'+i+'" '+(selectedRows.has(i)?'checked':'')+'> Select</label><div class="custom-program-row-actions"><button type="button" class="btn-secondary" data-duplicate="'+i+'">Duplicate</button><button type="button" class="btn-danger" data-remove="'+i+'">Remove</button></div></div><details class="custom-program-row-detail" '+(k===0?'open':'')+'><summary>Edit targets</summary><div class="custom-program-row-fields">'+field('week','Week',r.week,'number')+'<label>Day<select data-field="day" class="input">'+M().dayNames.map(x=>'<option '+(x===r.day?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+field('exercise','Exercise',r.exercise)+'<label data-custom-field="type">Type<select data-field="type" class="input"><option value="strength" '+(r.type!=='cardio'?'selected':'')+'>Strength</option><option value="cardio" '+(r.type==='cardio'?'selected':'')+'>Cardio</option></select></label>'+field('sets','Sets',r.sets,'number')+field('reps','Reps or range',r.reps)+field('weight','Load',r.weight,'number')+'<label data-custom-field="unit">Load unit<select data-field="unit" class="input"><option value="" '+(!r.unit?'selected':'')+'>Default above</option><option value="lb" '+(r.unit==='lb'?'selected':'')+'>lb</option><option value="kg" '+(r.unit==='kg'?'selected':'')+'>kg</option></select></label>'+'<details class="custom-program-percent" '+(r.percent?'open':'')+'><summary>Use percentage of a max (optional)</summary><p class="more-hint">Enter % and confirm the exact training max or tested 1RM, its unit, and plate rounding. Leave fixed load blank for percentage rows.</p>'+field('percent','Percent (%)',r.percent??'','number')+'<label data-custom-field="percentBasis">Based on<select class="input" data-field="percentBasis"><option value="" '+(!r.percentBasis?'selected':'')+'>Choose basis</option><option value="training-max" '+(r.percentBasis==='training-max'?'selected':'')+'>Training max</option><option value="tested-1rm" '+(r.percentBasis==='tested-1rm'?'selected':'')+'>Tested 1RM</option></select></label>'+field('reference','Reference max',r.reference??'','number')+'<label data-custom-field="referenceUnit">Reference unit<select class="input" data-field="referenceUnit"><option value="" '+(!r.referenceUnit?'selected':'')+'>Same as load unit</option><option value="lb" '+(r.referenceUnit==='lb'?'selected':'')+'>lb</option><option value="kg" '+(r.referenceUnit==='kg'?'selected':'')+'>kg</option></select></label>'+field('roundTo','Round to (unit above)',r.roundTo??'','number')+'</details>'+field('rpe','RPE cap',r.rpe,'number')+field('rest','Rest (sec)',r.rest,'number')+field('minutes','Cardio minutes',r.minutes,'number')+field('notes','Notes',r.notes)+'</div></details></article>';}).join('');
   // Native selects otherwise replace unmatched values with their first option.
   // Keep unsupported values visible until validation can ask for correction.
   d.querySelectorAll('[data-custom-row] select[data-field]').forEach(el=>{
     const source=rows[Number(el.closest('[data-custom-row]').dataset.customRow)]||{},key=el.dataset.field;
     let value=String(source[key]??(key==='day'?source.weekday??'':key==='type'?'strength':'')).trim().toLowerCase();
     if(key==='unit'||key==='referenceUnit')value=value.replace(/^lbs$/,'lb');
     if(key==='day'){
       const abbrev={mon:0,monday:0,tue:1,tues:1,tuesday:1,wed:2,wednesday:2,thu:3,thur:3,thurs:3,thursday:3,fri:4,friday:4,sat:5,saturday:5,sun:6,sunday:6};
       const n=/^[1-7]$/.test(value)?Number(value)-1:abbrev[value];value=M().dayNames[n]||value;
     }
     if(!Array.from(el.options).some(option=>option.value===value)){const unknown=new Option(value?'Check imported value: '+value:'Choose day',value);el.add(unknown);}
     el.value=value;
   });
   d.querySelector('#custom-count').textContent=rows.length+' exercise rows';
   d.querySelector('#custom-editor-state').textContent='Unsaved draft · '+rows.length+' exercises · '+selectedRows.size+' selected.';
   // Pagination and options are controls, not HTML assembled from editor state.
   function pageControl(id,label,disabled,step){
     const button=document.createElement('button');
     button.type='button';button.className='btn-secondary';button.id=id;
     button.textContent=label;button.disabled=disabled;
     button.onclick=()=>{readRows(d);page+=step;renderRows(d);changed(d);};
     return button;
   }
   const counter=document.createElement('span');
   counter.textContent='Page '+(page+1)+' of '+(max+1);
   d.querySelector('#custom-pages').replaceChildren(
     pageControl('custom-prev-page','Previous',page===0,-1),
     counter,pageControl('custom-next-page','Next',page===max,1)
   );
   const jump=d.querySelector('#custom-jump-week');
   const weeks=[...new Set(rows.map(r=>Number(r.week)).filter(n=>Number.isInteger(n)&&n>=1&&n<=52))].sort((a,b)=>a-b);
   const current=Number(rows[from]?.week)||weeks[0];
   jump.replaceChildren(new Option('Select a week',''),...weeks.map(w=>new Option('Week '+w,String(w),false,w===current)));
   jump.onchange=()=>{const week=Number(jump.value);readRows(d);const i=rows.findIndex(r=>Number(r.week)===week);if(i<0){error(d,'No exercises are assigned to week '+week+'.');return;}page=Math.floor(i/PAGE);renderRows(d);};
   d.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{readRows(d);rows.splice(Number(b.dataset.remove),1);selectedRows.clear();bulkPreview=null;renderRows(d);changed(d,true);});
   d.querySelectorAll('[data-duplicate]').forEach(b=>b.onclick=()=>{readRows(d);if(rows.length>=1500){error(d,'The program editor supports at most 1500 exercise rows.');return;}const i=Number(b.dataset.duplicate);rows.splice(i+1,0,clone(rows[i]));selectedRows.clear();bulkPreview=null;page=Math.floor((i+1)/PAGE);renderRows(d);changed(d,true);});
   d.querySelectorAll('[data-select-row]').forEach(el=>el.onchange=()=>{const i=Number(el.dataset.selectRow);if(el.checked)selectedRows.add(i);else selectedRows.delete(i);bulkPreview=null;d.querySelector('#custom-bulk-apply').disabled=true;d.querySelector('#custom-bulk-preview').textContent=selectedRows.size+' selected. Preview again before applying.';d.querySelector('#custom-editor-state').textContent='Unsaved draft · '+rows.length+' exercises · '+selectedRows.size+' selected.';});
   d.querySelectorAll('[data-custom-row] [data-field]').forEach(el=>el.addEventListener('input',()=>{if(el.dataset.field==='type')el.closest('[data-custom-row]').dataset.kind=el.value;bulkPreview=null;d.querySelector('#custom-bulk-apply').disabled=true;readReason(d);invalidate(d);changed(d);}));
 }
 function setImported(d,result,from){
   if(!result.rows.length)throw Error('The file contained no exercise prescriptions');rows=result.rows.map(r=>{const value=String(r.weight??'');return /^\d+(?:\.\d+)?\s*%$/.test(value)?{...r,weight:'',percent:r.percent||value.replace(/\s*%/,'')}:r;});page=0;preview=null;selectedRows.clear();bulkPreview=null;source={...from,name:from.name.slice(0,180)};
   if(result.name)d.querySelector('#custom-name').value=result.name;
   else if(!d.querySelector('#custom-name').value)d.querySelector('#custom-name').value=from.name.replace(/\.[^.]+$/,'').slice(0,120);
   if(result.weeks)d.querySelector('#custom-weeks').value=result.weeks;else d.querySelector('#custom-weeks').value=Math.max(1,...rows.map(x=>Number(x.week)||0));
   d.querySelector('#custom-range-end').value=d.querySelector('#custom-weeks').value;
   if(result.startDate)d.querySelector('#custom-start').value=result.startDate;
   d.querySelector('#custom-unit').value='';
   d.querySelector('#custom-import-info').textContent=rows.length+' rows extracted locally from '+from.name+'. '+(result.warnings||[]).join(' ')+' Inspect each page. If any load has no unit, choose one above or correct the row.';
   renderRows(d);invalidate(d);changed(d,true);
 }
 async function parseFile(file){
   const extension=file.name.split('.').pop().toLowerCase();
   if(['csv','tsv','txt','json'].includes(extension)){
     const t=await file.text();return extension==='csv'?I().csv(t):extension==='tsv'?I().csv(t,'\t'):extension==='json'?I().json(t):I().plainText(t);
   }
   if(extension==='xlsx'){
     if(!window.JSZip)await loadExcel();return I().xlsx(await file.arrayBuffer(),window.JSZip,window.DOMParser);
   }
   if(extension==='pdf'){
     const pdf=await import(new URL('assets/vendor/pdf.mjs',document.baseURI).href);pdf.GlobalWorkerOptions.workerSrc=new URL('assets/vendor/pdf.worker.mjs',document.baseURI).href;
     const task=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});const doc=await task.promise;let text='';try{if(doc.numPages>40)throw Error('PDFs may contain at most 40 pages');for(let n=1;n<=doc.numPages;n++){const p=await doc.getPage(n),items=(await p.getTextContent()).items;text+=I().pdfItemsToText(items)+'\n';}}finally{await doc.destroy();}
     const parsed=I().plainText(text);parsed.source='pdf';parsed.warnings.unshift('PDF extraction is best-effort and cannot read scanned images or reliably reconstruct complex tables. Compare the full original PDF against this preview.');return parsed;
   }
   throw Error('Supported formats: CSV, TSV, TXT, XLSX, PDF and standalone program JSON.');
 }
 let excelLoading=null;
 function loadExcel(){if(excelLoading)return excelLoading;excelLoading=new Promise((resolve,reject)=>{const el=document.createElement('script');el.src=new URL('assets/vendor/jszip.min.js',document.baseURI).href;el.onload=()=>window.JSZip?resolve():reject(Error('Excel reader did not initialize'));el.onerror=()=>reject(Error('Excel reader is not cached. Connect briefly to load the offline reader, then try again.'));document.head.append(el);}).catch(e=>{excelLoading=null;throw e;});return excelLoading;}
 function fullSessionPreview(proposal,unit,quick=false){
   // Round percent loads in the chosen plate unit before display to avoid
   // a 300 lb prescription showing as 300.01 lb after the kg storage round-trip.
   const displayWeight=set=>{
     if(set.percent!=null&&set.roundUnit===unit&&set.roundTo>0){
       const reference=set.referenceKg*(unit==='lb'?2.20462262185:1);
       return Math.round(Math.round(reference*set.percent/100/set.roundTo)*set.roundTo*100)/100;
     }
     return unit==='lb'?Math.round(set.weight*2.20462262185*100)/100:set.weight;
   };
   const byWeek=new Map(),rawByDay=new Map();
   for(const session of proposal.sessions){const list=byWeek.get(session.week)||[];list.push(session);byWeek.set(session.week,list);}
   if(quick)for(const [i,entry] of proposal.entries.entries()){
     const key=entry.week+':'+entry.weekday,list=rawByDay.get(key)||[];list.push(rows[i]);rawByDay.set(key,list);
   }
   const loadLabel=(set,raw)=>{
     if(quick&&raw&&set.percent==null){
       const value=String(raw.weight??'').trim(),declared=String(raw.unit||unit).trim().toLowerCase().replace(/^lbs$/,'lb');
       if(value&&Number.isFinite(Number(value))&&['kg','lb'].includes(declared))return value+' '+declared;
     }
     return displayWeight(set)+' '+unit;
   };
   const exercise=(e,raw)=>e.type==='strength'?e.name+' · '+e.sets.length+' × '+(e.sets[0].minReps!=null?e.sets[0].minReps+'–'+e.sets[0].maxReps:e.sets[0].reps)+
     (e.sets[0].weight==null?' · load unspecified':' @ '+loadLabel(e.sets[0],raw))+
     (e.sets[0].percent!=null?' · '+e.sets[0].percent+'% '+(e.sets[0].percentBasis==='training-max'?'training max':'tested 1RM')+' ('+(e.sets[0].roundUnit==='lb'?Math.round(e.sets[0].referenceKg*2.20462262185*100)/100:e.sets[0].referenceKg)+' '+e.sets[0].roundUnit+' reference, rounded to '+e.sets[0].roundTo+' '+e.sets[0].roundUnit+')':'')+(e.sets[0].targetRpe==null?' · RPE unspecified':' · RPE '+e.sets[0].targetRpe):e.name+' · '+e.duration+' min';
   return '<div class="custom-program-week-review"><h4>'+(quick?'Week 1 preview and full plan':'Review every week ('+byWeek.size+' with sessions)')+'</h4><p class="more-hint">Expand every week to compare the full prescription with your original. Nothing is filled in automatically.</p>'+
     [...byWeek].map(([week,sessions],i)=>'<details class="more-details" '+((quick?week===1:i===0)?'open':'')+'><summary>Week '+week+' · '+sessions.length+' session(s) · '+sessions.reduce((n,s)=>n+s.exercises.length,0)+' exercise row(s)</summary>'+
      sessions.map(s=>'<div class="custom-program-reviewed-session"><b>'+esc(s.date)+' · '+esc(s.name)+'</b><ul>'+s.exercises.map((e,i)=>'<li>'+esc(exercise(e,rawByDay.get(s.week+':'+s.weekday)?.[i]))+(e.notes?' · '+esc(e.notes):'')+'</li>').join('')+'</ul></div>').join('')+'</details>').join('')+'</div>';
 }
 function showPreview(d){
   readRows(d);
   try{
     const raw={name:d.querySelector('#custom-name').value,weeks:d.querySelector('#custom-weeks').value,startDate:d.querySelector('#custom-start').value,rows,unit:d.querySelector('#custom-unit').value};preview=M().build(data,raw);
     const diff=copiedFrom?M().compare(copiedFrom,preview):null;diffChanges=diff?.changes||null;
     const choices=selected=>'<option value="">Use overall reason</option>'+Object.entries(M().REASONS).map(([key,label])=>'<option value="'+key+'" '+(selected===key?'selected':'')+'>'+esc(label)+'</option>').join('');
     const movements=diff?.changes.map((change,i)=>diff.kinds[i]==='exercise'?{change,i}:null).filter(Boolean)||[];
     const exerciseHtml=movements.length?'<details class="more-details"><summary>Optional movement-specific reasons ('+movements.length+' changes)</summary><p class="more-hint">Add an explanation for any movement change. The Coach checkbox below controls access to all of these explanations.</p>'+movements.map(({change,i})=>{const prior=(reasonState.exerciseReasons||[]).find(e=>e.changeIndex===i&&e.change===change)||{};return '<div class="custom-program-preview"><p>'+esc(change)+'</p><label>Reason<select class="input" data-change-kind="'+i+'">'+choices(prior.kind)+'</select></label><label>Details<textarea class="input" data-change-detail="'+i+'" maxlength="350">'+esc(prior.detail||'')+'</textarea></label></div>';}).join('')+'</details>':'';
     const changeReview=diff?'<div class="custom-program-preview"><h4>What changed from the saved original?</h4><p>'+diff.count+' changes detected. The original stays untouched. Review these before saving your copy.</p>'+diff.changes.map(x=>'<p>'+esc(x)+'</p>').join('')+(diff.count>diff.changes.length?'<p>Plus '+(diff.count-diff.changes.length)+' more.</p>':'')+'<label>Why are you changing this program?<select id="custom-change-kind" class="input"><option value="">Choose a reason</option>'+Object.entries(M().REASONS).map(([key,label])=>'<option value="'+key+'" '+(reasonState.kind===key?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label><label>What prompted the change? (optional unless Other)<textarea id="custom-change-detail" class="input" maxlength="500" placeholder="e.g. bench volume reduced because the fifth set was too fatiguing">'+esc(reasonState.detail||'')+'</textarea></label>'+exerciseHtml+'<label><input type="checkbox" id="custom-coach-share" '+(reasonState.coachVisible?'checked':'')+'> Let Coach use my overall and movement-specific reasons when discussing this program (optional)</label><p class="more-hint">Coach can always see saved prescriptions and their differences. This checkbox controls access to every personal explanation. Saved reasons are included in Loadnote backups and optional account sync; they never automatically change training.</p></div>':'';
     const overview=M().weeklyOverview(preview);
     const coverage='<details class="more-details custom-program-coverage"><summary>All '+overview.weeks.length+' weeks at a glance</summary><p class="more-hint">Week counts describe what your file contains; they do not judge whether a dose is appropriate.</p>'+overview.weeks.map(w=>'<p><b>Week '+w.week+'</b> · '+w.days+' day(s), '+w.strengthSets+' strength set(s), '+w.cardioMinutes+' cardio min · '+w.exerciseRows+' exercise row(s)</p>').join('')+'</details>'+
       (overview.emptyWeeks.length?'<p class="more-hint">Weeks without sessions: '+esc(overview.emptyWeeks.join(', '))+'. Check whether rest weeks are intentional.</p>':'')+
       (overview.largeSetIncreases.length?'<p class="more-hint">Large week-to-week strength-set increases to review: '+esc(overview.largeSetIncreases.map(x=>'week '+x.week+' ('+x.from+'→'+x.to+')').join('; '))+'. These are observations, not an automatic program correction.</p>':'');
     const host=d.querySelector('#custom-preview-result');host.innerHTML='<div class="custom-program-preview"><h3>Review your exact program</h3><p><b>'+esc(preview.config.name)+'</b> · '+preview.config.weeks+' weeks · '+preview.sessions.length+' training sessions · '+preview.entries.length+' exercise rows. Only explicitly entered targets are prescribed.</p>'+preview.warnings.map(w=>'<p class="more-hint">'+esc(w)+'</p>').join('')+(d.dataset.quickImport?inspectQuickImport(preview,raw.unit):'')+coverage+fullSessionPreview(preview,raw.unit||'kg',!!d.dataset.quickImport)+'<p>Confirm all rows, training days, load units and omitted values against your original file. Saving does not schedule anything.</p><label><input type="checkbox" id="custom-confirm" '+(reasonState.confirmed?'checked':'')+'> I reviewed the full program, including load units, notes, and omitted targets.</label><label>Review notes<textarea id="custom-notes" class="input" maxlength="1000">'+esc(reasonState.notes||'')+'</textarea></label><button type="button" class="btn-primary" id="custom-save">Save reviewed program</button></div>';
     if(changeReview)host.querySelector('#custom-confirm').closest('label').insertAdjacentHTML('beforebegin',changeReview);
     host.querySelectorAll('[data-import-edit-row]').forEach(button=>button.onclick=()=>{
       const index=Number(button.dataset.importEditRow);
       syncRows(d);page=Math.floor(index/PAGE);renderRows(d);d.querySelector('#custom-quick-editor').open=true;
       const card=d.querySelector('[data-custom-row="'+index+'"]');card.querySelector('.custom-program-row-detail').open=true;
       card.querySelector('[data-field="exercise"]').focus();
     });
     const saveButton=host.querySelector('#custom-save');saveButton.onclick=()=>save(d);
     if(d.dataset.quickImport){const approved=host.querySelector('#custom-confirm');saveButton.disabled=!approved.checked;approved.addEventListener('change',()=>{saveButton.disabled=!approved.checked;});}
     lastSnapshot=snapshot(d);autosave(d);
     if(d.dataset.quickImport){const title=host.querySelector('h3');title.tabIndex=-1;title.focus();}

   }catch(e){error(d,e.message);}
 }
 async function save(d){if(busy||!preview)return;busy=true;try{const reason=copiedFrom?{kind:d.querySelector('#custom-change-kind').value,detail:d.querySelector('#custom-change-detail').value,coachVisible:d.querySelector('#custom-coach-share').checked,exerciseReasons:[...d.querySelectorAll('[data-change-kind]')].map(el=>({changeIndex:Number(el.dataset.changeKind),kind:el.value,detail:d.querySelector('[data-change-detail="'+el.dataset.changeKind+'"]').value})).filter(e=>e.kind)}:null;const next=M().save(data,preview,{confirmed:d.querySelector('#custom-confirm').checked,notes:d.querySelector('#custom-notes').value,source,parentId:copiedFrom?.id||null,reason});clearTimeout(saveTimer);await persistNow(next);data=next;invalidateViews();saveSucceeded=true;clearDraft();d.close();if(d.dataset.quickImport){showTab('coach');showSubTab('coach','co-programs');}render();window.renderProgrammingWorkspace?.();showToast('Custom program saved. Schedule it when ready.','success');}catch(e){error(d,e.message);}finally{busy=false;}}
 async function schedule(id){if(busy||!confirm('Schedule every session from this reviewed program? Existing Calendar sessions will not be overwritten.'))return;busy=true;try{const next=M().schedule(data,id);clearTimeout(saveTimer);await persistNow(next);data=next;invalidateViews();window.renderSchedule?.();render();showToast('Custom program scheduled in Calendar','success');}catch(e){document.getElementById('custom-studio-status').textContent=e.message;}finally{busy=false;}}
 function hasWorkoutDraft(){return !!((typeof loggerHasContent==='function'&&loggerHasContent())||(typeof readLoggerDraft==='function'&&readLoggerDraft())||window.LoadnoteSportPlannerUI?.hasDraft?.());}
 function replace(id){
   if(busy)return;
   let review;try{review=M().replacementPreview(data,id,{asOf:today()});}catch(e){document.getElementById('custom-studio-status').textContent=e.message;return;}
   let d=document.getElementById('custom-program-replacement');if(!d){d=document.createElement('dialog');d.id='custom-program-replacement';d.className='card schedule-dialog custom-program-dialog';document.body.append(d);}
   const list=(items,verb)=>items.map(s=>'<li>'+esc(s.date)+' · '+esc(s.name)+'</li>').join('')||'<li>None</li>';
   d.innerHTML='<h2>Apply edited program to future Calendar</h2><p>Only sessions after <b>'+esc(review.asOf)+'</b> are eligible. Today, completed, skipped and historical sessions stay unchanged. Cancelled sessions remain in the audit history.</p><h3>Cancel '+review.remove.length+' original future sessions</h3><ul>'+list(review.remove)+'</ul><h3>Schedule '+review.add.length+' edited future sessions</h3><ul>'+list(review.add)+'</ul><p>'+review.preserved+' original sessions preserved, including today and past dates.</p>'+(review.blockers.length?'<p role="alert">Cannot apply yet: '+review.blockers.map(esc).join(' ')+'</p>':'<label><input type="checkbox" id="custom-replace-confirm"> I checked the exact future dates, cancellations and new workouts.</label>')+'<div class="programming-workspace-actions"><button type="button" class="btn-secondary" id="custom-replace-close">Keep existing Calendar</button><button type="button" class="btn-primary" id="custom-replace-apply" '+(review.blockers.length?'disabled':'')+'>Confirm future-only replacement</button></div><p id="custom-replace-error" role="alert"></p>';
   d.querySelector('#custom-replace-close').onclick=()=>d.close();
   d.querySelector('#custom-replace-apply').onclick=async()=>{if(busy)return;busy=true;try{const next=M().replaceFuture(data,review,{confirmed:!!d.querySelector('#custom-replace-confirm')?.checked,asOf:today(),draftOpen:hasWorkoutDraft()});clearTimeout(saveTimer);await persistNow(next);data=next;invalidateViews();d.close();window.renderSchedule?.();window.renderProgrammingWorkspace?.();render();showToast('Future Calendar sessions replaced. Earlier training preserved.','success');}catch(e){d.querySelector('#custom-replace-error').textContent=e.message;}finally{busy=false;}};
   d.showModal();
 }
 function report(id){
   const host=document.querySelector('[data-custom-report="'+CSS.escape(id)+'"]');if(!host)return;
   try{
     const a=window.LoadnoteCustomProgramCoach.inspect(data,id,{asOf:today()}),r=M().insights(data,id,{asOf:today()});
     host.innerHTML='<div class="custom-program-preview"><h4>Offline program check · read-only</h4><p>'+esc(a.weeks)+' weeks · '+a.sessions+' sessions · '+esc(a.plannedDays.join(', ')||'No scheduled weekdays')+'. Strength sets by week: '+a.weekly.map(x=>'W'+x.week+' '+x.strengthSets).join('; ')+'.</p>'+
       a.notes.map(x=>'<p class="more-hint">'+esc(x)+'</p>').join('')+
       (a.sharedReasons.length?'<h4>Edit explanations shared with Coach</h4>'+a.sharedReasons.map(x=>'<p>'+esc(x.category+(x.detail?' · '+x.detail:''))+'</p>').join(''):'')+
       (a.privateReasonCount?'<p class="more-hint">'+a.privateReasonCount+' edited revision(s) have private reasons; Coach cannot use them.</p>':'')+
       '<h4>Linked workout evidence</h4><p>'+r.completed+'/'+r.planned+' sessions completed · '+r.skipped+' skipped · '+r.unconfirmed+' unconfirmed · '+r.matchedSets+'/'+r.linkedSets+' exact comparable planned strength sets.</p><h4>Recurring movements from your plan</h4>'+
       r.patterns.map(x=>'<p>'+esc(x.name)+' · '+x.exposures+' exposures in '+x.weeks+' weeks · '+x.sets+' programmed sets'+(x.firstLoadKg!==null?' · first/last specified load '+x.firstLoadKg+'/'+x.lastLoadKg+' kg':'')+'</p>').join('')+
       (r.differences||[]).map(x=>'<p>'+esc(x)+'</p>').join('')+r.notes.map(x=>'<p class="more-hint">'+esc(x)+'</p>').join('')+'<p class="more-hint">'+esc(a.notice)+'</p></div><div data-custom-weekly-review></div>';
     renderWeeklyReview(host,id);
   }catch(e){host.textContent=e.message;}
 }
 function renderWeeklyReview(host,id,week=null){
   const target=host.querySelector('[data-custom-weekly-review]');if(!target)return;
   try{
     const r=window.LoadnoteCustomProgramWeeklyReview.inspect(data,id,{asOf:today(),week});
     if(r.status!=='ready'){target.innerHTML='<section class="custom-program-preview"><h4>Weekly athlete review</h4><p>'+esc(r.status==='waiting'?'Your first complete program week ends '+r.through+'.':r.notice)+'</p></section>';return;}
     const choices=(name,values)=>'<label>'+esc(name)+'<select class="input" data-weekly-field="'+esc(name)+'">'+values.map(v=>'<option value="'+esc(v)+'" '+(r.checkIn?.checkIn[name]===v?'selected':'')+'>'+esc(v==='unknown'?'Not reported':v.replace(/-/g,' '))+'</option>').join('')+'</select></label>';
     const stats=r.totals;
     target.innerHTML='<section class="custom-program-preview" aria-label="Custom program weekly athlete review"><h4>Weekly training review · read-only guidance</h4><label>Completed week<select class="input" data-weekly-select>'+r.weeks.map(w=>'<option value="'+w.week+'" '+(w.week===r.week?'selected':'')+'>Week '+w.week+' · '+esc(w.from+'–'+w.through)+'</option>').join('')+'</select></label><p>'+stats.completed+'/'+stats.planned+' linked sessions · '+stats.skipped+' explicitly skipped · '+stats.unconfirmed+' unconfirmed · '+stats.cancelled+' cancelled.</p><p>'+stats.comparable+' fully comparable logs · '+stats.matchedSets+'/'+stats.plannedSets+' matched strength sets · '+stats.effortCompared+' known actual RPE · '+stats.aboveCap+' above saved cap.</p>'+
       r.observations.map(o=>'<p><b>'+esc(o.label)+'</b> · '+esc(o.reason)+'</p>').join('')+
       '<details class="more-details"><summary>Inspect all scheduled outcomes ('+r.rows.length+')</summary>'+r.rows.map(row=>'<p><b>'+esc(row.date+' · '+row.name)+'</b> · '+esc(row.status)+(row.comparison?' · '+esc(row.comparison):'')+(row.reasons.length?' · '+esc(row.reasons.join('; ')):'')+'</p>').join('')+'</details>'+
       '<h4>My weekly check-in</h4><p class="more-hint">Athlete-reported sleep, soreness, fatigue and how the week felt; none of these is a medical measurement. A new check-in appends to history, including if you correct an earlier report.</p><form data-weekly-form>'+choices('sleep',['unknown','adequate','poor'])+choices('fatigue',['unknown','usual','elevated'])+choices('soreness',['unknown','usual','elevated'])+choices('sessionExperience',['unknown','as-planned','modified'])+'<label>Reflection notes (included in backups and optional account sync)<textarea class="input" data-weekly-notes maxlength="1000" rows="3">'+esc(r.checkIn?.checkIn.notes||'')+'</textarea></label><label><input type="checkbox" data-weekly-confirm> I reviewed my reports for this completed week. Saving does not modify workouts or the program.</label><button type="submit" class="btn-primary">Save this week\'s check-in</button></form><p class="more-hint">'+r.checkInCount+' saved report(s) for this week. '+esc(r.notice)+'</p>'+
       '<div class="programming-workspace-actions"><button type="button" class="btn-secondary" data-weekly-edit '+(!r.canEditFuture?'disabled':'')+'>Copy program to review future changes</button><button type="button" class="btn-secondary" data-weekly-decisions>Open coaching Decisions</button></div><p data-weekly-status role="status"></p></section>';
     target.querySelector('[data-weekly-select]').onchange=e=>renderWeeklyReview(host,id,Number(e.target.value));
     target.querySelector('[data-weekly-edit]').onclick=()=>open((data.customPrograms||[]).find(p=>p.id===id));
     target.querySelector('[data-weekly-decisions]').onclick=()=>{showTab('coach');showSubTab('coach','co-decisions');};
     target.querySelector('[data-weekly-form]').onsubmit=async event=>{
       event.preventDefault();if(weeklyBusy)return;const form=event.currentTarget,status=target.querySelector('[data-weekly-status]');weeklyBusy=true;form.querySelector('button').disabled=true;
       try{
         const raw=Object.fromEntries(['sleep','fatigue','soreness','sessionExperience'].map(field=>[field,form.querySelector('[data-weekly-field="'+field+'"]').value]));raw.notes=form.querySelector('[data-weekly-notes]').value;
         if(r.week!==Number(target.querySelector('[data-weekly-select]').value))throw Error('The selected week changed. Review it again.');
         const next=window.LoadnoteCustomProgramWeeklyReview.save(data,id,r.week,raw,{asOf:today(),confirmed:form.querySelector('[data-weekly-confirm]').checked});clearTimeout(saveTimer);await persistNow(next);data=next;invalidateViews();renderWeeklyReview(host,id,r.week);showToast('Weekly report saved. Training targets were not changed.','success');
       }catch(e){status.textContent=e.message;}finally{weeklyBusy=false;const button=target.querySelector('[data-weekly-form] button');if(button)button.disabled=false;}
     };
   }catch(e){target.textContent='Weekly review unavailable: '+e.message;}
 }
 function exportProgram(p){if(!p)return;const rows=p.entries.map(r=>r.type==='cardio'?{week:r.week,day:M().dayNames[r.weekday],exercise:r.name,type:'cardio',minutes:r.minutes,notes:r.notes}:{week:r.week,day:M().dayNames[r.weekday],exercise:r.name,type:'strength',sets:r.sets,reps:r.minReps!=null?r.minReps+'-'+r.maxReps:r.reps,weight:r.percent!=null?'':r.weightKg,unit:r.percent!=null?r.referenceUnit:'kg',rpe:r.rpe,rest:r.rest,notes:r.notes,...(r.percent!=null?{percent:r.percent,percentBasis:r.percentBasis,reference:r.reference,referenceUnit:r.referenceUnit,roundTo:r.roundTo}:{})});download('loadnote-program-'+p.id+'.json',JSON.stringify({format:'loadnote-program-v1',name:p.config.name,startDate:p.config.startDate,weeks:p.config.weeks,rows},null,2),'application/json');}
 function download(name,content,type){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 window.renderCustomProgramStudio=render;window.LoadnoteCustomProgramUI={render,open,openQuick,review:id=>{render();report(id);document.querySelector('[data-custom-report="'+CSS.escape(id)+'"]')?.scrollIntoView({block:'start'});}};
})();
