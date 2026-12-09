/* Read-only exercise-history retrieval for the offline Coach.
 * Saved exercise identity and corrected workout history are authoritative.
 * Conversation history supplies a topic only; assistant assertions are never evidence.
 */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./decision-readiness'),require('./coach-support'));
 else root.LoadnoteCoachTrainingHistory=factory(root.LoadnoteReadiness,root.LoadnoteCoachSupport);
})(typeof globalThis!=='undefined'?globalThis:this,function(Readiness,Support){
 'use strict';
 const clean=q=>String(q||'').replace(/\s+/g,' ').trim().slice(0,500);
 const normalize=q=>clean(q).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const phrase=(q,label)=>(' '+normalize(q)+' ').includes(' '+normalize(label)+' ');
 const historyQuestion=q=>/\b(last|previous|recent|history|historical|compare|comparison|progress|trend|changed|change|performed|performance|logged|past|sessions?|workouts?|volume)\b|how (?:did|has|have).*\b(go|gone|doing|performed|progress)/i.test(q);
 const follow=q=>/^(what about (it|that|last time|the previous (one|workout|session))|and (last time|previous workout)|how did (it|that) go|compare (those|them)|what about [\w\s-]+)\??$/i.test(q);
 function matches(state,q){
  const entries=(state?.exerciseCatalog||[]).filter(e=>e&&e.id!=null&&typeof e.name==='string'&&e.name.trim());
  return entries.filter(e=>[e.name,...(Array.isArray(e.aliases)?e.aliases:[])].some(name=>name&&phrase(q,name)))
   .filter((e,i,list)=>list.findIndex(x=>String(x.id)===String(e.id))===i)
   .sort((a,b)=>b.name.length-a.name.length);
 }
 function context(state,history){
  // A topic change, medical question or new plan must clear pronoun references.
  for(const item of (Array.isArray(history)?history:[]).slice(-8).reverse()){
   if(item.role!=='user')continue;
   const q=clean(item.content);
   if(Support.health(q))return null;
   const rows=matches(state,q);
   // A named follow-up updates the referent; an unnamed one inherits it.
   if(follow(q)&&rows.length===1)return rows[0];
   if(follow(q))continue;
   if(!historyQuestion(q))return null;
   return rows.length===1?rows[0]:null;
  }
  return null;
 }
 function resolve(state,question,history=[]){
  const q=clean(question);
  if(!q||Support.health(String(question||''))||/\b(build|create|draft|write|generate|schedule|cancel|delete|replace|swap|prescribe)\b.*\b(plan|program|workout|session|exercise)\b/i.test(q))return null;
  const rows=matches(state,q);
  // A fresh, named exercise can start a history query or continue one.
  const prior=context(state,history),continuation=follow(q)&&!!prior;
  if(!historyQuestion(q)&&!continuation)return null;
  if(!rows.length&&!continuation)return null;
  if(rows.length>1){
   const longest=rows[0];
   const others=rows.filter(e=>normalize(e.name)!==normalize(longest.name)&&!phrase(longest.name,e.name));
   if(others.length)return {clarification:'Which exercise should I review: '+rows.slice(0,5).map(e=>e.name).join(', ')+'?',name:null};
  }
  const row=rows[0]||prior;
  if(!row)return null;
  const competing=(state.exerciseCatalog||[]).filter(e=>e.id!=null&&String(e.id)!==String(row.id)&&normalize(e.name)===normalize(row.name));
  if(competing.length)return {clarification:'Multiple saved exercises share the name '+row.name+'. Review their names in Exercises before comparing recorded work.',name:null};
  // Preserve the established powerlifting lift-specific evidence and mapping rules,
  // even if an athlete has not completed competition-lift mapping yet.
  if(/^competition\s/i.test(row.name)||(state.exerciseRoles||[]).some(e=>String(e.exerciseId)===String(row.id)&&e.role==='competition'&&e.competitionLift))return null;
  return {exerciseId:String(row.id),name:row.name,aliases:[row.name,...(row.aliases||[])],follow:continuation};
 }
 const done=set=>set&&!set.skipped&&!set.warmup&&set.type!=='warmup'&&set.done!==false&&set.completed!==false;
 const formatWeight=(kg,unit)=>kg==null||kg===''||!Number.isFinite(Number(kg))||Number(kg)<0?'load not recorded':(Math.round(Number(kg)*(unit==='lb'?2.2046226218:1)*10)/10)+' '+unit;
 function inspect(state,selection,{asOf,unit='kg',withSetEvidence=false}={}){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf||''))throw Error('An explicit analysis date is required.');
  const rows=Readiness.workoutsAt(state,asOf,null,true).workouts,entries=(state.exerciseCatalog||[]);
  const nameOwners=entries.filter(e=>e.id!=null&&(selection.aliases||[]).some(alias=>normalize(e.name)===normalize(alias)||Array.isArray(e.aliases)&&e.aliases.some(a=>normalize(a)===normalize(alias))));
  const unambiguous=nameOwners.every(e=>String(e.id)===selection.exerciseId);
  const records=[];
  for(const w of rows){
   const matches=(w.exercises||[]).filter(e=>e&&e.type!=='cardio'&&e.type!=='practice'&&e.trackBy!=='duration'&&
    (e.exerciseId!=null?String(e.exerciseId)===selection.exerciseId:unambiguous&&selection.aliases.some(n=>normalize(e.name)===normalize(n))));
   if(!matches.length)continue;
   let excluded=0,unmarked=0,confirmed=0;const sets=[];
   for(const ex of matches)for(const set of (ex.sets||[])){
    if(!done(set)){excluded++;continue;}
    const n=Number(set.reps),reps=set.reps!==null&&set.reps!==''&&Number.isInteger(n)&&n>0?n:null;
    const weight=formatWeight(set.weight,unit),rpe=Number(set.rpe),effort=set.rpe!=null&&set.rpe!==''&&Number.isFinite(rpe)&&rpe>=1&&rpe<=10?rpe:null;
    if(reps===null&&weight==='load not recorded'){excluded++;continue;}
    if(set.done===true||set.completed===true)confirmed++;else unmarked++;
    // Extra numerical evidence is opt-in for exact-rep comparisons only.
    // Ordinary history consumers retain their established public shape.
    const weightKg=set.weight!==null&&set.weight!==''&&Number.isFinite(Number(set.weight))&&Number(set.weight)>=0?Number(set.weight):null;
    sets.push(withSetEvidence?{reps,weight,rpe:effort,weightKg,explicitlyCompleted:set.done===true||set.completed===true}:{reps,weight,rpe:effort});
   }
   records.push({date:w.date,sets,confirmed,unmarked,excluded,sessionId:String(w.id)});
  }
  const ordered=records.filter(r=>r.sets.length).slice(-3).reverse();
  return {exercise:selection.name,asOf,unit,sessions:ordered,totalSessions:records.filter(r=>r.sets.length).length};
 }
 function answer(state,question,{asOf,unit='kg',history=[]}={}){
  const selected=resolve(state,question,history);
  if(!selected)return null;
  if(selected.clarification)return {text:selected.clarification,source:'Recorded exercise history · clarification',readOnly:true,evidence:[],intent:{topic:'exercise-history'}};
  let review;try{review=inspect(state,selected,{asOf,unit});}
  catch{return {text:'I could not validate corrected workout history for '+selected.name+'. Check saved workout data and try again; no training adjustment was made.',source:'Recorded exercise history unavailable',readOnly:true,evidence:[],intent:{topic:'exercise-history',movement:selected.name}};}
  const lines=review.sessions.map(r=>{
   const entries=r.sets.slice(0,6).map(s=>(s.reps===null?'reps not recorded':s.reps+' reps')+' × '+s.weight+' · '+(s.rpe==null?'RPE unknown':'RPE '+s.rpe));
   return r.date+': '+r.sets.length+' recorded set(s) ('+r.confirmed+' explicitly completed, '+r.unmarked+' completion not marked). '+entries.join(' / ')+(r.sets.length>6?' / additional sets omitted from summary':'')+(r.excluded?' '+r.excluded+' skipped, warm-up or explicitly incomplete set(s) excluded.':'');
  });
  const message=lines.length?'Last '+lines.length+' recorded workouts for '+review.exercise+' through '+asOf+' ('+unit+'): '+lines.join('; ')+'. ':'No recorded working sets for '+review.exercise+' were found through '+asOf+'. ';
  return {text:message+'These are saved sets, not approved future targets or a verified strength trend. Unmarked completion and missing RPE stay unknown; compare equivalent reps and effort before interpreting changes. No training load was changed.',source:'Recorded exercise history',readOnly:true,
   evidence:[{exercise:review.exercise,asOf,unit,sessions:review.sessions.map(r=>({date:r.date,sets:r.sets.length,confirmed:r.confirmed,completionUnmarked:r.unmarked,excluded:r.excluded}))}],
   intent:{topic:'exercise-history',movement:review.exercise},followUps:['What about the previous workout?']};
 }
 function answerPeriod(state,question,{asOf,unit='kg'}={}){
  const q=clean(question);
  const window=q.match(/\b(?:last|past|previous)\s+(\d{1,3})\s+weeks?\b/i);
  if(!window||!/\b(?:summari[sz]e|summary|review|history|training|logged|workouts?|progress|sets?|how did|compare)\b/i.test(q)||Support.health(q)||!/^\d{4}-\d{2}-\d{2}$/.test(asOf||'')||
     /\b(?:should i|(?:build|create|draft|write|generate|schedule|cancel|delete|replace|swap|prescribe)\b.*\b(?:plan|program|workout|session|exercise))\b/i.test(q))return null;
  const weeks=Number(window[1]),reply=(text,evidence=[])=>({text,source:'Recorded training · date-range review',readOnly:true,evidence,intent:{topic:'training-history-period'}});
  if(weeks<1||weeks>52)return reply('Choose a history window between 1 and 52 weeks.');
  const end=new Date(asOf+'T12:00:00Z');if(!Number.isFinite(end.getTime()))return null;
  const start=new Date(end.getTime()-(weeks*7-1)*86400000).toISOString().slice(0,10);
  const named=matches(state,q).filter((row,_,all)=>!all.some(other=>other!==row&&normalize(other.name)!==normalize(row.name)&&phrase(other.name,row.name)));
  if(!named.length&&(/\b(?:squat|bench|deadlift)\b/i.test(q)||/\bhow did my (?!training\b|workouts?\b|history\b)/i.test(q)))return reply('Use the exact saved exercise name for a 1-to-52-week lift review. I will not substitute a different lift.');
  if(named.length>3)return reply('Name up to three exact saved lifts, or ask for a whole-log training summary.');
  if(named.some(row=>(state.exerciseCatalog||[]).some(other=>String(other.id)!==String(row.id)&&normalize(other.name)===normalize(row.name))))return reply('Multiple saved exercises share a name in this request. Confirm the exercise identity before comparing.');
  const workouts=Readiness.workoutsAt(state,asOf,null,true).workouts.filter(w=>w.date>=start);
  function review(selection){
   const ids=new Set(),dates=new Set(),rows=[];let skipped=0,imported=0;
   const aliases=selection?[selection.name,...(selection.aliases||[])].map(normalize):[];
   const canUseAliases=selection&&!(state.exerciseCatalog||[]).some(other=>String(other.id)!==String(selection.id)&&[other.name,...(other.aliases||[])].some(alias=>aliases.includes(normalize(alias))));
   for(const w of workouts)for(const e of w.exercises||[]){
    if(e.type==='cardio'||e.type==='practice'||e.trackBy==='duration')continue;
    if(selection&&(e.exerciseId!=null?String(e.exerciseId)!==String(selection.id):!canUseAliases||!aliases.includes(normalize(e.name))))continue;
    for(const s of e.sets||[]){
     const reps=Number(s.reps),kg=Number(s.weight),effort=Number(s.rpe);
     if(!done(s)||!Number.isInteger(reps)||reps<1||s.weight==null||s.weight===''||!Number.isFinite(kg)||kg<0){skipped++;continue;}
     if(w.historyImport?.kind==='spreadsheet'&&!ids.has(w.id))imported++;
     ids.add(w.id);dates.add(w.date);
     rows.push({date:w.date,reps,kg,rpe:s.rpe!=null&&s.rpe!==''&&effort>=1&&effort<=10?effort:null,confirmed:s.done===true||s.completed===true});
    }
   }
   const day=[...dates],rpeRows=rows.filter(s=>s.rpe!==null);
   const earliest=new Map();let pair=null;
   if(selection)for(const row of rpeRows)if(row.confirmed&&row.kg>0){
    const key=row.reps+':'+row.rpe,first=earliest.get(key);
    if(!first)earliest.set(key,row);
    else if(first.date!==row.date&&(!pair||row.date>pair[1].date||row.date===pair[1].date&&first.date<pair[0].date))pair=[first,row];
   }
   return {name:selection?.name||'All recorded strength work',sessions:ids.size,imported,first:day[0]||null,last:day.at(-1)||null,sets:rows.length,rpeSets:rpeRows.length,unmarked:rows.filter(x=>!x.confirmed).length,skipped,pair};
  }
  const detail=(named.length?named:[null]).map(review),shownUnit=unit==='lb'?'lb':'kg';
  const lines=detail.map(d=>{
   if(!d.sessions)return d.name+': no matching recorded strength sets in this window.';
   const summary=d.name+': '+d.sessions+' workout(s), '+d.sets+' recorded strength set(s), '+d.rpeSets+' with RPE ('+(d.sets-d.rpeSets)+' missing), '+d.imported+' spreadsheet workout(s). Recorded dates: '+d.first+' through '+d.last+'.'+(d.unmarked?' '+d.unmarked+' set(s) had no explicit completion mark.':'');
   if(d.pair){const [a,b]=d.pair;return summary+' Same reps and logged RPE example: '+a.date+' '+formatWeight(a.kg,shownUnit)+' → '+b.date+' '+formatWeight(b.kg,shownUnit)+' ('+a.reps+' reps @ RPE '+a.rpe+').';}
   return summary+(named.length?' No explicitly completed, positive-load pair matched both reps and logged RPE on different days.':'');
  });
  return reply('Last '+weeks+' weeks ('+start+' through '+asOf+'). '+lines.join(' ')+' This summarizes recorded work only; missing history is not proof of inactivity, and logged comparisons are not a tested max or a new training target.',[{weeks,start,asOf,exercises:detail}]);
 }
 return {resolve,inspect,answer,answerPeriod};
});
