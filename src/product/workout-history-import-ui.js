/* Uses the existing local spreadsheet reader; never uploads files or reads the clipboard directly. */
(function(){
 'use strict';
 const Model=()=>window.LoadnoteWorkoutHistoryImport;
 const SHIFT=2.2046226218;
 let zipLoad=null;
 function zip(){
  if(window.JSZip)return Promise.resolve(window.JSZip);
  return zipLoad||=(new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=new URL('assets/vendor/jszip.min.js',document.baseURI).href;
   script.onload=()=>window.JSZip?resolve(window.JSZip):reject(Error('The Excel reader did not initialize.'));
   script.onerror=()=>{script.remove();reject(Error('The local Excel reader is unavailable. Open Loadnote online to cache it, or use CSV.'));};
   document.head.append(script);
  })).catch(error=>{zipLoad=null;throw error;});
 }
 function el(tag,text,attrs={}){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  return node;
 }
 function optionSelect(id,label,options){
  const select=el('select',null,{id,class:'input'});
  for(const [v,t] of options)select.append(el('option',t,{value:v}));
  const wrap=el('label',label,{for:id});wrap.append(select);
  return {select,wrap};
 }
 function action(text,id,primary=false){
  return el('button',text,{type:'button',id,class:primary?'btn-primary':'btn-secondary'});
 }
 function number(value){
  return Math.round(value*100)/100;
 }
 function previewText(ex,unit){
  if(ex.type==='cardio')return [ex.duration?ex.duration+' min':'',ex.distance?ex.distance+' '+ex.distanceUnit:'',ex.avgHr?'HR '+ex.avgHr:''].filter(Boolean).join(' · ');
  return ex.sets.map(s=>(ex.trackBy==='duration'?s.duration+' sec':s.reps+' reps')+' @ '+ number(s.weight*(unit==='lb'?SHIFT:1))+' '+unit+(s.rpe==null?' · no actual RPE':' · actual RPE '+s.rpe)+(s.prescribedRpe==null?'':' · prescribed RPE '+s.prescribedRpe)).join('; ');
 }
 function open({screenshotText,gridText}={}){
  if(!Model()||window.loggerSaving||document.getElementById('workout-history-import-dialog')?.open)return;
  const model=Model(),dialog=el('dialog',null,{id:'workout-history-import-dialog',class:'card schedule-dialog custom-program-dialog','aria-labelledby':'history-import-title'});
  const title=el('h2','Import completed workouts',{id:'history-import-title'});
  const intro=el('p','Paste rows copied from Google Sheets, or choose an Excel, CSV or TSV file. Nothing leaves this device. Import adds saved workouts and updates derived PRs; it does not change your calendar, programs, or existing workout records.');
  const instructions=el('details',null,{class:'more-details'});
  instructions.append(el('summary','Spreadsheet format and example'),el('p','Use one row per performed set or cardio activity. Typical headers: Date, Workout ID, Exercise, Set index, Reps, Weight, Unit, RPE and Status. Leave actual RPE blank if unknown. Optional Prescribed RPE (or Target RPE) records the explicit target for that performed set separately; it never fills actual effort. Weight 0 means no external load. Use a separate Workout ID for separate sessions on the same date; otherwise they are grouped into one workout.'),el('p','Use columns for actual work, not planned sets, reps or loads. Enter each week’s explicit prescribed RPE on its performed rows; Loadnote does not infer a progression from a starting RPE. Optional Status marks rows Completed or Skipped. A timed row uses Hold sec instead of Reps. Cardio rows use Type=Cardio with Duration min or Distance and Distance unit.'),el('pre',model.sample,{class:'text-sm whitespace-pre-wrap'}));
  const file=el('input',null,{type:'file',id:'history-import-file',class:'input',accept:'.csv,.tsv,.xlsx,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const fileLabel=el('label','Choose spreadsheet file',{for:file.id});fileLabel.append(file);
  const paste=el('textarea',null,{id:'history-import-paste',class:'input',rows:'5',placeholder:'Date,Exercise,Reps,Weight,Unit,RPE'});
  const pasteLabel=el('label','Or paste spreadsheet cells',{for:paste.id});pasteLabel.append(paste);
  const date=optionSelect('history-import-date','Date format if not YYYY-MM-DD',[['','Require YYYY-MM-DD (or Excel dates)'],['mdy','Month/day/year'],['dmy','Day/month/year']]);
  const unit=optionSelect('history-import-unit','Default when weight has no unit',[['','Require a unit'],['lb','Pounds (lb)'],['kg','Kilograms (kg)']]);
  const form=el('div',null,{class:'custom-program-config'});form.append(date.wrap,unit.wrap);
  const build=action('Preview completed workouts','history-import-preview',true),cancel=action('Close','history-import-close');
  const topActions=el('div',null,{class:'programming-workspace-actions'});topActions.append(build,cancel);
  const error=el('p',null,{role:'alert',id:'history-import-error'}),status=el('p',null,{role:'status',id:'history-import-status'});
  const review=el('section',null,{'aria-label':'Workout import review',id:'history-import-review'});
  dialog.append(title,intro,instructions,fileLabel,pasteLabel,form,topActions,error,status,review);
  const loadScreenshot=(value,transfer)=>{
   paste.value=value;paste.dispatchEvent(new Event('input'));screenshotSource=transfer?.source!=='paste-grid';
   status.textContent=(screenshotSource?'Screenshot':'Spreadsheet grid')+' ready. Preview and confirm your completed workouts before saving.';
  };
  window.LoadnoteScreenshotImportUI?.add(fileLabel,'history',loadScreenshot);
  let loaded=null,loadedSource='',loadedInfo='',busy=false,prepared=null,generation=0,screenshotSource=false;
  function reset(){
   prepared=null;review.replaceChildren();error.textContent='';
  }
  function close(){if(!busy)dialog.close();}
  cancel.onclick=close;
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  dialog.addEventListener('close',()=>{generation++;dialog.remove();});
  for(const selector of [date.select,unit.select])selector.addEventListener('change',()=>{reset();status.textContent='Review the updated settings before importing.';});
  paste.addEventListener('input',()=>{generation++;loaded=null;loadedSource='';loadedInfo='';file.value='';reset();status.textContent='';});
  file.addEventListener('change',async()=>{
   const picked=file.files?.[0],token=++generation;reset();loaded=null;loadedSource='';loadedInfo='';screenshotSource=false;paste.value='';
   if(!picked){status.textContent='';return;}
   status.textContent='Reading the file locally…';build.disabled=true;
   try{
    if(picked.size>5*1024*1024)throw Error('Choose a spreadsheet under 5 MB.');
    const ext=picked.name.toLowerCase().split('.').pop();
    let table, info='';
    if(ext==='xlsx'){
     const result=await window.LoadnoteCustomProgramImport.xlsx(await picked.arrayBuffer(),await zip(),window.DOMParser,{rawTable:true});
     if(!Array.isArray(result.table))throw Error('The Excel table could not be read.');
     table=result.table;
     info='Sheet: '+result.sheetName+'. '+(result.multipleSheets?'Only the first worksheet was read. ':'')+(result.formulaResults?'Formulas were not run; check their saved values. ':'');
     if(token===generation&&dialog.open)loadedSource={excel:true,date1904:!!result.date1904};
    }else if(ext==='csv'||ext==='tsv')table=model.textTable(await picked.text(),ext==='tsv'?'\t':',');
    else throw Error('Use XLSX, CSV or TSV, or paste copied cells.');
    if(token!==generation||!dialog.open)return;
    loaded=table;loadedInfo=info;status.textContent='File is ready to preview. '+info;
   }catch(e){if(token===generation&&dialog.open){error.textContent=e.message;status.textContent='';}}
   finally{if(token===generation)build.disabled=false;}
  });
  paste.addEventListener('input',()=>{build.disabled=false;});
  function evaluate(){
   const table=loaded||model.textTable(paste.value);
   return model.preview(table,data,{today:today(),dateOrder:date.select.value,defaultUnit:unit.select.value,screenshot:screenshotSource,...loadedSource});
  }
  function show(result){
   review.replaceChildren();
   if(result.kind==='invalid'){
    error.textContent='Nothing imported. Correct the sheet and preview again.';
    const list=el('ul');for(const line of result.errors.slice(0,20))list.append(el('li',line));
    if(result.errors.length>20)list.append(el('li','…and '+(result.errors.length-20)+' more errors.'));
    review.append(list);error.tabIndex=-1;error.focus();return;
   }
   const heading=el('h3','Review completed workouts',{tabindex:'-1'});
   const display=currentUnit()==='lb'?'lb':'kg';
   review.append(heading,el('p',result.novel.length+' new workout(s) · '+result.duplicates.length+' exact duplicate(s) skipped · '+result.skipped+' marked unperformed row(s) skipped.'));
   if(result.defaults)review.append(el('p',result.defaults+' loaded set(s) use your selected default weight unit.'));
   if(result.missingRpe)review.append(el('p',result.missingRpe+' completed set(s) have no RPE recorded as actual. None will be invented.'));
   if(result.prescribedRpeSets)review.append(el('p',result.prescribedRpeSets+' set(s) have a separate prescribed RPE. Targets do not establish actual effort or adherence. Duplicate workouts are not updated.'));
   if(result.ignored.length)review.append(el('p','Ignored columns: '+result.ignored.join(', ')+'. No planned work was imported.'));
   if(result.sameDate.length)review.append(el('p','New workouts on '+result.sameDate.join(', ')+' share a date with existing history but differ in recorded details. Check that they are separate sessions.'));
   const mapping=el('details',null,{class:'more-details'});mapping.append(el('summary','Check exercise names and matches'));const names=el('ul');
   for(const [name,match] of result.matches)names.append(el('li',name+(match?' → '+match:' · keep as new lift')));
   mapping.append(names);review.append(mapping);
   for(const [i,w] of result.novel.entries()){
    const item=el('details',null,{class:'more-details'});
    if(i===0)item.open=true;item.append(el('summary',w.date+(w.historyImport.session?' · '+w.historyImport.session:'')+' · '+w.exercises.length+' exercise(s)'));
    const list=el('ul');for(const ex of w.exercises)list.append(el('li',ex.name+' · '+previewText(ex,display)));item.append(list);
    if(w.notes)item.append(el('p','Workout notes: '+w.notes));
    review.append(item);
   }
   if(loadedInfo)review.append(el('p',loadedInfo));
   if(result.novel.length){
    review.append(el('p','Check the dates, exercise matches, and values above. Weights in this preview are shown in your app’s current unit ('+display+').'));
    const agree=el('input',null,{id:'history-import-confirm',type:'checkbox'}),label=el('label',null,{for:agree.id});
    label.append(agree,document.createTextNode(' I checked these are completed workouts and reviewed dates, lift names, units and any prescribed RPE values.'));
    const save=action('Add '+result.novel.length+' workout'+(result.novel.length===1?'':'s'),'history-import-save',true);
    save.disabled=true;agree.onchange=()=>{save.disabled=!agree.checked;};
    review.append(label,save);
    save.onclick=async()=>{
     if(busy||window.loggerSaving||!agree.checked||!prepared)return;
     try{
      const fresh=evaluate();
      if(JSON.stringify(fresh)!==JSON.stringify(prepared))throw Error('Workout history or lift mappings changed. Preview again before saving.');
      const next=model.apply(data,fresh,{confirmed:true,createId:()=>window.LoadnoteCore.createId(),estimate:estimated1RM});
      busy=true;window.loggerSaving=true;save.disabled=true;cancel.disabled=true;
      clearTimeout(saveTimer);
      await persistNow(next.state);
      data=next.state;invalidateViews();renderWorkoutHistory();renderDashboard();updateBackupBanner();
      dialog.close();
      const dates=fresh.novel.map(w=>w.date).sort(),first=dates[0],last=dates.at(-1);
      const receipt=document.getElementById('history-import-receipt');
      if(receipt&&first){
       const view=action('Show these dates','history-import-show-dates');
       receipt.replaceChildren(el('p','Saved '+next.added+' completed workout'+(next.added===1?'':'s')+' in Workout History: '+(first===last?first:first+' to '+last)+'.'),view);
       receipt.hidden=false;
       view.onclick=()=>{
        clearHistoryFilters();
        document.getElementById('history-from').value=first;
        document.getElementById('history-to').value=last;
        renderWorkoutHistory();
        const results=document.getElementById('workout-history');
        results.tabIndex=-1;results.focus();results.scrollIntoView({block:'start'});
       };
      }
      showToast('Imported '+next.added+' completed workout'+(next.added===1?'':'s')+'.','success');
     }catch(e){error.textContent=e.message||'Could not import. Workout history was not changed.';save.disabled=!agree.checked;}
     finally{if(busy)window.loggerSaving=false;busy=false;cancel.disabled=false;}
    };
   }
   heading.focus();
  }
  build.onclick=()=>{if(busy)return;reset();status.textContent='';try{prepared=evaluate();show(prepared);}catch(e){error.textContent=e.message;}};
  document.body.append(dialog);dialog.showModal();
  if(typeof screenshotText==='string'&&screenshotText.trim()){loadScreenshot(screenshotText);build.focus();}
  else if(typeof gridText==='string'&&gridText.trim()){loadScreenshot(gridText,{source:'paste-grid'});build.focus();}
 }
 window.LoadnoteWorkoutHistoryImportUI={open};
})();
