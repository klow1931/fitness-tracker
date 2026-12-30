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
 // Prefer a literal, specific saved movement over generic competition-lift
 // words. A longest matched PHRASE (including aliases), not the longest
 // catalog label, wins only when the shorter phrase is wholly nested in it.
 // Two identities with the same alias remain ambiguous.
 function exactNamed(state,q){
  const hits=(state.exerciseCatalog||[]).filter(e=>e?.id!=null&&e.name).flatMap(e=>[e.name,...(Array.isArray(e.aliases)?e.aliases:[])].filter(n=>n&&phrase(q,n)).map(n=>({row:e,label:normalize(n)})));
  const distinct=hits.filter(h=>!hits.some(other=>other.label!==h.label&&phrase(other.label,h.label)));
  return [...new Map(distinct.map(h=>[String(h.row.id),h])).values()];
 }
 const namedLiftLabel=name=>/\b(?:squat|bench|deadlift|rdl|press)\b/i.test(name)&&name.split(' ').length>1;
 const exactHistoryQuestion=q=>historyQuestion(q)&&!/\b(?:volume|tonnage|workload|training max|1rm|one.rep max|estimated capacity|readiness|approved|should i|can i|do i|add weight|increase|decrease|reduce|prescri(?:be|ption)|build|create|draft|write|generate|schedule|cancel|delete|replace|swap)\b/i.test(q);
 const exactFollow=q=>/^(?:what about (?:it|that|last time|the previous (?:one|workout|session))|and (?:last time|previous workout)|how did (?:it|that) go|compare (?:those|them))\??$/i.test(q);
 const variantRequest=q=>/\brdl\b|\b(?:conventional|sumo|romanian|close[- ]grip|wide[- ]grip|paused?|tempo|spoto|larsen|incline|decline|front|safety[- ]bar|box|dumbbell|deficit)\b(?:[\s:()-]+[\p{L}\d.]+){0,3}[\s:()-]+(?:squat|bench|deadlift|press)\b|\bblock[- ](?:press|deadlift|squat)\b/iu.test(q);
 function resolveExact(state,question,history=[]){
  const q=clean(question);
  if(!q||Support.health(String(question||'')))return null;
  let asked=q,hits=exactNamed(state,q);
  if(exactFollow(q)&&!hits.length){
   const prior=(Array.isArray(history)?history:[]).filter(h=>h.role==='user').slice(-8).reverse().find(h=>!exactFollow(clean(h.content)));
   if(!prior||Support.health(prior.content)||!exactHistoryQuestion(clean(prior.content)))return null;
   asked=clean(prior.content);hits=exactNamed(state,asked);
  }else if(!exactHistoryQuestion(q))return null;
  // Ordinary short lift labels retain the confirmed competition mapping
  // path. Specific named variants get a read-only history, never a mapping.
  const specific=hits.filter(h=>namedLiftLabel(h.label));
  if(!specific.length){
   if(variantRequest(asked))return {clarification:'Name the exact saved exercise for this variation. I will not substitute a different lift or its competition mapping.'};
   return null;
  }
  if(hits.length!==1)return {clarification:'Which exact exercise should I review: '+hits.slice(0,5).map(h=>h.row.name).join(', ')+'?'};
  const row=specific[0].row;
  const duplicates=(state.exerciseCatalog||[]).filter(e=>e.id!=null&&String(e.id)!==String(row.id)&&normalize(e.name)===normalize(row.name));
  if(duplicates.length)return {clarification:'Multiple saved exercises share the name '+row.name+'. Review their names in Exercises before comparing recorded work.'};
  return {exerciseId:String(row.id),name:row.name,aliases:[row.name,...(row.aliases||[])],follow:exactFollow(q)};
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
 // Links are exact references to the same records represented in the reply.
 function navigationActions(sessions){
  const rows=sessions.slice(0,3).filter(r=>r.sessionId&&r.sessionId!=='undefined'&&r.sessionId!=='null');
  return rows.map((r,i)=>({kind:'history-record',label:'Review saved workout · '+r.date+
   (rows.filter(other=>other.date===r.date).length>1?' · record '+(i+1):''),workoutId:r.sessionId,date:r.date}));
 }
 function answer(state,question,{asOf,unit='kg',history=[],exact=false}={}){
  const selected=exact?resolveExact(state,question,history):resolve(state,question,history);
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
   intent:{topic:'exercise-history',movement:review.exercise},actions:navigationActions(review.sessions),followUps:['What about the previous workout?']};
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
  const namedHits=exactNamed(state,q),named=namedHits.map(h=>h.row);
  if(variantRequest(q)&&!namedHits.some(h=>namedLiftLabel(h.label)))return reply('Use the exact saved exercise name for that variation. I will not substitute a competition lift.');
  if(!named.length&&(/\b(?:squat|bench|deadlift)\b/i.test(q)||/\bhow did my (?!training\b|workouts?\b|history\b)/i.test(q)))return reply('Use the exact saved exercise name for a 1-to-52-week lift review. I will not substitute a different lift.');
  if(named.length>3)return reply('Name up to three exact saved lifts, or ask for a whole-log training summary.');
  if(namedHits.some((h,i)=>namedHits.some((other,j)=>j!==i&&other.label===h.label))||named.some(row=>(state.exerciseCatalog||[]).some(other=>String(other.id)!==String(row.id)&&normalize(other.name)===normalize(row.name))))return reply('Multiple saved exercises share a name in this request. Confirm the exercise identity before comparing.');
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
   return {name:selection?.name||'All recorded strength work',sessions:ids.size,imported,first:day[0]||null,last:day.at(-1)||null,sets:rows.length,rpeSets:rpeRows.length,confirmedTally:stats(rows.filter(x=>x.confirmed).map(x=>({...x,weight:x.kg}))),unmarked:rows.filter(x=>!x.confirmed).length,skipped,pair};
  }
  const detail=(named.length?named:[null]).map(review),shownUnit=unit==='lb'?'lb':'kg';
  const lines=detail.map(d=>{
   if(!d.sessions)return d.name+': no matching recorded strength sets in this window.';
   const summary=d.name+': '+d.sessions+' workout(s), '+d.sets+' recorded strength set(s), '+d.rpeSets+' with RPE ('+(d.sets-d.rpeSets)+' missing), '+d.imported+' spreadsheet workout(s). Recorded dates: '+d.first+' through '+d.last+'.'+(d.unmarked?' '+d.unmarked+' set(s) had no explicit completion mark.':'');
   const tally=d.confirmedTally, loads=' Confirmed work: '+tally.sets+' sets, '+tally.reps+' reps'+(tally.weightedSets?', '+formatWeight(tally.volumeKg,shownUnit)+' load × reps':', no loaded tonnage recorded')+'.';
   if(d.pair){const [a,b]=d.pair;return summary+loads+' Same reps and logged RPE example: '+a.date+' '+formatWeight(a.kg,shownUnit)+' → '+b.date+' '+formatWeight(b.kg,shownUnit)+' ('+a.reps+' reps @ RPE '+a.rpe+').';}
   return summary+loads+(named.length?' No explicitly completed, positive-load pair matched both reps and logged RPE on different days.':'');
  });
  return reply('Last '+weeks+' weeks ('+start+' through '+asOf+'). '+lines.join(' ')+' This summarizes recorded work only; missing history is not proof of inactivity, and logged comparisons are not a tested max or a new training target.',[{weeks,start,asOf,exercises:detail}]);
 }
 // Tonnage is the sum of entered external load × performed reps, not a
 // measure of exertion. Storage is kg even when the source used pounds.
 const shift=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 const validDay=day=>/^\d{4}-\d{2}-\d{2}$/.test(day||'')&&Number.isFinite(Date.parse(day))&&shift(day,0)===day;
 const liftNames=['squat','bench','deadlift'];
 const volumeWord=/\b(volume|tonnage|workload|sets and reps|sets reps|working sets per week|how many sets)\b/i;
 const progressWord=/\b(improv\w*|progress\w*|moving forward|getting stronger|flatlin\w*|stagnat\w*|stall\w*|plateau\w*|how did)\b/i;
 const importedWord=/\b(import(?:ed)? (?:training |workout )?(?:block|history|program|workouts?)|(?:block|history|program|workouts?) i imported|(?:last|latest) (?:screenshot|import))\b/i;
 const followUp=q=>/^(?:what about|and (?:what about )?)\s*(?:my\s+)?([\w -]+)\??[.!]?$/i.exec(q);
 function scopedRequest(question,history){
  const q=clean(question), turns=(history||[]).filter(h=>h.role==='user').slice(-8).map(h=>clean(h.content));
  const explicit=(s)=>(volumeWord.test(s)||/\b(?:add|cut|reduce|increase|keep)\b.{0,50}\bsets\b/i.test(s))&&(/\b(my|our|logged|recorded|squat|bench|deadlift|accessor\w*|last|past|weekly|review)\b/i.test(s))&&
   !(/^(?:what (?:is|are|does)|define|explain)\b/i.test(s)&&!/\b(?:my|our|logged|recorded)\b/i.test(s));
  const anchor=s=>explicit(s)||importedWord.test(s)&&progressWord.test(s)||
    /\bthat block\b/i.test(s)&&progressWord.test(s)&&turns.some(t=>importedWord.test(t));
  const f=followUp(q);
  if(f&&!anchor(q)){
   for(let i=turns.length-1;i>=0;i--){
    if(Support.health(turns[i]))break;
    if(anchor(turns[i]))return {q:turns[i],focus:f[1].trim(),imported:importedWord.test(turns[i])||/\bthat block\b/i.test(turns[i]),volume:explicit(turns[i]),follow:true};
    if(!followUp(turns[i]))break;
   }
  }
  if(!anchor(q))return null;
  return {q,focus:q,imported:importedWord.test(q)||/\bthat block\b/i.test(q),volume:explicit(q)};
 }
 const stats=rows=>({
  sets:rows.length,reps:rows.reduce((n,r)=>n+(r.reps??0),0),
  unknownReps:rows.filter(r=>r.reps===null).length,
  volumeKg:rows.reduce((n,r)=>n+(r.weight>0&&r.reps!=null?r.weight*r.reps:0),0),
  weightedSets:rows.filter(r=>r.weight>0&&r.reps!=null).length,
  rpeSets:rows.filter(r=>r.rpe!==null).length
 });
 function volumeDirection(earlier,recent,startRecent){
  const leg=(rows,end)=>rows.filter(r=>r.date<end);
  const earlySplit=earlier.length?shift(startRecent,-7):startRecent;
  const lateSplit=shift(startRecent,7);
  const weekly=[leg(earlier,earlySplit),earlier.filter(r=>r.date>=earlySplit),leg(recent,lateSplit),recent.filter(r=>r.date>=lateSplit)];
  if(weekly.some(rows=>!rows.some(r=>r.rpe!==null&&r.weight>0&&r.reps!==null))||
    recent.some(r=>r.rpe===null||r.reps===null||r.weight===null)){
   return {direction:'insufficient',reason:'Need comparable work with actual RPE in each of four completed weeks and complete recent set evidence. Missing history is not zero.'};
  }
  const compare=(rows,predicate)=>new Set(rows.filter(predicate).map(r=>r.date)).size;
  const comparable=r=>r.weight>0&&r.reps!==null&&r.rpe!==null;
  const matches=(r,p)=>earlier.some(a=>comparable(a)&&a.reps===r.reps&&p(a,r));
  const sameLoad=(a,b)=>Math.abs(a.weight-b.weight)<=0.5;
  const higherEffortRows=recent.filter(r=>comparable(r)&&matches(r,(a,b)=>sameLoad(a,b)&&b.rpe-a.rpe>=1)&&
    !matches(r,(a,b)=>sameLoad(a,b)&&b.rpe-a.rpe<1));
  const improvedRows=recent.filter(r=>comparable(r)&&matches(r,(a,b)=>b.rpe===a.rpe&&b.weight>a.weight+0.5)&&
    !matches(r,(a,b)=>b.rpe===a.rpe&&b.weight<a.weight-0.5));
  const harder=compare(higherEffortRows,()=>true),improved=compare(improvedRows,()=>true);
  const ref=rows=>({sessionId:rows.at(-1).workoutId,date:rows.at(-1).date});
  const comparableDays=compare(recent,r=>comparable(r)&&matches(r,(a,b)=>sameLoad(a,b)&&Math.abs(a.rpe-b.rpe)<=0.5));
  if(harder>=2&&recent.length>=earlier.length&&!improved)return {direction:'reduce',signal:'higher-effort',reference:ref(higherEffortRows),reason:'On multiple recent days, the same load and reps took at least one more RPE point and set count did not fall. Review removing a small amount of work if this was not a planned hard week.'};
  if(improved>=2&&!harder)return {direction:'hold',signal:'matched-progress',reference:ref(improvedRows),reason:'Load improved at the same reps and logged RPE on multiple days. The current workload is producing progress; no case to add sets yet.'};
  if(comparableDays>=2&&recent.length===earlier.length&&!harder&&!improved&&recent.every(r=>r.rpe<=7.5)&&
     weekly.every(rows=>rows.length===weekly[0].length)&&new Set(recent.map(r=>r.date)).size===new Set(earlier.map(r=>r.date)).size)
   return {direction:'increase',signal:'steady-low-effort',reason:'Set count and matched work were steady, with all recent sets at RPE 7.5 or lower. If recovery is good and the current phase calls for more work, trial one extra set, then reassess.'};
  if(comparableDays>=2&&!harder&&!improved&&recent.length>=earlier.length)return {direction:'hold',signal:'steady',reason:'Matched work and effort were broadly steady, without clear evidence to add or cut sets.'};
  return {direction:'insufficient',reason:'The logged efforts, loads or set counts do not give a consistent signal. Keep the plan unchanged until you can compare similar sessions.'};
 }
 // Reuse the same saved recovery and phase evidence as continuity guidance.
 // Reports are not measured readiness and cannot authorize a training change.
 function volumeReviewContext(state,{asOf,weekStart=0}){
  const continuity=typeof module==='object'&&module.exports?require('./training-continuity'):globalThis.LoadnoteTrainingContinuity;
  const lifecycle=typeof module==='object'&&module.exports?require('./program-lifecycle'):globalThis.LoadnoteProgramLifecycle;
  let phase=null,ambiguous=false,protectedPhase=false;
  try{
   const selected=lifecycle.select(state,asOf);
   ambiguous=selected.status==='ambiguous';
   if(selected.selection==='active'){
    const p=selected.program,progress=lifecycle.progress(p,asOf);
    phase={name:p.name,label:progress.phaseLabel};
    protectedPhase=p.kind==='meet-cycle'||['deload','peaking','taper'].includes(progress.phase);
   }
   const report=continuity.conversation(state,{asOf,weekStartsOn:weekStart});
   const evidence=continuity.priorityEvidence(state,report,{phaseProtected:protectedPhase,ambiguous});
   const c=evidence.checkIn;
   const recovery=evidence.concern?'concern':c&&c.sleep==='adequate'&&c.soreness==='usual'&&c.fatigue==='usual'?'reported':'unknown';
   return {recovery,checkIn:c,fatigueReports:evidence.recent.fatigueReports.length,phase,protectedPhase,ambiguous};
  }catch{return {recovery:'unknown',checkIn:null,fatigueReports:0,phase:null,protectedPhase:false,ambiguous:true};}
 }
 function guardedDirection(candidate,unmarked,context){
  if(!candidate||candidate.direction==='insufficient')return candidate;
  const reasons=[];
  if(unmarked)reasons.push(unmarked+' set entries have unmarked completion; comparable completed work is not established.');
  if(context.recovery==='concern')reasons.push('Recent recovery reports flag poor sleep, soreness or fatigue; review the check-in before changing volume.');
  if(context.protectedPhase||context.ambiguous)reasons.push('Preserve the reviewed phase and event timeline; resolve program context before changing volume.');
  if(candidate.direction==='increase'&&context.recovery==='unknown')reasons.push('Recovery is unknown; a low RPE is not proof of recovery.');
  if(candidate.direction==='increase'&&!context.phase&&!context.ambiguous)reasons.push('No single current reviewed phase is established.');
  if(reasons.length)return {direction:'review',signal:candidate.signal||null,reason:reasons.join(' ')+' Keep the reviewed plan unchanged until the evidence is resolved.'};
  return candidate;
 }
 function answerVolume(state,question,{asOf,unit='kg',history=[],weekStart=globalThis.LoadnoteWeekStart?.get?.()??0,includeAllMovements=false}={}){
  const request=scopedRequest(question,history);
  if(!request||!validDay(asOf)||Support.health(question)||/\b(?:save|apply|rewrite|delete|schedule|replace)\b/i.test(question))return null;
  const result=(text,evidence=[],followUps=[],actions=[])=>({text,source:'Offline Coach · logged training volume and progress',readOnly:true,exactLoggedVolume:true,
   evidence,intent:{topic:request.volume?'logged-volume':'imported-progress'},followUps,actions});
  const catalog=state.exerciseCatalog||[], mappings=Readiness.list(state.exerciseRoles||[]);
  let workouts=Readiness.workoutsAt(state,asOf,null,true).workouts;
  let ranges,title;
  const specified=request.q.match(/\b(?:last|past|previous)\s+(\d{1,3})\s+weeks?\b/i);
  const requestedWeeks=specified?Number(specified[1]):null;
  if(requestedWeeks!==null&&(requestedWeeks<1||requestedWeeks>52))return result('Choose a volume window between 1 and 52 completed training weeks.');
  const historical=request.imported||(requestedWeeks!==null&&requestedWeeks!==4);
  const todayIndex=(new Date(asOf+'T12:00:00Z').getUTCDay()+6)%7;
  const current=shift(asOf,-((todayIndex-(Number.isInteger(weekStart)&&weekStart>=0&&weekStart<7?weekStart:0)+7)%7));
  if(request.imported){
   const imported=workouts.filter(w=>w.historyImport?.kind==='spreadsheet'&&Number.isFinite(Date.parse(w.createdAt)));
   const batch=imported.map(w=>w.createdAt).sort().at(-1);
   if(!batch)return result('No dated import batch was found. Save completed workouts from the import preview, then ask about your imported block.');
   workouts=imported.filter(w=>w.createdAt===batch);
   ranges=[workouts[0].date,workouts.at(-1).date];
   title='Latest saved import ('+ranges.join(' to ')+'). Only workouts in this import batch are counted.';
  }else if(historical){
   ranges=[shift(current,-7*requestedWeeks),shift(current,-1)];
   title='Last '+requestedWeeks+' completed training weeks ('+ranges.join(' to ')+').';
  }else{
   ranges=[shift(current,-28),shift(current,-15),shift(current,-14),shift(current,-1)];
   title='Completed training weeks: '+ranges[0]+' to '+ranges[1]+' vs. '+ranges[2]+' to '+ranges[3]+'. The current partial week is excluded.';
  }
  const keyOf=e=>e?.id!=null?String(e.id):null;
  const namedHits=exactNamed(state,request.focus),named=namedHits.map(h=>h.row);
  if(variantRequest(request.focus)&&!namedHits.some(h=>namedLiftLabel(h.label)))return result(title+' Use the exact saved exercise name for that variation. I will not substitute a competition lift.');
  if(namedHits.some((h,i)=>namedHits.some((other,j)=>j!==i&&other.label===h.label)))return result(title+' Multiple saved identities share this exercise name or alias. Confirm which exercise to review.');
  const groups=new Map();
  const roleById=new Map(mappings.map(r=>[String(r.exerciseId),r]));
  const eligible=w=>w.date>=ranges[0]&&w.date<=ranges.at(-1);
  for(const w of workouts.filter(eligible))for(const e of w.exercises||[]){
   if(!e||['cardio','practice'].includes(e.type)||e.trackBy==='duration')continue;
   const owners=catalog.filter(c=>[c.name,...(c.aliases||[])].some(n=>normalize(n)===normalize(e.name)));
   const id=e.exerciseId!=null?String(e.exerciseId):owners.length===1?keyOf(owners[0]):null;
   const name=catalog.find(c=>keyOf(c)===id)?.name||clean(e.name);
   if(!name)continue;
   const key=id?'id:'+id:'label:'+normalize(name),role=roleById.get(id);
   const suggested=Readiness.suggestion(name);
   const group=groups.get(key)||{id,name,role:role||suggested,mapped:!!role,ambiguous:id===null&&owners.length>1,rows:[],unmarked:0};
   for(const s of e.sets||[]){
    if(!done(s))continue;
    const numeric=(v)=>v==null||v===''||typeof v==='boolean'||!Number.isFinite(Number(v))?null:Number(v);
    const reps=numeric(s.reps),weight=numeric(s.weight),rpe=numeric(s.rpe);
    if(reps===null&&weight===null)continue;
    const confirmed=s.done===true||s.completed===true;if(!confirmed)group.unmarked++;
    group.rows.push({date:w.date,workoutId:String(w.id),confirmed,reps:Number.isInteger(reps)&&reps>0?reps:null,weight:weight!==null&&weight>=0?weight:null,rpe:rpe!==null&&rpe>=1&&rpe<=10?rpe:null});
   }
   groups.set(key,group);
  }
  const entries=[...groups.values()], access=entries.filter(e=>!e.ambiguous&&(!e.role||['supplemental','assistance','isolation-rehab'].includes(e.role.role)));
  const specificLifts=liftNames.filter(l=>new RegExp('\\b'+l+'\\b','i').test(request.focus));
  const accessories=/\baccessor\w*\b/i.test(request.focus),scopeAll=request.volume&&!accessories&&!specificLifts.length&&!named.length;
  const selected=[];
  if(!named.length&&specificLifts.length&&/\b(?:front|pause[d]?|incline|decline|sumo|conventional|romanian|dumbbell|safety bar|close grip|box)\b/i.test(request.focus))
   return result(title+' Use the exact saved exercise name for that variation. I will not substitute a competition lift.');
  if(named.length)for(const n of named){
   const entry=entries.find(e=>e.id===keyOf(n));
   if(entry)selected.push(entry);
   else selected.push({name:n.name,rows:[],unmarked:0});
  }
  const main=scopeAll?liftNames:specificLifts.filter(l=>!named.some(n=>phrase(n.name,l)));
  for(const lift of main){
   const mapped=mappings.filter(r=>r.role==='competition'&&r.competitionLift===lift);
   const candidates=entries.filter(e=>!e.ambiguous&&e.role?.role==='competition'&&e.role.competitionLift===lift&&
    (mapped.length?mapped.some(m=>String(m.exerciseId)===e.id):!e.mapped));
   if(mapped.length>1||candidates.length>1)selected.push({name:lift,rows:[],unmarked:0,clarify:'Multiple distinct exercises matched. Name the exact lift or confirm its competition mapping.'});
   else selected.push(candidates[0]||{name:lift,rows:[],unmarked:0});
  }
  if(accessories||scopeAll){
   selected.push({name:'All accessory work',aggregate:true,rows:access.flatMap(e=>e.rows),unmarked:access.reduce((n,e)=>n+e.unmarked,0)});
   selected.push(...access.filter(e=>!selected.includes(e)).sort((a,b)=>b.rows.length-a.rows.length||a.name.localeCompare(b.name)).slice(0,10));
  }
  if(scopeAll){
   const variations=entries.filter(e=>e.role?.role==='close-variation');
   if(variations.length)selected.push({name:'Close lift variations (separate)',aggregate:true,rows:variations.flatMap(e=>e.rows),unmarked:variations.reduce((n,e)=>n+e.unmarked,0)});
  }
  if(includeAllMovements)selected.push(...entries.filter(e=>!e.ambiguous&&!selected.includes(e)));
  if(!selected.length)return result(title+' Name the exercise you want to review, or ask for squat, bench, deadlift or accessory volume.');
  const shownUnit=unit==='lb'?'lb':'kg',fmt=x=>Number((x*(shownUnit==='lb'?2.2046226218:1)).toFixed(1)).toLocaleString('en-US')+' '+shownUnit;
  const tally=s=>s.sets+' sets / '+s.reps+(s.unknownReps?' known':'')+' reps / '+(s.weightedSets?fmt(s.volumeKg)+' load × reps':'no loaded tonnage recorded')+
   (s.sets-s.weightedSets?' ('+(s.sets-s.weightedSets)+' sets without calculable external tonnage)':'');
  const lines=[title],evidence=[],reviewContext=historical?null:volumeReviewContext(state,{asOf,weekStart});
  for(const e of [...new Set(selected)]){
   if(e.clarify||!e.rows.length){
    lines.push(e.name+': '+(e.clarify||'No confirmed working sets in this window.' )+(e.unmarked?' '+e.unmarked+' saved set(s) did not retain a completion flag.':''));
    continue;
   }
   const total=stats(e.rows);
   const unknown=e.rows.length-total.rpeSets, note=(unknown?' '+unknown+' set(s) missing actual RPE.':'')+(e.unmarked?' '+e.unmarked+' saved set(s) did not retain a completion flag.':'');
   if(historical){
    let matched=null,sameReps=null;
    if(!e.aggregate){
     const byRep=new Map(),byEffort=new Map();
     for(const row of e.rows)if(row.weight>0&&row.reps!==null){
      const earlier=byRep.get(row.reps);
      if(earlier&&earlier.date<row.date)sameReps=[earlier,row];
      else if(!earlier)byRep.set(row.reps,row);
      if(row.rpe!==null){
       const key=row.reps+':'+row.rpe, first=byEffort.get(key);
       if(first&&first.date<row.date&&(!matched||row.date>=matched[1].date))matched=[first,row];
       else if(!first)byEffort.set(key,row);
      }
     }
    }
    const pair=matched||sameReps;
    lines.push(e.name+': '+tally(total)+'.'+note+(pair?' '+pair[0].date+' '+fmt(pair[0].weight)+' → '+pair[1].date+' '+fmt(pair[1].weight)+' for '+pair[0].reps+' reps'+
      (matched?' at the same logged RPE '+pair[0].rpe+'. '+(pair[1].weight>pair[0].weight?'Logged performance improved in this comparison.':'This comparison does not show a heavier load.'):'; effort did not match or was missing, so no like-for-like trend is established.'):' No like-for-like performance pair in this window.'));
    evidence.push({name:e.name,total,matched,sameReps});
   }else{
    const earlier=e.rows.filter(r=>r.date<ranges[2]),recent=e.rows.filter(r=>r.date>=ranges[2]);
    const prior=stats(earlier),latest=stats(recent);
    const candidate=e.aggregate?null:volumeDirection(earlier,recent,ranges[2]);
    const decision=guardedDirection(candidate,e.unmarked,reviewContext);
    lines.push(e.name+': '+tally(prior)+' → '+tally(latest)+'.'+note+
      (decision?' '+({reduce:'Consider reducing',hold:'Keep the same',increase:'Consider increasing',insufficient:'Not enough evidence',review:'Review before changing volume'}[decision.direction])+': '+decision.reason:' Decide per exercise, not from the combined tonnage.'));
    const refs=[...new Map(e.rows.map(r=>[r.workoutId,{sessionId:r.workoutId,date:r.date}])).values()].reverse();
    evidence.push({name:e.name,prior,latest,decision,unmarked:e.unmarked,aggregate:!!e.aggregate,refs:refs.slice(0,3)});
   }
  }
  if(reviewContext?.checkIn){const c=reviewContext.checkIn;lines.push('Saved check-in '+c.date+': sleep '+c.sleep+', soreness '+c.soreness+', fatigue '+c.fatigue+'. These are reported observations, not a measured recovery score.');}
  if(reviewContext?.fatigueReports)lines.push('Recent logs include '+reviewContext.fatigueReports+' reported fatigue deviation(s).');
  if(access.length>10&&(accessories||scopeAll))lines.push('Accessory total includes all '+access.length+' exercises; the ten with most logged sets are listed. Ask by exercise name for the rest.');
  if(entries.some(e=>e.ambiguous))lines.push('Ambiguous exercise names were excluded; resolve them in Exercises.');
  lines.push(historical?'This is a historical comparison, not a current volume recommendation. No workout or program changed.':'Recommendations use logged sets, comparable work and actual effort, not tonnage alone. Check recovery and planned deloads, tapers or peaks before adjusting. No workout or program changed.');
  const actions=[];
  if(reviewContext?.recovery==='concern'||evidence.some(e=>e.decision?.direction==='review'&&e.decision.signal==='steady-low-effort'&&reviewContext?.recovery==='unknown'))actions.push({kind:'check-in',label:'Review recovery check-in'});
  if(reviewContext?.protectedPhase||reviewContext?.ambiguous)actions.push({kind:'programming',label:'Review training plan'});
  if(!historical&&evidence.length===1)actions.push(...navigationActions(evidence[0].refs||[]).slice(0,Math.max(0,4-actions.length)));
  return result(lines.join('\n\n'),[{ranges,unit:shownUnit,exercises:evidence,...(reviewContext?{reviewContext}:{})}],request.imported?['What about bench?','What about deadlift?']:['What about accessories?','What about squat?'],actions);
 }
 function insight(state,{asOf,unit='kg',weekStart=globalThis.LoadnoteWeekStart?.get?.()??0}={}){
  if(!validDay(asOf)||!(state.workouts||[]).some(w=>w.date<=asOf))return null;
  const result=answerVolume(state,'Review my weekly training volume',{asOf,unit,weekStart,includeAllMovements:true});
  const data=result?.evidence?.[0];if(!data?.reviewContext)return null;
  const ctx=data.reviewContext,rows=data.exercises.filter(e=>!e.aggregate&&e.prior&&e.latest&&e.latest.sets>0);
  const score=e=>e.decision?.direction==='review'&&e.decision.signal?0:e.decision?.signal==='matched-progress'?1:e.decision?.signal==='higher-effort'?2:e.decision?.signal==='steady-low-effort'?3:4;
  const row=rows.slice().sort((a,b)=>score(a)-score(b)||b.latest.sets-a.latest.sets||a.name.localeCompare(b.name))[0];
  if(!row&&ctx.recovery!=='concern')return null;
  const dates=data.ranges[0]+'–'+data.ranges[1]+' vs '+data.ranges[2]+'–'+data.ranges[3]+' (completed weeks)';
  const fmt=x=>Number((x*(data.unit==='lb'?2.2046226218:1)).toFixed(1)).toLocaleString('en-US');
  const totals=row?row.name+': '+row.prior.sets+' → '+row.latest.sets+' recorded sets, '+row.prior.reps+' → '+row.latest.reps+' recorded reps'+(row.prior.unknownReps||row.latest.unknownReps?' (some reps unknown)':'')+', '+(row.prior.weightedSets&&row.latest.weightedSets?fmt(row.prior.volumeKg)+' → '+fmt(row.latest.volumeKg)+' '+data.unit+' load × reps':'external tonnage not comparable')+'. ':'';
  let title,reason,action;
  if(ctx.recovery==='concern'){
   title='Review recovery before changing training';reason='Recent saved recovery reports flag a concern. '+(row?.unmarked?row.unmarked+' set entries lack completion confirmation. ':'')+'Do not add work on the basis of tonnage or RPE alone.';action={kind:'check-in',label:'Review recovery check-in'};
  }else if(ctx.protectedPhase||ctx.ambiguous){
   title='Keep the reviewed phase intact';reason='Review program context and preserve planned recovery and any event timeline.';action={kind:'programming',label:'Review training plan'};
  }else if(row?.unmarked){
   title='Confirm recorded training evidence';reason=row.unmarked+' set entries have unmarked completion. Review the actual saved work before interpreting progress or changing volume.';action=navigationActions(row.refs)[0];
  }else if(row?.decision?.signal==='matched-progress'){
   title='Comparable logged progress';reason='Multiple comparable days show more load at the same reps and recorded RPE. This is observed progress, not proof of readiness.';action=navigationActions(row.decision.reference?[row.decision.reference]:row.refs)[0];
  }else if(row?.decision?.signal==='higher-effort'){
   title='Review effort and workload';reason='The same load and reps required more reported effort on multiple days; review the actual sets and recovery before changing work.';action=navigationActions(row.decision.reference?[row.decision.reference]:row.refs)[0];
  }else if(row?.decision?.signal==='steady-low-effort'&&ctx.recovery==='unknown'){
   title='Check recovery alongside steady work';reason='Matched low-effort work was steady, but recovery remains unknown.';action={kind:'check-in',label:'Review recovery check-in'};
  }else{
   title='Review recent training volume';reason='Compare actual sets, reps and effort against your reviewed plan; missing history is not zero and these totals do not establish readiness.';action=row?navigationActions(row.refs)[0]:null;
  }
  if(!action)action={kind:'progress',label:'Review progress'};
  return {title,text:totals+reason,dates,action,evidence:row?{...data,exercises:[row]}:data};
 }
 function answerInsight(state,question,opts={}){
  if(!/^(?:what is my|show(?: me)? my|review my|what are my|show(?: me)?) (?:latest |recent |weekly )?training insights?[?!.]*$/i.test(clean(question))||Support.health(question))return null;
  const r=insight(state,opts);return {text:r?r.title+'. '+r.dates+'. '+r.text+' No workout or program changed.':'No completed-week strength evidence is available yet. Log actual workouts or review a recovery check-in. No training changed.',source:'Offline Coach · personal training insight',readOnly:true,evidence:r?[r.evidence]:[],actions:r?[r.action]:[],intent:{topic:'training-insight'}};
 }
 return {resolve,resolveExact,inspect,answer,answerPeriod,answerVolume,navigationActions,insight,answerInsight,volumeReviewContext};
});
