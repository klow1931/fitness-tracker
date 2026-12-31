/* Review-only reconstruction of completed training from local spreadsheets. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./custom-program-import'),require('./data-integrity'),require('./workout-session'));
 else root.LoadnoteWorkoutHistoryImport=factory(root.LoadnoteCustomProgramImport,root.LoadnoteIntegrity,root.LoadnoteSession);
})(typeof globalThis!=='undefined'?globalThis:this,function(Table,Integrity,Session){
 'use strict';
 const MAX_ROWS=3000,LB=2.2046226218,clone=v=>JSON.parse(JSON.stringify(v));
 const str=v=>String(v??'').trim(),norm=v=>str(v).replace(/\s+/g,' ').toLowerCase(),unit=v=>({lbs:'lb',pound:'lb',pounds:'lb',kilogram:'kg',kilograms:'kg'})[norm(v)]||norm(v);
 const cleanHeader=v=>norm(v).replace(/[()\[\]]/g,' ').replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim();
 const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1900-01-01'&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
 function date(value,{dateOrder='',excel=false,date1904=false}={}){
  const raw=str(value);
  if(validDate(raw))return raw;
  const serial=/^\d+(?:\.0+)?$/.test(raw)?Number(raw):null;
  if(excel&&Number.isInteger(serial)&&serial>=1&&serial<=2958465&&!(serial===60&&!date1904)){
   const start=date1904?Date.UTC(1904,0,1):Date.UTC(1899,11,serial<60?31:30),stamp=new Date(start+serial*86400000).toISOString().slice(0,10);
   if(validDate(stamp))return stamp;
  }
  const parts=raw.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if(parts){
   if(!['mdy','dmy'].includes(dateOrder))throw Error('Choose month/day/year or day/month/year for dates like '+raw+', or use YYYY-MM-DD.');
   const [,first,second,year]=parts;
   const stamp=year+'-'+(dateOrder==='mdy'?first:second).padStart(2,'0')+'-'+(dateOrder==='mdy'?second:first).padStart(2,'0');
   if(validDate(stamp))return stamp;
  }
  throw Error('Enter a valid workout date (YYYY-MM-DD is safest).');
 }
 function textTable(input,delimiter){
  const text=String(input??'').replace(/^\uFEFF/,'');
  if(text.length>2*1024*1024)throw Error('The spreadsheet text exceeds 2 MB.');
  const head=text.split(/\r?\n/).find(line=>line.trim())||'';
  return Table.parseDelimited(text,delimiter??(head.includes('\t')?'\t':','));
 }
 const aliases={
  date:['date','workout date','training date','performed date'],session:['session','session id','workout id','workout','workout name','session name'],
  exercise:['exercise','exercise name','movement','lift'],type:['type','exercise type','tracking type'],index:['set','set index','set number'],
  reps:['actual reps','performed reps','completed reps','reps completed','reps','repetitions'],hold:['actual hold sec','hold sec','hold seconds'],
  rpe:['actual rpe','performed rpe','completed rpe'],prescribedRpe:['prescribed rpe','prescribed rpe not actual','target rpe','planned rpe'],unit:['unit','units','weight unit','load unit'],duration:['duration min','duration minutes','cardio min','cardio minutes'],
  distance:['distance'],distanceUnit:['distance unit'],avgHr:['avg hr','average hr','average heart rate'],status:['status','completed','performed','done'],notes:['notes','workout notes','session notes']
 };
 const headers=Object.fromEntries(Object.entries(aliases).flatMap(([key,names])=>names.map(name=>[name,key])));
 function column(v){
  const label=cleanHeader(v);
  const match=label.match(/^((?:actual|performed|completed) )?(?:weight|load)(?: (lb|lbs|kg))?$/);
  if(match)return {key:'weight',unit:unit(match[2]),actual:!!match[1],label};
  const key=label==='rpe'?'bareRpe':Object.hasOwn(headers,label)?headers[label]:null;
  return {key,label,actual:/^(actual|performed|completed) | completed$/.test(label)};
 }
 // A legacy bare RPE column has no reliable semantics in a mixed
 // prescription/history sheet. Only the current review can assign it.
 function bareRpeColumns(table){
  if(!Array.isArray(table)||!Array.isArray(table[0]))return [];
  return table[0].map((v,i)=>cleanHeader(v)==='rpe'&&table.slice(1).some(row=>Array.isArray(row)&&str(row[i]))?i:-1).filter(i=>i>=0);
 }
 function selection(table,rpeMeaning=''){
  if(!Array.isArray(table)||!table.length)throw Error('Add a spreadsheet with headers and at least one workout row.');
  if(table.length>MAX_ROWS+1)throw Error('Import up to '+MAX_ROWS+' set or cardio rows at a time.');
  if(!Array.isArray(table[0])||table[0].length>64)throw Error('The sheet must have at most 64 columns.');
  const cols=Array.from(table[0],column),chosen={},ignored=[],bare=bareRpeColumns(table);
  if(bare.length>1)throw Error('More than one populated RPE column. Label each one Actual RPE or Prescribed RPE, or remove the extra column.');
  if(bare.length&&!['actual','prescribed','ignore'].includes(rpeMeaning))throw Error('Choose what the unlabelled RPE column means: actual effort, prescribed target, or ignore it. No workouts have been imported.');
  cols.forEach((c,i)=>{
   if(c.key==='bareRpe')return;
   if(!c.key){if(c.label)ignored.push(c.label);return;}
   const prev=Object.hasOwn(chosen,c.key)?cols[chosen[c.key]]:null;
   if(prev&&prev.actual===c.actual)throw Error('More than one column matches '+c.key+'. Keep one unambiguous column.');
   if(!prev||c.actual)chosen[c.key]=i;
  });
  if(bare.length){
   const key=rpeMeaning==='actual'?'rpe':rpeMeaning==='prescribed'?'prescribedRpe':null;
   if(key){
    if(Object.hasOwn(chosen,key))throw Error('An explicit '+(key==='rpe'?'Actual RPE':'Prescribed RPE')+' column already exists. Choose Ignore for the unlabelled RPE column or correct your spreadsheet.');
    chosen[key]=bare[0];
   }else ignored.push('rpe (explicitly ignored)');
  }
  if(!['date','exercise'].every(k=>Object.hasOwn(chosen,k)))throw Error('Headers must include Date and Exercise. A week/day program is not completed workout history.');
  if(!Object.hasOwn(chosen,'weight')&&!Object.hasOwn(chosen,'duration')&&!Object.hasOwn(chosen,'distance'))throw Error('Add an actual Weight (or actual cardio duration/distance) column. Planned or target columns are not imported.');
  if(!Object.hasOwn(chosen,'reps')&&!Object.hasOwn(chosen,'hold')&&!Object.hasOwn(chosen,'duration')&&!Object.hasOwn(chosen,'distance'))throw Error('Add actual Reps, Hold sec, or cardio minutes/distance. Planned or target columns are not imported.');
  return {chosen,cols,ignored,rpeMeaning:bare.length?rpeMeaning:null};
 }
 function num(raw,label,{min=0,max=1000,integer=false,optional=false}={}){
  const text=str(raw);
  if(optional&&!text)return null;
  if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text))throw Error(label+' must be a number without ranges, percentages or thousands separators.');
  const n=Number(text);
  if(!Number.isFinite(n)||n<min||n>max||integer&&!Number.isInteger(n))throw Error(label+' must be '+min+'–'+max+(integer?' (a whole number).':'.'));
  return n;
 }
 function bounded(v,label,limit){
  const value=str(v);
  if(value.length>limit)throw Error(label+' must be '+limit+' characters or less.');
  return value;
 }
 function matchIdentity(catalog,label){
  const key=Integrity.compactKey(label);
  const then=(catalog||[]).filter(row=>key?[row.name,...(row.aliases||[])].some(x=>Integrity.compactKey(x)===key):norm(row.name)===norm(label));
  const ids=[...new Set(then.map(row=>String(row.id)))];
  if(ids.length>1)throw Error('“'+label+'” matches more than one saved lift. Use an unambiguous exercise name.');
  return then[0]||null;
 }
 function signature(w,catalog,{workOnly=false}={}){
  const exKey=e=>{
   if(e.exerciseId!=null)return 'id:'+String(e.exerciseId);
   try{const match=matchIdentity(catalog,e.name);if(match)return 'id:'+String(match.id);}catch{}
   return 'name:'+norm(e.name);
  };
  const ex=(w.exercises||[]).map(e=>[exKey(e),e.type==='cardio'?'cardio':(e.trackBy==='duration'||(e.sets||[]).some(s=>s.duration>0&&!(s.reps>0)))?'duration':'strength',
    Number(e.duration)||0,Number(e.distance)||0,Number(e.distance)>0?norm(e.distanceUnit||'km'):'',Number(e.avgHr)||null,
    (e.sets||[]).map(s=>[Number(s.reps)||0,Number(s.duration)||0,Number(s.weight)||0,...(workOnly?[]:[s.rpe==null||s.rpe===''?null:Number(s.rpe)])])]);
  if(workOnly){
   for(const row of ex)row[6].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
   ex.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  return JSON.stringify([w.date,workOnly?'':str(w.notes),ex]);
 }
 const sameSession=(a,b)=>!a.historyImport?.session||!b.historyImport?.session||norm(a.historyImport.session)===norm(b.historyImport.session);
 function effortCounts(w){
  const sets=(w.exercises||[]).flatMap(e=>e.sets||[]);
  return {sets:sets.length,actual:sets.filter(s=>s.rpe!=null&&s.rpe!=='').length,prescribed:sets.filter(s=>s.prescribedRpe!=null&&s.prescribedRpe!=='').length};
 }
 function setEffort(e){return (e.sets||[]).map(s=>[s.rpe==null||s.rpe===''?null:Number(s.rpe),s.prescribedRpe==null||s.prescribedRpe===''?null:Number(s.prescribedRpe)]);}
 function effortValues(w){return (w.exercises||[]).map(setEffort);}
 function duplicates(existing,candidates,catalog){
  const keys=new Map(),novel=[],skipped=[];
  for(const record of existing||[]){const key=signature(record,catalog),list=keys.get(key)||[];list.push(record);keys.set(key,list);}
  for(const record of candidates){
   const key=signature(record,catalog),list=keys.get(key)||[];
   if(list.some(other=>sameSession(other,record))){skipped.push(record);continue;}
   list.push(record);keys.set(key,list);novel.push(record);
  }
  // Same actual load, reps, movement, tracking and date, but a changed
  // effort label or notes, is not an exact duplicate. Flag it for a
  // separate-session decision instead of silently adding a second workout.
  const workKeys=new Map();
  for(const record of existing||[]){
   const key=signature(record,catalog,{workOnly:true}),list=workKeys.get(key)||[];list.push(record);workKeys.set(key,list);
  }
  const possibleDuplicates=[];
  novel.forEach((record,index)=>{
   const key=signature(record,catalog,{workOnly:true}),matches=(workKeys.get(key)||[]).filter(other=>sameSession(other,record));
   if(matches.length)possibleDuplicates.push({index,date:record.date,session:record.historyImport?.session||null,
    incoming:effortCounts(record),matches:matches.map(other=>({id:String(other.id),session:other.historyImport?.session||null,effort:effortCounts(other),values:(other.exercises||[]).map(e=>({name:e.name,sets:setEffort(e)})),effortDiffers:JSON.stringify(effortValues(other))!==JSON.stringify(effortValues(record)),fingerprint:signature(other,catalog)}))});
  });
  return {novel,duplicates:skipped,possibleDuplicates};
 }
 function preview(table,state,{today,dateOrder='',defaultUnit='',excel=false,date1904=false,screenshot=false,rpeMeaning=''}={}){
  if(!validDate(today))throw Error('The app could not determine today’s date.');
  const {chosen,cols,ignored,rpeMeaning:interpretedRpe}=selection(table,rpeMeaning),catalog=state.exerciseCatalog||[],groups=new Map(),errors=[],matches=new Map();
  const fallback=unit(defaultUnit);
  if(fallback&&!['lb','kg'].includes(fallback))throw Error('Choose pounds or kilograms for rows with no unit.');
  const headerUnit=cols[chosen.weight]?.unit||'';
  let performed=0,skipped=0,defaults=0,missingRpe=0,prescribedRpeSets=0;
  for(let i=1;i<table.length;i++){
   const cells=table[i];if(!Array.isArray(cells)||!cells.some(x=>str(x)))continue;
   const v=key=>str(cells[chosen[key]]);
   try{
    if(cells.length>64)throw Error('The sheet has more than 64 columns.');
    const status=norm(v('status'));
    if(['false','no','0','skipped','planned','not done','not completed','unperformed','incomplete'].includes(status)){skipped++;continue;}
    if(Object.hasOwn(chosen,'status')&&!['true','yes','1','done','complete','completed','performed','logged','actual'].includes(status))throw Error('Mark this row Completed (or Skipped). Blank/unknown status is not assumed performed.');
    const day=date(v('date'),{dateOrder,excel,date1904});
    if(day>today)throw Error('Future dates are not completed history.');
    const label=bounded(v('exercise'),'Exercise name',120).replace(/\s+/g,' ');
    if(!label)throw Error('Enter an exercise name.');
    const session=bounded(v('session'),'Workout ID or name',120),notes=bounded(v('notes'),'Workout notes',4000);
    const type=norm(v('type'))||'strength';
    if(!['strength','cardio','duration','timed'].includes(type))throw Error('Type must be Strength, Timed or Cardio.');
    const match=matchIdentity(catalog,label),identity=match?.id||null;
    const gKey=JSON.stringify([day,session]);
    const g=groups.get(gKey)||{date:day,notes:'',exercises:new Map(),historyImport:{kind:'spreadsheet',...(screenshot===true?{source:'screenshot'}:{}),...(session?{session}:{})}};
    if(notes&&g.notes&&g.notes!==notes)throw Error('Rows in the same workout contain different Workout notes. Use separate Workout IDs for separate sessions.');
    if(notes)g.notes=notes;
    const tracking=type==='cardio'?'cardio':v('hold')||['duration','timed'].includes(type)?'duration':'reps';
    const key=JSON.stringify([identity||norm(label),tracking]);
    const e=g.exercises.get(key)||{name:label,type:type==='cardio'?'cardio':'strength',...(identity?{exerciseId:String(identity)}:{}),...(type==='cardio'?{}:{trackBy:tracking}),sets:[],indices:[]};
    if(type==='cardio'){
     if(g.exercises.has(key))throw Error('A workout has more than one row for this cardio activity. Give each session a distinct Workout ID or activity name.');
     if(v('reps')||v('hold')||v('weight')||v('prescribedRpe'))throw Error('Cardio rows cannot also contain strength targets.');
     const duration=num(v('duration'),'Cardio minutes',{max:1440,optional:true}),distance=num(v('distance'),'Distance',{max:1000,optional:true}),distanceUnit=norm(v('distanceUnit'));
     if(!(duration>0||distance>0))throw Error('Enter actual cardio minutes or distance.');
     if(distance>0&&!['km','mi','m'].includes(distanceUnit))throw Error('Use km, mi or m for cardio distance.');
     const avgHr=num(v('avgHr'),'Average heart rate',{min:30,max:250,integer:true,optional:true});
     Object.assign(e,{duration:duration||0,distance:distance||0,distanceUnit:distanceUnit||'km',...(avgHr!=null?{avgHr}:{})});
    }else{
     if(v('duration')||v('distance'))throw Error('Strength/timed rows cannot also contain cardio fields.');
     if(v('hold')&&v('reps'))throw Error('Enter either actual reps or actual hold seconds, not both.');
     const amount=tracking==='duration'?num(v('hold'),'Hold seconds',{min:1,max:3600}):num(v('reps'),'Reps',{min:1,max:1000,integer:true});
     const weight=num(v('weight'),'Weight (enter 0 for no external load)',{max:2205}),explicit=unit(v('unit'));
     if(explicit&&!['lb','kg'].includes(explicit))throw Error('Use lb or kg for weight.');
     if(explicit&&headerUnit&&explicit!==headerUnit)throw Error('The row’s weight unit conflicts with its weight column header.');
     const chosenUnit=explicit||headerUnit||fallback;
     if(weight>0&&!chosenUnit)throw Error('Specify lb or kg in the row, header, or default-unit selector.');
     const kg=Math.round(weight/(chosenUnit==='lb'?LB:1)*100)/100;
     if(kg>1000||weight>0&&kg===0)throw Error('The weight is outside the supported nonzero load range.');
     const rpe=num(v('rpe'),'Actual RPE',{min:1,max:10,optional:true});
     const prescribedRpe=num(v('prescribedRpe'),'Prescribed RPE',{min:1,max:10,optional:true});
     const ix=num(v('index'),'Set index',{min:1,max:MAX_ROWS,integer:true,optional:true});
     if(ix!=null&&e.indices.includes(ix))throw Error('This lift repeats a set index in the same workout. Use unique set indexes or separate Workout IDs.');
     if(e.indices.length&&((e.indices[0]===null)!==(ix===null)))throw Error('Set indexes must be supplied for every row of a lift or left blank throughout.');
     e.indices.push(ix);
     e.sets.push({[tracking==='duration'?'duration':'reps']:amount,weight:kg,...(rpe==null?{}:{rpe}),...(prescribedRpe==null?{}:{prescribedRpe}),done:true});
     if(rpe==null)missingRpe++;if(prescribedRpe!=null)prescribedRpeSets++;if(!explicit&&!headerUnit&&fallback&&weight>0)defaults++;
    }
    g.exercises.set(key,e);groups.set(gKey,g);performed++;matches.set(label,match?.name||null);
   }catch(error){errors.push('Row '+(i+1)+': '+error.message);}
  }
  if(!performed&&!errors.length)errors.push('No completed workout rows to import.');
  if(errors.length)return {kind:'invalid',errors,performed,skipped};
  const candidates=[...groups.values()].map(g=>({...g,exercises:[...g.exercises.values()].map(({indices,...e})=>{
   if(indices[0]!=null)e.sets=indices.map((id,i)=>({id,set:e.sets[i]})).sort((a,b)=>a.id-b.id).map(row=>row.set);
   return e;
  })}));
  // Targets are context, not part of the performed-work signature. Existing
  // duplicates stay untouched, even if a new sheet adds different targets.
  const result=duplicates(state.workouts,candidates,catalog);
  return {kind:'review',candidates,...result,performed,skipped,defaults,missingRpe,prescribedRpeSets,matches:[...matches],ignored,rpeMeaning:interpretedRpe,
   sameDate:[...new Set(result.novel.filter(w=>(state.workouts||[]).some(x=>x.date===w.date)).map(w=>w.date))]};
 }
 function apply(state,review,{confirmed=false,separateSessions=[],createId,estimate,now=new Date().toISOString()}={}){
  if(!confirmed||review?.kind!=='review')throw Error('Confirm the reviewed completed workouts before importing.');
  if(typeof createId!=='function'||typeof estimate!=='function')throw Error('Workout identifier or PR service is unavailable.');
  const next=clone(state),catalog=next.exerciseCatalog||=[],workouts=next.workouts||=[];
  const fresh=duplicates(workouts,review.candidates,catalog);
  if(JSON.stringify(fresh.novel)!==JSON.stringify(review.novel)||JSON.stringify(fresh.possibleDuplicates)!==JSON.stringify(review.possibleDuplicates))throw Error('Workout history changed. Preview the spreadsheet again.');
  const flagged=new Set(fresh.possibleDuplicates.map(x=>x.index));
  if(!Array.isArray(separateSessions)||separateSessions.some(index=>!Number.isInteger(index)||!flagged.has(index)))throw Error('Review the possible duplicate workouts again.');
  const approved=new Set(separateSessions),accepted=fresh.novel.filter((_,index)=>!flagged.has(index)||approved.has(index));
  const ids=new Set(workouts.map(w=>String(w.id)));
  let batchId=null;
  for(const w of accepted){
   let id;for(let tries=0;tries<25;tries++){const candidate=str(createId());if(candidate&&!ids.has(candidate)){id=candidate;break;}}
   if(!id)throw Error('Could not allocate a unique workout ID.');
   ids.add(id);const entry=clone(w);entry.id=id;entry.createdAt=now;entry.updatedAt=now;
   // Each confirmed import is one distinct batch, even if two saves share a timestamp.
   if(batchId===null)batchId=id;
   entry.historyImport={...entry.historyImport,batchId,importedAt:now};
   for(const e of entry.exercises){
    const match=matchIdentity(catalog,e.name);
    if(match){if(e.exerciseId&&String(e.exerciseId)!==String(match.id))throw Error('A lift mapping changed. Preview again.');e.exerciseId=String(match.id);continue;}
    if(e.exerciseId)throw Error('A lift mapping changed. Preview again.');
    const base=Integrity.stableExerciseId(e.name);let exerciseId=base,suffix=1;
    while(catalog.some(x=>String(x.id)===exerciseId))exerciseId=base+'_'+suffix++;
    catalog.push({id:exerciseId,name:e.name,aliases:[]});e.exerciseId=exerciseId;
   }
   workouts.push(entry);
  }
  if(accepted.length){
   next.workouts=workouts.slice().sort((a,b)=>b.date.localeCompare(a.date));
   next.exerciseCatalog=catalog;
   next.prs=Session.reconcilePRs(next.prs,next.workouts,estimate,createId);
  }
  return {state:next,added:accepted.length,duplicates:review.duplicates.length,possibleDuplicatesSkipped:flagged.size-approved.size};
 }
 const sample='Date,Workout ID,Exercise,Set index,Reps,Weight,Unit,Actual RPE,Prescribed RPE,Status\n2026-11-09,Session A,Competition Bench,1,5,185,lb,8,7.5,Completed\n2026-11-09,Session A,Competition Bench,2,5,185,lb,,7.5,Completed\n';
 return {date,textTable,preview,apply,sample,bareRpeColumns};
});
