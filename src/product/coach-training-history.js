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
 const done=set=>set&&!set.skipped&&!set.failed&&!set.warmup&&!set.isWarmup&&set.type!=='warmup'&&!['skipped','failed','warmup','incomplete'].includes(set.status)&&set.done!==false&&set.completed!==false;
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
 // Import provenance is a saved import, not a claim that the underlying
 // workouts form a reviewed program. Legacy saves used a shared timestamp.
 const importScope=q=>{
  const s=clean(q);
  if(!/\b(?:imports?|imported|screenshots?)\b/i.test(s))return null;
  const count=s.match(/\b(?:all|both)\s+(?:(\d{1,2}|two|three|four|five)\s+)?(?:of (?:my |the )?)?(?:(?:my|the)\s+)?(?:imported\s+)?(?:(?:training|workout)\s+)?(?:blocks?|imports?|screenshots?|programs?|workouts?|history)\b/i);
  const requestedCount=count?.[1]?({two:2,three:3,four:4,five:5}[count[1].toLowerCase()]??Number(count[1])):/\bboth\b/i.test(s)?2:null;
  if(count||/\b(?:combined|together|across (?:my |the )?imports|all (?:my )?imported)\b/i.test(s))return {kind:'all',requestedCount};
  const ordinal=s.match(/\b(first|second|third|fourth|fifth|\d{1,2}(?:st|nd|rd|th))\s+(?:import(?:ed)?(?: training| workout)?(?: block| program)?|screenshot|(?:imported )?block)\b/i)||s.match(/\b(?:import|batch|screenshot|block)\s+#?(\d{1,2})\b/i);
  if(ordinal)return {kind:'ordinal',index:({first:1,second:2,third:3,fourth:4,fifth:5}[ordinal[1].toLowerCase()]??parseInt(ordinal[1],10))};
  if(/\b(?:previous|prior|second.latest|second most recent)\s+(?:saved )?(?:import(?:ed)?(?: training| workout)?(?: block| program)?|screenshot|block)\b/i.test(s))return {kind:'previous'};
  if(/\b(?:latest|last|most recent|newest)\s+(?:saved )?(?:import(?:ed)?(?: training| workout)?(?: block| program)?|screenshot|block)\b/i.test(s))return {kind:'latest'};
  if(importedWord.test(s)||/\b(?:my|the)\s+(?:imports|imported workouts|imported history|screenshots)\b/i.test(s))return {kind:/\b(?:imports|screenshots|imported (?:training |workout )?(?:workouts|history|blocks|programs))\b/i.test(s)?'all':'latest'};
  return null;
 };
 function importBatches(workouts){
  const buckets=new Map(),unknown=[];
  for(const w of workouts){
   const p=w.historyImport;
   if(p?.kind!=='spreadsheet')continue;
   const explicit=typeof p.batchId==='string'&&p.batchId.trim()&&Number.isFinite(Date.parse(p.importedAt));
   const stamp=explicit?p.importedAt:w.createdAt;
   if(!Number.isFinite(Date.parse(stamp))){unknown.push(w);continue;}
   const key=explicit?'batch:'+p.batchId:'legacy:'+new Date(stamp).toISOString();
   const b=buckets.get(key)||{key,importedAt:new Date(stamp).toISOString(),legacy:!explicit,workouts:[]};
   b.workouts.push(w);buckets.set(key,b);
  }
  const batches=[...buckets.values()].sort((a,b)=>a.importedAt.localeCompare(b.importedAt)||a.key.localeCompare(b.key));
  return {batches,unknown};
 }
 function selectImports(workouts,scope){
  const {batches,unknown}=importBatches(workouts);
  const n=batches.length;
  if(scope.kind==='all'){
   if(scope.requestedCount!=null&&(scope.requestedCount!==n||unknown.length))return {error:'I found '+n+' identifiable saved import batch(es)'+(unknown.length?' and '+unknown.length+' imported workout(s) with unknown batch.':'.')+' I cannot verify that these are exactly the '+scope.requestedCount+' imports you mean. Ask for all imported workouts or specify an import.'};
   return {batches,unknown,workouts:workouts.filter(w=>w.historyImport?.kind==='spreadsheet'),title:'All saved imported workouts ('+n+' identifiable import batch(es))'};
  }
  if(!n)return {error:'No identifiable dated import batch was found. '+(unknown.length?'Ask for all imported workouts to include '+unknown.length+' workout(s) with missing batch provenance.':'Save completed workouts from the import preview first.')};
  const index=scope.kind==='latest'?n-1:scope.kind==='previous'?n-2:scope.index-1;
  if(index<0||index>=n)return {error:'I found '+n+' identifiable saved import batch(es). Choose an existing import or ask for all imports.'};
  if(unknown.length)return {error:'Some imported workouts have unknown batch provenance. I cannot reliably establish the requested import order; ask for all imported workouts.'};
  const batch=batches[index];
  if(batches.some((b,i)=>i!==index&&b.importedAt===batch.importedAt))return {error:'Two saved import batches share the same import timestamp. I cannot establish which came first; ask for all imported workouts.'};
  return {batches:[batch],unknown:[],workouts:batch.workouts,title:scope.kind==='latest'?'Latest saved import':scope.kind==='previous'?'Previous saved import':'Saved import '+(index+1)+' (save order)'};
 }
 function historyWindow(q,asOf,weekStart){
  const ix=(new Date(asOf+'T12:00:00Z').getUTCDay()+6)%7;
  const current=shift(asOf,-((ix-(Number.isInteger(weekStart)&&weekStart>=0&&weekStart<7?weekStart:0)+7)%7));
  if(/\b(?:this|current) (?:training )?week\b/i.test(q))return {start:current,end:asOf,label:'This training week so far',partial:true};
  if(/\b(?:last|previous) (?:completed )?(?:training )?week\b/i.test(q))return {start:shift(current,-7),end:shift(current,-1),label:'Last completed training week',partial:false};
  const m=q.match(/\b(last|past|previous)\s+(\d{1,3})\s+(?:(completed)\s+)?(?:training\s+)?weeks?\b/i);
  if(!m)return null;
  const weeks=Number(m[2]);if(weeks<1||weeks>52)return {error:'Choose a history window between 1 and 52 weeks.'};
  if(m[3])return {start:shift(current,-7*weeks),end:shift(current,-1),label:'Last '+weeks+' completed training weeks',partial:false};
  return {start:shift(asOf,1-7*weeks),end:asOf,label:'Rolling '+weeks+'-week window through today',partial:true};
 }
 const numericEvidence=v=>v==null||v===''||typeof v==='boolean'||!Number.isFinite(Number(v))?null:Number(v);
 // Explicitly reviewed import targets are context only, never actual effort.
 const validEffort=v=>Number.isFinite(v)&&v>=1&&v<=10?v:null;
 const importedTarget=(w,s)=>w.historyImport?.kind==='spreadsheet'?validEffort(s.prescribedRpe):null;
 // Match only an exact, uniquely linked, before-training Calendar revision.
 // A later edit, missing link, changed set count, duplicate movement, or
 // non-comparable performed dose does not supply a historical effort target.
 function targetResolver(state,workouts,asOf){
  const S=typeof module==='object'&&module.exports?require('./schedule'):globalThis.LoadnoteSchedule;
  const I=typeof module==='object'&&module.exports?require('./session-intent'):globalThis.LoadnoteIntent;
  const records=new Map(),linked=new Map(),ids=new Map(),plans=new Map();
  try{for(const r of S.validate(state.scheduledSessions||[]))records.set(r.id,r);}catch{/* Invalid schedule is not target evidence. */}
  for(const w of state.workouts||[]){if(w.date>asOf)continue;const id=w.sessionIntent?.schedule?.id;if(id)linked.set(id,(linked.get(id)||0)+1);ids.set(String(w.id),(ids.get(String(w.id))||0)+1);}
  for(const w of workouts){
   const intent=w.sessionIntent,link=intent?.schedule;
   if(!link||linked.get(link.id)!==1||ids.get(String(w.id))!==1)continue;
   try{
    const record=records.get(link.id),v=record?.revisions.filter(r=>r.recordedAt<=w.createdAt).at(-1);
    if(!S.date(w.date)||typeof w.createdAt!=='string'||new Date(w.createdAt).toISOString()!==w.createdAt||w.createdAt<w.date+'T00:00:00.000Z'||
     !v||v.recordedAt!==link.revisionAt||v.context.date!==w.date||v.context.status!=='scheduled'||
     JSON.stringify(I.prescription(intent.prescription))!==JSON.stringify(v.context.prescription)||
     I.planTiming(v.context.prescription,w.date,intent.timing)!=='before-training'||(intent.deviationReason||'none')!=='none')continue;
    plans.set(String(w.id),v.context.prescription);
   }catch{/* Preserve actual history; withhold the unverified target. */}
  }
  return (w,e,s)=>{
   const imported=importedTarget(w,s);if(w.historyImport?.kind==='spreadsheet')return {value:imported,origin:imported===null?null:'import',gap:false};
   if(!w.sessionIntent?.schedule)return {value:null,origin:null,gap:false};
   const plan=plans.get(String(w.id)),id=e.exerciseId;
   const actuals=id==null?[]:(w.exercises||[]).filter(x=>x.exerciseId===id),planned=id==null?[]:(plan?.plannedExercises||[]).filter(x=>x.exerciseId===id);
   const p=planned[0],i=(e.sets||[]).indexOf(s);
   if(actuals.length!==1||planned.length!==1||p?.type!=='strength'||p.trackBy==='duration'||e.type==='cardio'||e.type==='practice'||e.trackBy==='duration'||
     (p.loadConvention||'total')!==(e.loadConvention||'total')||p.sets.length!==e.sets?.length||i<0||
     !done(s)||s.failed||s.isWarmup||['failed','skipped','warmup','incomplete'].includes(s.status)||s.done!==true&&s.completed!==true||
     !I.sameSet(p.sets[i],s,'reps'))return {value:null,origin:null,gap:true};
   const value=validEffort(p.sets[i].targetRpe);
   return {value,origin:value===null?null:'calendar',gap:value===null};
  };
 }

 function targetEvidence(rows){
  const targets=rows.filter(r=>r.prescribedRpe!=null),paired=targets.filter(r=>r.rpe!=null);
  return {targets:targets.length,paired:paired.length,unknown:targets.length-paired.length,
   below:paired.filter(r=>r.rpe<r.prescribedRpe).length,at:paired.filter(r=>r.rpe===r.prescribedRpe).length,above:paired.filter(r=>r.rpe>r.prescribedRpe).length};
 }
 function targetText(t){
  if(!t.targets)return '';
  return t.targets+' set(s) with prescribed RPE; '+(t.paired?t.paired+' paired with actual RPE ('+t.below+' below, '+t.at+' at, '+t.above+' above target). ':'')+(t.unknown?t.unknown+' target-only set(s); actual effort unknown. ':'')+'Prescribed RPE is not actual effort or proof of adherence.';
 }
 function historyTally(workouts,selection=null){
  const total={sessions:0,trainingDays:0,strengthSets:0,reps:0,volumeKg:0,weightedSets:0,holds:0,holdSeconds:0,cardioActivities:0,rpeSets:0,unmarked:0,excluded:0};
  const dates=new Set(),refs=[];
  for(const w of workouts){
   let recorded=false;
   for(const e of w.exercises||[]){
    if(!e||e.type==='practice'||(selection&&(e.exerciseId!=null?String(e.exerciseId)!==String(selection.id):!selection.aliasSafe||!selection.labels.includes(normalize(e.name)))))continue;
    if(e.type==='cardio'){
     if(done(e)&&(numericEvidence(e.duration)>0||numericEvidence(e.distance)>0)){total.cardioActivities++;recorded=true;}
     continue;
    }
    for(const s of e.sets||[]){
     if(!done(s)){total.excluded++;continue;}
     const duration=numericEvidence(s.duration),reps=numericEvidence(s.reps),kg=numericEvidence(s.weight);
     const timed=e.trackBy==='duration'||e.type==='duration'||e.type==='timed';
     if(timed?!(duration>0):!Number.isInteger(reps)||reps<1){total.excluded++;continue;}
     if(s.done!==true&&s.completed!==true){total.unmarked++;continue;}
     if(timed){total.holds++;total.holdSeconds+=duration;}
     else {total.strengthSets++;total.reps+=reps;if(kg!==null&&kg>0){total.volumeKg+=kg*reps;total.weightedSets++;}const r=numericEvidence(s.rpe);if(r!==null&&r>=1&&r<=10)total.rpeSets++;}
     recorded=true;
    }
   }
   if(recorded){total.sessions++;dates.add(w.date);refs.push({sessionId:String(w.id),date:w.date});}
  }
  total.trainingDays=dates.size;return {...total,refs};
 }
 // Performance reviews use dated, explicitly completed set evidence. A saved
 // weight-only import may have user-confirmed prescribed reps; target RPE never
 // becomes actual RPE. No inference from screenshots, calendar or assistant text.
 // A coaching follow-through is intentionally narrower than an open-ended
 // training prescription. Resolve athlete-authored turns, then recompute the
 // scoped evidence from the current corrected log. Assistant text is never
 // a source of training facts or a permission to change a program.
 const performanceNeeds=q=>/^(?:what (?:extra|additional|more) (?:set |training )?(?:information|data|evidence) (?:would|do)|what (?:else )?(?:is missing|do you need)|what would make you more confident|what should i (?:log|record)|how (?:can|could) i (?:make|improve) (?:that|the comparison|this comparison))/i.test(q);
 function coachingMode(q){
  q=clean(q).replace(/[’‘]/g,"'").replace(/[?!.]+$/,'').replace(/^(?:okay|ok|alright|then)[, ]+/i,'');
  if(!q||Support.health(q)||/\b(?:what if|hypothetical|suppose|build|create|generate|schedule|cancel|delete|replace|swap|save|apply|edit|remember|forget|prescribe|today|current set|checked set|live workout)\b/i.test(q))return null;
  if(/^(?:so[, ]+)?(?:what (?:should|would|could) (?:i|you|we) (?:do|change|focus on|prioriti[sz]e|adjust)(?:\b|$)|what (?:would|do) you recommend\b|what (?:now|next)$|where should i start\b|should i (?:change|adjust) (?:anything|my (?:training|program|plan|volume)|the (?:program|plan|volume))\b|should i (?:go heavier|add (?:weight|load|more sets|volume)|increase (?:weight|load|volume)|reduce (?:weight|load|volume)|do more (?:sets|volume))\b|what (?:does|would) (?:that|this) mean for (?:my |the )?(?:next block|next cycle|training|program|plan)\b)/i.test(q))return 'next-step';
  if(/^(?:so[, ]+)?(?:why(?: not)?$|why (?:do you say that|can't you tell|can you not tell|is that|not more weight|not increase)\b|how do you know\b|what (?:makes you say that|is that based on|evidence supports (?:that|this))\b|(?:(?:can|could) you )?show (?:me )?(?:the |those |my )?(?:matching |matched |actual |comparable )?(?:sets|workouts|evidence)(?:\b|$)|where did (?:that|those|these) (?:numbers?|conclusions?|comparisons?) come from\b)/i.test(q))return 'evidence';
  if(/^(?:so[, ]+)?(?:what does (?:that|this|it) mean(?: for me)?$|is that (?:good|bad|progress)$|does that mean (?:i am|i'm) getting stronger$|can you (?:summari[sz]e|simplify) (?:that|this|it)$|(?:give me |can you give me )?the short version$)/i.test(q))return 'takeaway';
  if(/^(?:how should i (?:log|record|track|measure)|what should i (?:record|log|track|measure) (?:next time|next session|going forward|in (?:my |the )?next block)|how (?:do|should) i (?:log|record) (?:my |actual )?rpe|what (?:would|will) help (?:you|us) compare)\b/i.test(q))return 'logging';
  return null;
 }
 function coachingRequest(state,question,history){
  const q=clean(question),explicitMode=coachingMode(q),mode=explicitMode||performanceNeeds(q)&&'logging';
  const named=s=>exactNamed(state,s).length||liftNames.some(l=>new RegExp('\\b'+l+'\\b','i').test(s))||variantRequest(s);
  const follow=s=>/^(?:what about|and)\s+(?:my |the )?(.+?)[?!.]*$/i.exec(s)?.[1]||null;
  const focused=follow(q),explicit=explicitMode&&importScope(q),wholeLog=s=>/\bbased on (?:my |the )?(?:saved (?:training|workouts?|log)|training log|workout history)\b/i.test(s),directLog=explicitMode&&wholeLog(q);
  const scopeFollow=s=>{const f=follow(s);return f&&/^(?:previous|prior|first|second|third|latest|last|all (?:three |two |four |five )?)\s*(?:blocks?|imports?|screenshots?)(?: together)?$/i.test(f)?s.replace(/\bblocks?\b/i,m=>'imported '+m):null;};
  const scopedFollow=scopeFollow(q);
  if(!mode&&!(focused&&named(focused))&&!scopedFollow)return null;
  if(Support.health(q)||volumeWord.test(q)||/\b(?:what if|hypothetical|suppose|build|create|generate|schedule|cancel|delete|replace|swap|save|apply|edit|remember|forget|prescribe)\b/i.test(q))return null;
  const fallback='squat bench deadlift';
  if(explicitMode&&(explicit||directLog))return {mode:explicitMode,request:{q,focus:named(q)?q:fallback,effort:false,capacity:false,needs:false}};
  let focus=focused&&named(focused)?focused:mode&&named(q)?q:null,priorMode=null,scopeOverride=explicit?q:scopedFollow,priorExplicit=null;
  const turns=(history||[]).filter(h=>h.role==='user').slice(-8).map(h=>clean(h.content));
  for(let i=turns.length-1;i>=0;i--){
   const s=turns[i];
   if(Support.health(s)||Support.kind(s)==='urgent-support')break;
   const prior=coachingMode(s);
   if(prior){priorMode=priorMode||prior;if(!focus&&named(s))focus=s;if(!scopeOverride&&importScope(s))scopeOverride=s;if(!priorExplicit&&(importScope(s)||wholeLog(s)))priorExplicit=s;continue;}
   if(performanceNeeds(s))continue;
   const scopeTurn=scopeFollow(s);if(scopeTurn){if(!scopeOverride)scopeOverride=scopeTurn;continue;}
   const f=follow(s);
   if(f&&named(f)){if(!focus)focus=f;continue;}
   // A clearly named historical performance query or import review is the
   // anchor. Do not hunt past an unrelated question for a convenient topic.
   const perf=performanceRequest(state,s,[]);
   const imported=!volumeWord.test(s)&&importScope(s)&&/\b(?:review|summari[sz]e|summary|compare|progress|how many|show|how did)\b/i.test(s)&&!/\b(?:should i|what if|build|create|draft|schedule|delete|swap|save|apply|edit)\b/i.test(s);
   if(perf||imported){
    if((!mode||!explicitMode)&&!priorMode)return null;
    if(scopedFollow&&!importScope(perf?.q||s)&&!priorExplicit)return null;
    const anchor=perf||{q:s,focus:named(s)?s:fallback};
    return {mode:mode||priorMode,request:{q:scopeOverride||anchor.q,focus:focus||(named(anchor.focus)?anchor.focus:fallback),effort:false,capacity:false,needs:false}};
   }
   break;
  }
  if(priorMode&&priorExplicit&&(!scopedFollow||importScope(priorExplicit)))return {mode:mode||priorMode,request:{q:scopeOverride||priorExplicit,focus:focus||fallback,effort:false,capacity:false,needs:false}};
  return null;
 }
 function answerCoachingFollowthrough(state,question,opts={}){
  if(!validDay(opts.asOf)||Support.health(String(question||'')))return null;
  const context=coachingRequest(state,question,opts.history||[]);if(!context)return null;
  const result=answerPerformance(state,question,opts,context.request);
  if(!result?.evidence?.length)return result; // honor malformed scopes/identity clarification
  const data=result.evidence[0],rows=data.exercises.filter(g=>g.name),issues=data.issues||[],unit=data.unit;
  const fmt=w=>formatWeight(w,unit),mode=context.mode,lines=[];
  const uncertain=rows.some(g=>g.verdict==='insufficient'||g.verdict==='mixed'||g.verdict==='lower-matched-load')||issues.length||!rows.length;
  const positive=rows.some(g=>g.verdict==='higher-matched-load');
  const coverage=rows.reduce((t,g)=>({sets:t.sets+g.sets,rpe:t.rpe+g.rpeSets}),{sets:0,rpe:0});
  const label=data.label||'Recorded training';
  if(mode==='next-step'){
   lines.push(!coverage.sets?'First, establish comparable completed training evidence. I would not change the next block from this history alone.':
     uncertain?'My first priority would be a better comparison, not automatically adding weight or sets.':
     positive?'The matched work is encouraging. I would review the current progression before changing it.':'The matched work looks broadly steady. I would review training phase and recovery before changing volume.');
  }else if(mode==='logging')lines.push('Start with the next completed working set: log the exact exercise, actual load and reps, then record how hard it felt (actual RPE).');
  else if(mode==='evidence')lines.push('Here is the recorded evidence behind that answer. I am comparing corrected saved sets, not the original prescriptions.');
  else lines.push(!coverage.sets?'There is not enough confirmed strength evidence here to judge progress.':uncertain?'The log gives useful observations, but not a consistent strength-gain conclusion.':positive?'The matched sets support improved recorded performance.':'The matched sets are broadly steady.');
  lines.push(label+(data.start?' ('+data.start+' to '+data.end+')':'')+'.');
  for(const g of rows){
   const matched=g.matched?.[0],same=g.comparable?.[0],pair=matched||same,latest=g.latestSet;
   const record=pair?((mode==='evidence'?pair[0].date+' ':'')+fmt(pair[0].kg)+' → '+(mode==='evidence'?pair[1].date+' ':'')+fmt(pair[1].kg)+' for '+pair[0].reps+' rep(s)'+(matched?' at RPE '+pair[0].rpe:'; effort was not matched')+'. '):mode==='evidence'&&latest?(latest.date+' '+fmt(latest.kg)+' × '+latest.reps+' (actual RPE '+(latest.rpe??'unknown')+'). '):'';
   const annotation=g.selectionNote?' '+g.selectionNote:'';
   const signal=({insufficient:g.sets?'No matched rep/actual-RPE pair yet.':'No confirmed strength sets in this scope.',mixed:'Matched comparisons disagree; no consistent direction.', 'higher-matched-load':'Matched performance improved, not a tested max.', 'lower-matched-load':'Lower matched performance warrants review; fatigue and phase are not established.', 'steady-matched-load':'Matched performance is broadly steady.'})[g.verdict]||'';
   lines.push(g.name+': '+record+signal+annotation+(g.targetEvidence?' '+targetText(g.targetEvidence):'')+(g.sets&&g.rpeSets<g.sets?' Actual RPE missing on '+(g.sets-g.rpeSets)+'/'+g.sets+' confirmed sets.':''));
  }
  for(const issue of issues)lines.push(issue.text);
  const actions=[...result.actions],followUps=[];let reviewContext=null;
  if(mode==='next-step'){
   const context=volumeReviewContext(state,{asOf:opts.asOf,weekStart:opts.weekStart??globalThis.LoadnoteWeekStart?.get?.()??0});
   reviewContext={recovery:context.recovery,protectedPhase:context.protectedPhase,ambiguous:context.ambiguous,phase:context.phase};
   if(context.recovery==='concern'){lines.push('Review your current recovery check-in before deciding on more work.');actions.unshift({kind:'check-in',label:'Review recovery check-in'});}
   if(context.protectedPhase||context.ambiguous){lines.push('Preserve the reviewed phase and event timeline; check program context before making changes.');actions.unshift({kind:'programming',label:'Review training plan'});}
   if(!context.phase&&!context.ambiguous)lines.push('No single current reviewed phase is established; do not treat a past import as the next program.');
   if(coverage.rpe<coverage.sets)lines.push('For the next comparable session, record actual RPE on top sets and back-offs. Then compare the same movement and reps at similar effort before reviewing your next block.');
   else lines.push('Keep the same movement and rep context when comparing sessions. Review the current plan, phase, recovery and matched effort before changing load or volume.');
   if(!context.phase&&!context.protectedPhase&&!context.ambiguous&&!actions.some(a=>a.kind==='programming'))actions.push({kind:'programming',label:'Review training plan'});
  }else if(mode==='logging')lines.push('Leave RPE blank if you do not know it; never copy target RPE as actual. Mark each performed set and any missed or substituted sets honestly; distinguish top sets from back-offs. Record the actual variation, technique and phase in your workout notes.');
  else if(mode==='evidence')lines.push((actions.some(a=>a.kind==='history-record')?'Use the saved workout links to inspect the sets. ':'')+'Compare the same movement, reps and actual effort; technique, fatigue and phase can still differ.');
  else lines.push(coverage.rpe<coverage.sets?'The missing actual effort is what limits the conclusion. Prioritize recording it, not adding weight just because the numbers rose.':'Keep the comparison consistent and review recovery and the current phase before deciding whether the plan needs a change.');
  lines.push('No workout or program changed.');
  for(const issue of issues)for(const choice of issue.choices||[])if(followUps.length<2)followUps.push('What about '+choice+'?');
  if(mode!=='next-step')followUps.push('What should I change next block?');
  else followUps.push('Show me the matching sets');
  if(mode!=='logging')followUps.push('How should I log this next time?');
  return {text:lines.join('\n\n'),source:'Offline Coach · actionable performance follow-through',readOnly:true,evidence:reviewContext?[{...data,reviewContext}]:result.evidence,actions:[...new Map(actions.map(a=>[a.kind+':'+(a.workoutId||''),a])).values()].slice(0,4),followUps:followUps.slice(0,4),intent:{topic:'recorded-performance-followthrough',mode,scope:data.scope,movements:rows.map(g=>g.name)}};
 }
 function performanceRequest(state,question,history){
  const q=clean(question),liftWords=s=>liftNames.filter(l=>new RegExp('\\b'+l+'\\b','i').test(s));
  const blocked=s=>Support.health(s)||/\b(?:what if|hypothetical|suppose|should i|can i|could i|build|create|draft|write|generate|schedule|cancel|delete|replace|swap|prescribe|save|apply|edit|training max|target weight|next (?:set|week)|checked set|current set)\b/i.test(s);
  const effort=s=>/\b(?:actual|logged|recorded|my|prescribed|target|planned)\s+RPE\b/i.test(s)&&/\b(?:how|review|compare|change\w*|trend|history|progress|missing|recorded|coverage)\b/i.test(s);
  const capacity=s=>/\b(?:estimated (?:1rm|one.rep max)|e1rm)\b/i.test(s);
  const progress=s=>/\b(?:stronger|strength (?:progress|gains?|trend)|heavier (?:singles?|weights?|loads?)|performance (?:trend|progress|insights?)|actually improv\w*)\b/i.test(s);
  const contrast=s=>(liftWords(s).length||exactNamed(state,s).length)&&/\b(?:stronger|strength (?:progress|gain)|actual progress)\b/i.test(s)&&/\b(?:prescribed|prescription|heavier|on the bar)\b/i.test(s);
  const hasImports=(state.workouts||[]).some(w=>w.historyImport?.kind==='spreadsheet');
  const dated=s=>/\b(?:last|past|previous|this|current)\s+(?:\d{1,3}\s+)?(?:completed\s+)?(?:training\s+)?weeks?\b/i.test(s);
  const allThree=s=>liftWords(s).length===3&&(hasImports||!!importScope(s)||dated(s));
  const anchor=s=>!blocked(s)&&!volumeWord.test(s)&&(contrast(s)||effort(s)&&(/\b(?:last|past|history|import|imported|weeks?|recorded|logged|changed|trend|coverage)\b/i.test(s))||
    (progress(s)||capacity(s))&&(!!importScope(s)||dated(s)||allThree(s)||hasImports&&(liftWords(s).length||exactNamed(state,s).length)&&/\b(?:my|i|me|review|show|compare)\b/i.test(s))||
    allThree(s)&&/\b(?:compare|review|progress|trend)\b/i.test(s));
  const follow=s=>/^(?:what about|and)\s+(?:my |the )?(.+?)[?!.]*$/i.exec(s);
  const needs=performanceNeeds;
  if(blocked(q)&&!needs(q))return null;
  if(anchor(q))return {q,focus:q,effort:effort(q),capacity:capacity(q),needs:false};
  if(!follow(q)&&!needs(q))return null;
  const turns=(history||[]).filter(h=>h.role==='user').slice(-8).map(h=>clean(h.content));
  let movement=null;
  for(let i=turns.length-1;i>=0;i--){
   const s=turns[i];
   if(anchor(s)){
    const f=follow(q),focus=needs(q)?movement||s:f?.[1];
    if(!focus||(!needs(q)&&!liftWords(focus).length&&!exactNamed(state,focus).length&&!/^(?:it|that|those|them)$/i.test(focus)))return null;
    return {q:s,focus:/^(?:it|that|those|them)$/i.test(focus)?movement||s:focus,effort:effort(s),capacity:capacity(s),needs:needs(q)};
   }
   if(needs(s)||coachingMode(s))continue;
   const f=follow(s);if(!f||blocked(s))break;
   if(!movement&&(liftWords(f[1]).length||exactNamed(state,f[1]).length))movement=f[1];
  }
  return null;
 }
 function answerPerformance(state,question,{asOf,unit='kg',history=[],weekStart=globalThis.LoadnoteWeekStart?.get?.()??0}={},selection=null){
  if(!validDay(asOf)||Support.health(String(question||'')))return null;
  const request=selection||performanceRequest(state,question,history);if(!request)return null;
  const reply=(message,evidence=[],actions=[],followUps=[])=>({text:message,source:'Offline Coach · recorded performance insights',readOnly:true,evidence,actions,followUps,intent:{topic:'recorded-performance'}});
  let workouts=Readiness.workoutsAt(state,asOf,null,true).workouts;
  const targetsFor=targetResolver(state,workouts,asOf);
  const scope=importScope(request.q),window=historyWindow(request.q,asOf,weekStart);
  if(window?.error)return reply(window.error);
  let label='Saved workout history';
  if(scope){const chosen=selectImports(workouts,scope);if(chosen.error)return reply(chosen.error);workouts=chosen.workouts;label=chosen.title;}
  if(window){workouts=workouts.filter(w=>w.date>=window.start&&w.date<=window.end);label+=' · '+window.label;}
  const start=window?.start||workouts[0]?.date||null,end=window?.end||workouts.at(-1)?.date||asOf;
  const lines=[label+(start?' ('+start+' to '+end+')':'')+'.'];
  const catalog=state.exerciseCatalog||[],roles=Readiness.list(state.exerciseRoles||[]),groups=new Map();
  for(const w of workouts)for(const e of w.exercises||[]){
   if(!e||['cardio','practice','timed','duration'].includes(e.type)||e.trackBy==='duration')continue;
   const owners=catalog.filter(c=>c?.id!=null&&[c.name,...(c.aliases||[])].some(n=>normalize(n)===normalize(e.name)));
   const id=e.exerciseId!=null?String(e.exerciseId):owners.length===1?String(owners[0].id):null;
   // Legacy ambiguous or missing identity cannot be combined into a strength trend.
   if(!id)continue;
   const saved=catalog.find(c=>String(c.id)===id);
   if(!saved)continue;
   const group=groups.get(id)||{id,name:saved.name,rows:[],unmarked:0,excluded:0,role:roles.find(r=>String(r.exerciseId)===id)||Readiness.suggestion(saved.name)};
   for(const s of e.sets||[]){
    const reps=numericEvidence(s.reps),kg=numericEvidence(s.weight),effort=numericEvidence(s.rpe);
    if(!done(s)||!Number.isInteger(reps)||reps<1){group.excluded++;continue;}
    if(s.done!==true&&s.completed!==true){group.unmarked++;continue;}
    const target=targetsFor(w,e,s);
    group.rows.push({date:w.date,sessionId:String(w.id),reps,kg:kg!==null&&kg>0?kg:null,rpe:validEffort(effort),prescribedRpe:target.value,targetOrigin:target.origin,targetGap:target.gap});
   }
   groups.set(id,group);
  }
  const named=exactNamed(state,request.focus),specific=named.filter(h=>h.label.split(' ').length>1);
  if(variantRequest(request.focus)&&!specific.length)return reply('Name the exact saved exercise for that variation. I will not substitute a different lift.');
  const selected=[],issues=[],choices=liftNames.filter(l=>new RegExp('\\b'+l+'\\b','i').test(request.focus));
  const hasRows=g=>g.rows.length>0;
  const select=(id,name,note='')=>{if(!selected.some(g=>g.id===id))selected.push({...groups.get(id)||{id,name,rows:[],unmarked:0,excluded:0},note});};
  for(const hit of specific){
   const row=hit.row;
   if(named.some(h=>h!==hit&&h.label===hit.label)||catalog.some(c=>String(c.id)!==String(row.id)&&normalize(c.name)===normalize(row.name)))return reply('Multiple saved identities share this exercise name or alias. Confirm which exercise to review.');
   select(String(row.id),row.name);
  }
  for(const lift of choices.filter(l=>!specific.some(h=>phrase(h.label,l)))){
   const mapped=roles.filter(r=>r.role==='competition'&&r.competitionLift===lift);
   const candidates=mapped.length?mapped.map(r=>({id:String(r.exerciseId),name:catalog.find(c=>String(c.id)===String(r.exerciseId))?.name||lift})):
    [...groups.values()].filter(g=>g.role?.role==='competition'&&g.role.competitionLift===lift&&hasRows(g)&&!roles.some(r=>String(r.exerciseId)===g.id));
   if(candidates.length>1){const text=lift+': multiple separate saved movements match ('+candidates.map(g=>g.name).join(', ')+'). Name the exact exercise or confirm one competition mapping.';lines.push(text);issues.push({lift,text,choices:candidates.map(g=>g.name)});continue;}
   if(candidates.length===1)select(candidates[0].id,candidates[0].name,mapped.length?'':'Exact saved movement; competition role not confirmed.');
   else{
    const variants=[...groups.values()].filter(g=>g.role?.role==='close-variation'&&g.role.competitionLift===lift&&hasRows(g));
    const text=lift+': no confirmed working sets for one competition movement in this scope.'+(variants.length?' Recorded variations: '+variants.map(g=>g.name).join(', ')+'.':'');lines.push(text);issues.push({lift,text,choices:variants.map(g=>g.name)});
    if(variants.length===1)select(variants[0].id,variants[0].name,'Variation only; not evidence for the competition '+lift+'.');
   }
  }
  if(!selected.length&&!choices.length&&!specific.length&&!request.effort)return reply('Name the exact saved exercise to review. I will not pool unrelated lifts.');
  const shownUnit=unit==='lb'?'lb':'kg',fmt=kg=>formatWeight(kg,shownUnit);
  const core=typeof module==='object'&&module.exports?require('../core/loadnote-core'):globalThis.LoadnoteCore;
  const evidence=[],refs=[];
  const addRef=row=>{if(row?.sessionId&&!refs.some(r=>r.sessionId===row.sessionId))refs.push({sessionId:row.sessionId,date:row.date});};
  // One representative (heaviest same-rep/effort set) per date, not
  // cherry-picked earliest warm-up against later top work or same-day sets.
  function pairs(rows,key){
   const groups=new Map();
   for(const row of rows){const k=key(row);if(k==null)continue;const dates=groups.get(k)||new Map(),old=dates.get(row.date);if(!old||row.kg>old.kg)dates.set(row.date,row);groups.set(k,dates);}
   return [...groups.values()].map(g=>[...g.values()].sort((a,b)=>a.date.localeCompare(b.date))).filter(g=>g.length>=2).map(g=>[g[0],g.at(-1)]);
  }
  const delta=pair=>pair[1].kg-pair[0].kg,ordered=(a,b)=>b[1].date.localeCompare(a[1].date)||a[0].reps-b[0].reps||a[0].date.localeCompare(b[0].date);
  function review(g){
   const rows=g.rows,targets=targetEvidence(rows),latestSet=rows.at(-1)||null,loaded=rows.filter(r=>r.kg!==null),known=rows.filter(r=>r.rpe!==null),matched=pairs(loaded.filter(r=>r.rpe!==null),r=>r.reps+':'+r.rpe).sort(ordered);
   const comparable=pairs(loaded,r=>String(r.reps)).sort(ordered),dailySingles=new Map();
   for(const r of loaded.filter(r=>r.reps===1))if(!dailySingles.has(r.date)||dailySingles.get(r.date).kg<r.kg)dailySingles.set(r.date,r);
   const singles=[...dailySingles.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-6);
   // An actual-RPE comparison needs the same exact load and rep count;
   // no averaging exertion across unlike loads, reps, or movements.
   const effortPairs=pairs(loaded.filter(r=>r.rpe!==null),r=>r.reps+':'+r.kg.toFixed(4)).sort(ordered);
   const capacities=request.capacity?loaded.map(r=>({...r,estimate:core.capacityEvidence(r.kg,r.reps,r.rpe).estimate})).filter(r=>r.estimate!==null):[];
   const latestCapacity=capacities.filter(r=>r.date===capacities.at(-1)?.date).sort((a,b)=>b.estimate-a.estimate)[0]||null;
   let verdict='insufficient';
   if(matched.length){
    const higher=matched.some(p=>delta(p)>0.05),lower=matched.some(p=>delta(p)<-0.05);
    verdict=higher&&lower?'mixed':higher?'higher-matched-load':lower?'lower-matched-load':'steady-matched-load';
   }
   lines.push(g.name+': '+rows.length+' confirmed strength set(s), '+known.length+' with actual RPE ('+(rows.length-known.length)+' missing).'+(g.note?' '+g.note:'')+(g.unmarked?' '+g.unmarked+' unmarked set(s) excluded.':'')+(g.excluded?' '+g.excluded+' skipped, incomplete, warm-up or invalid set(s) excluded.':''));
   if(!rows.length){lines.push('No matching completed strength evidence in this scope.');return {name:g.name,id:g.id,sets:0,rpeSets:0,verdict,selectionNote:g.note};}
   if(matched.length)matched[0].forEach(addRef);
   else if(!comparable.length&&latestSet)addRef(latestSet);
   if(singles.length){lines.push('Top logged singles by date: '+singles.map(r=>r.date+' '+fmt(r.kg)+(r.rpe===null?' (RPE unknown)':' @ RPE '+r.rpe)+(r.prescribedRpe!=null?' [prescribed '+r.prescribedRpe+']':'')).join(' → ')+'.');singles.slice(-2).forEach(addRef);}
   if(matched.length){
    const detail=matched.slice(0,3);
    for(const p of detail){lines.push('Same reps and logged RPE: '+p[0].date+' '+fmt(p[0].kg)+' → '+p[1].date+' '+fmt(p[1].kg)+' ('+p[0].reps+' reps @ RPE '+p[0].rpe+').');p.forEach(addRef);}
    lines.push(({mixed:'Matched comparisons are mixed; no consistent direction is established.', 'higher-matched-load':'Higher loads at the same reps and logged effort support improved recorded performance.', 'lower-matched-load':'Lower loads at the same reps and logged effort suggest poorer recorded performance in these comparisons.', 'steady-matched-load':'Matched loads and effort are broadly unchanged.'})[verdict]+' This is not a tested max; technique, fatigue and training phase may differ.');
   }else{
    const p=comparable[0];
    if(p){lines.push('Same-rep observation: '+p[0].date+' '+fmt(p[0].kg)+' → '+p[1].date+' '+fmt(p[1].kg)+' ('+p[0].reps+' reps).');p.forEach(addRef);}
    lines.push('No comparable pair of explicitly completed sets on different dates with the same reps and actual RPE. '+(loaded.length?'Heavier recorded loads can reflect the program prescription or effort, not necessarily a strength gain.':'Positive external loads are also missing.'));
   }
   if(targets.targets){
    lines.push(targetText(targets));
    const targeted=rows.filter(r=>r.prescribedRpe!=null),first=targeted[0].date,last=targeted.at(-1).date;
    const range=date=>{const values=[...new Set(targeted.filter(r=>r.date===date).map(r=>r.prescribedRpe))].sort((a,b)=>a-b);return values.join('/');};
    lines.push('Prescribed effort on recorded sets: '+first+' RPE '+range(first)+(last!==first?' → '+last+' RPE '+range(last):'')+'. These are the reviewed targets, not an inferred progression or measured effort.');
   }
   if(!known.length)lines.push('Actual RPE was not recorded, so effort change cannot be calculated. Prescribed RPE is not actual RPE.');
   else if(request.effort){
    if(effortPairs.length){const p=effortPairs[0];const prescribed=p.every(r=>r.prescribedRpe!=null)?' Prescribed RPE '+p[0].prescribedRpe+' → '+p[1].prescribedRpe+'. '+(p[1].prescribedRpe>p[0].prescribedRpe?'A planned effort increase is not by itself evidence of fatigue.':'Compare actual effort against these targets, not just the load.'):' Effort may change with fatigue or context.';lines.push('Same load and reps: '+p[0].date+' RPE '+p[0].rpe+' → '+p[1].date+' RPE '+p[1].rpe+' ('+fmt(p[0].kg)+' × '+p[0].reps+').'+prescribed);p.forEach(addRef);}
    else lines.push('No same-load, same-rep pair with recorded RPE on different dates. Overall average RPE across unlike sets would be misleading.');
   }
   if(request.capacity){if(latestCapacity){lines.push('Latest eligible estimated 1RM: '+fmt(latestCapacity.estimate)+' from '+latestCapacity.date+' '+fmt(latestCapacity.kg)+' × '+latestCapacity.reps+' @ RPE '+latestCapacity.rpe+'. This is an estimate, not a tested maximum.');addRef(latestCapacity);}else lines.push('No valid estimated 1RM: need positive load, 1–12 actual reps and actual RPE 6–10; a submaximal single alone does not estimate capacity.');}
   return {id:g.id,name:g.name,sets:rows.length,rpeSets:known.length,unmarked:g.unmarked,excluded:g.excluded,verdict,matched,comparable,singles,effortPairs,...(targets.targets?{targetEvidence:targets}:{}),latestCapacity,latestSet,selectionNote:g.note};
  }
  if(request.effort&&!selected.length&&!choices.length){
   const total=historyTally(workouts);
   lines.push(total.rpeSets+'/'+total.strengthSets+' completed strength sets have actual RPE; '+(total.strengthSets-total.rpeSets)+' missing.'+(total.rpeSets?' To compare effort rather than a changing mix of reps and exercises, choose one exact lift.':' Actual RPE was not recorded for any counted strength set, so effort change cannot be calculated. Prescribed RPE is not actual RPE.'));
   const targets=targetEvidence([...groups.values()].flatMap(g=>g.rows));if(targets.targets)lines.push(targetText(targets));
   evidence.push({total,...(targets.targets?{targetEvidence:targets}:{})});
  }else selected.forEach(g=>evidence.push(review(g)));
  lines.push('To improve confidence, record actual completed reps, load, actual RPE (or leave it blank), and set role (top set vs back-off), technique/variation and training phase. Compare the same exercise, reps and effort on different days. Imported reps confirmed from the prescribed scheme are conditional on that confirmation; blank or unresolved entries are not performed work. No program or workout changed.');
  const text=request.needs?[lines[0],...lines.filter(l=>/multiple separate saved movements match|no confirmed working sets for one competition movement/.test(l)),...evidence.map(g=>g.name?g.name+': '+(g.sets?g.rpeSets+'/'+g.sets+' confirmed strength sets have actual RPE; '+(g.sets-g.rpeSets)+' missing. '+(g.verdict==='insufficient'?'No matched rep/effort comparison yet.':'Comparable sets are available, but phase and technique context still matter.'):'No matching completed strength sets in this scope.'):g.total?g.total.rpeSets+'/'+g.total.strengthSets+' completed strength sets have actual RPE.':''),lines.at(-1)].filter(Boolean).join('\n\n'):lines.join('\n\n');
  return reply(text,[{scope:scope?.kind||'whole-log',start,end,unit:shownUnit,label,issues,exercises:evidence}],navigationActions(refs.slice(0,3)),['What extra set information would make you more confident?','What about bench?']);
 }
 function answerScope(state,question,{asOf,unit='kg',history=[],weekStart=globalThis.LoadnoteWeekStart?.get?.()??0}={}){
  let q=clean(question);
  if(!validDay(asOf)||!q||Support.health(String(question||''))||/\b(?:what if|should i|can i|could i|build|create|draft|write|generate|schedule|cancel|delete|replace|swap|prescribe|save|apply|edit|increase|decrease|reduce|training max|1rm|one.rep max)\b/i.test(q))return null;
  let scope=importScope(q);
  const previous=(history||[]).filter(h=>h.role==='user').at(-1);
  if(!scope&&previous&&importScope(previous.content)&&/^(?:what about|and) (?:the |my )?(?:(?:previous|prior|first|second|third|latest) block|all (?:three |two |four |five )?blocks(?: together)?)\??$/i.test(q))scope=importScope(q.replace(/\bblocks?\b/i,'imported block'+(/\bblocks\b/i.test(q)?'s':'')));
  const window=historyWindow(q,asOf,weekStart);
  const countRequest=/\b(?:how many|total|count|summari[sz]e|summary|review|show|compare|how did|how much|progress|volume|tonnage|workload)\b/i.test(q);
  const follow=/^(?:what about|and)\s+/i.test(q);
  const planQuestion=/\b(?:program|plan|block)\b/i.test(q)&&/\b(?:did i (?:finish|complete)|(?:finished|completed|complete)\b|planned (?:vs\.?|versus|and) actual|actual (?:vs\.?|versus|and) planned|adherence)\b/i.test(q);
  const importedPlan=planQuestion&&!!scope;
  const planComparison=importedPlan||/\b(?:planned (?:vs\.?|versus|and) actual|actual (?:vs\.?|versus|and) planned|adherence)\b/i.test(q);
  const specific=exactNamed(state,q);
  const liftWords=/\b(?:squat|bench|deadlift|accessor\w*)\b/i.test(q)||variantRequest(q);
  // Retain existing named performance and four-week programming advice routes.
  // Exact count questions (including named movements) use the same tally.
  const directCount=/\b(?:how many|total|count)\b/i.test(q)&&/\b(?:sets?|reps?|workouts?|sessions?|holds?|training days)\b/i.test(q);
  if(volumeWord.test(q)&&liftNames.every(l=>new RegExp('\\b'+l+'\\b','i').test(q))&&/\baccessor\w*\b/i.test(q))return null;
  const explicitWindow=window&&(/\b(?:this|current|last|previous) (?:completed )?(?:training )?week\b|\b\d{1,3} completed (?:training )?weeks?\b/i.test(q)||directCount);
  if(scope){if(!(countRequest||follow||importedPlan||planComparison))return null;if((specific.length||liftWords)&&!directCount&&!importedPlan)return null;}
  else if(!explicitWindow||!(countRequest||planComparison)||(!directCount&&(specific.length||liftWords)))return null;
  const reply=(message,evidence=[],actions=[],followUps=[])=>({text:message,source:'Offline Coach · historical training summary',readOnly:true,evidence,intent:{topic:'historical-summary'},actions,followUps});
  if(window?.error)return reply(window.error);
  if(liftWords&&!specific.length)return reply('Name the exact saved exercise for this count. I will not substitute a different lift or combine competition and variation work.');
  if(specific.length>1)return reply('Choose one exact saved exercise for this count, or ask for the whole-log total.');
  let selection=null;
  if(specific.length){
   const e=specific[0].row,labels=[e.name,...(e.aliases||[])].map(normalize);
   const aliasSafe=!(state.exerciseCatalog||[]).some(x=>String(x.id)!==String(e.id)&&[x.name,...(x.aliases||[])].some(a=>labels.includes(normalize(a))));
   if(!aliasSafe)return reply('Multiple saved exercise identities share a name or alias. Confirm which exercise to review.');
   selection={id:e.id,name:e.name,labels,aliasSafe};
  }
  let workouts=Readiness.workoutsAt(state,asOf,null,true).workouts,selected=null;
  if(scope){selected=selectImports(workouts,scope);if(selected.error)return reply(selected.error);workouts=selected.workouts;}
  const start=window?.start||workouts[0]?.date||null,end=window?.end||workouts.at(-1)?.date||asOf;
  if(window)workouts=workouts.filter(w=>w.date>=start&&w.date<=end);
  const total=historyTally(workouts,selection),shownUnit=unit==='lb'?'lb':'kg';
  const fmt=v=>Number(v.toFixed(1)).toLocaleString('en-US');
  const line=t=>t.sessions+' saved workout(s), '+t.trainingDays+' training day(s), '+t.strengthSets+' completed strength set(s), '+t.reps+' reps, '+t.holds+' timed hold(s) ('+fmt(t.holdSeconds)+' seconds), '+t.cardioActivities+' cardio activity(ies). '+fmt(t.volumeKg*(shownUnit==='lb'?2.2046226218:1))+' '+shownUnit+' load × reps from '+t.weightedSets+' loaded sets. '+t.rpeSets+'/'+t.strengthSets+' strength sets have actual RPE.';
  const header=[selected?.title,window?.label,selection?.name].filter(Boolean).join(' · ');
  const lines=[header+(start?' ('+start+' to '+end+')':'')+'. '+line(total)];
  if(total.unmarked)lines.push(total.unmarked+' saved set(s) have unmarked completion and are not counted as completed.');
  if(total.excluded)lines.push(total.excluded+' incomplete, skipped, warm-up or invalid set entry/entries excluded.');
  const groups=[];
  if(selected){
   for(const b of selected.batches){
    const rows=b.workouts.filter(w=>!window||w.date>=start&&w.date<=end),t=historyTally(rows,selection);
    const bounds=rows.length?rows[0].date+' to '+rows.at(-1).date:'no records in this date window';
    groups.push({key:b.key,importedAt:b.importedAt,legacy:b.legacy,start:rows[0]?.date||null,end:rows.at(-1)?.date||null,total:t});
    if(selected.batches.length>1&&groups.length<=12)lines.push('Import '+groups.length+' ('+bounds+'): '+line(t));
   }
   if(groups.length>12)lines.push('All '+groups.length+' batches are included; only the first 12 summaries are shown.');
   if(selected.unknown.length)lines.push(selected.unknown.length+' imported workout(s) have no identifiable import timestamp; included only in the combined total.');
   if(groups.some(b=>b.legacy))lines.push('Older imports are grouped by saved import timestamp; that does not verify original program boundaries.');
   lines.push('Import order is save order, not necessarily training order. A saved import does not establish completion of its original program: unlinked future prescriptions, omitted rows and blank weeks are not performed work.');
  }
  let plan=null;
  if(planComparison&&start){
   try{
    const Schedule=typeof module==='object'&&module.exports?require('./schedule'):globalThis.LoadnoteSchedule;
    const records=Schedule.validate(state.scheduledSessions||[]),calendar=Schedule.list(records).filter(r=>r.date>=start&&r.date<=end);
    const confirmedIds=new Set(total.refs.map(r=>r.sessionId));
    const linked=calendar.filter(r=>workouts.some(w=>confirmedIds.has(String(w.id))&&w.sessionIntent?.schedule?.id===r.id&&w.date===r.date&&records.find(x=>x.id===r.id)?.revisions.some(v=>v.recordedAt===w.sessionIntent.schedule.revisionAt&&v.context.date===w.date)));
    plan={calendarSessions:calendar.length,linkedSavedSessions:linked.length,unlinkedCalendarSessions:calendar.length-linked.length};
    if(calendar.length)lines.push('Calendar in this date range: '+calendar.length+' plan record(s), '+linked.length+' with an explicitly linked saved workout in this scope, '+plan.unlinkedCalendarSessions+' without such a link. Skipped, cancelled, unconfirmed and future prescriptions are not actual sets.');
    else lines.push('No scheduled Calendar plan records overlap this history window.');
   }catch{lines.push('Calendar evidence could not be validated; no plan-completion totals are shown.');}
   lines.push('I cannot certify program adherence from imported workouts alone. Only an explicit workout-to-plan link supports a comparison; matching dates or similar exercise names are not enough.');
  }
  const weekly=[];
  if(/\b(?:weekly|week by week|each week|per week)\b/i.test(q)&&start){
   const ix=(new Date(start+'T12:00:00Z').getUTCDay()+6)%7,first=shift(start,-((ix-(Number.isInteger(weekStart)&&weekStart>=0&&weekStart<7?weekStart:0)+7)%7));
   for(let day=first;day<=end&&weekly.length<53;day=shift(day,7)){
    const a=day<start?start:day,b=shift(day,6)>end?end:shift(day,6);
    const t=historyTally(workouts.filter(w=>w.date>=a&&w.date<=b),selection);
    weekly.push({start:a,end:b,partial:a!==day||b!==shift(day,6),total:t});
    lines.push(a+' to '+b+(a!==day||b!==shift(day,6)?' (partial window)':'')+': '+(t.sessions?t.sessions+' workout(s), '+t.strengthSets+' strength sets, '+t.reps+' reps, '+t.holds+' holds.':'No confirmed work recorded; coverage unknown.'));
   }
   if(weekly.at(-1)?.end!==end)lines.push('Only the first 53 weekly windows are shown; the combined total includes every saved workout in scope.');
  }
  if(/\b(?:progress|compare|improv\w*)\b/i.test(q))lines.push('These workload totals alone do not establish strength gains. Ask about the same exact exercise, reps and recorded effort for a comparable performance review.');
  lines.push('Only saved actual work through '+asOf+' is counted. Missing or blank history is not proof of inactivity. '+(window?.partial?'This window includes the current training week through today; more work may still be logged. ':'')+'No workout or program changed.');
  return reply(lines.join('\n\n'),[{scope:scope?.kind||'whole-log',start,end,unit:shownUnit,total,batches:groups,weekly,plan,partial:!!window?.partial}],navigationActions(total.refs.slice().reverse()),scope?['Review all imported workouts','How many sets did I complete last week?']:['Review all imported workouts','How many sets did I complete this week?']);
 }
 const followUp=q=>/^(?:what about|and (?:what about )?)\s*(?:my\s+)?([\w -]+)\??[.!]?$/i.exec(q);
 function scopedRequest(question,history){
  const q=clean(question), turns=(history||[]).filter(h=>h.role==='user').slice(-8).map(h=>clean(h.content));
  const explicit=(s)=>(volumeWord.test(s)||/\b(?:add|cut|reduce|increase|keep)\b.{0,50}\bsets\b/i.test(s))&&(/\b(my|our|logged|recorded|squat|bench|deadlift|accessor\w*|last|past|weekly|review)\b/i.test(s))&&
   !(/^(?:what (?:is|are|does)|define|explain)\b/i.test(s)&&!/\b(?:my|our|logged|recorded)\b/i.test(s));
  const anchor=s=>explicit(s)||importScope(s)&&(progressWord.test(s)||/\b(?:review|summari[sz]e|summary|compare|what about|how many|show)\b/i.test(s))||
    /\bthat block\b/i.test(s)&&progressWord.test(s)&&turns.some(t=>importedWord.test(t));
  const f=followUp(q);
  if(f&&!anchor(q)){
   for(let i=turns.length-1;i>=0;i--){
    if(Support.health(turns[i]))break;
    if(anchor(turns[i]))return {q:turns[i],focus:f[1].trim(),imported:importScope(turns[i])||(/\bthat block\b/i.test(turns[i])?{kind:'latest'}:null),volume:explicit(turns[i]),follow:true};
    if(!followUp(turns[i]))break;
   }
  }
  if(!anchor(q))return null;
  return {q,focus:q,imported:importScope(q)||(/\bthat block\b/i.test(q)?{kind:'latest'}:null),volume:explicit(q)};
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
  const plannedIncrease=higherEffortRows.filter(r=>r.confirmed&&r.prescribedRpe!=null&&r.rpe<=r.prescribedRpe&&
    matches(r,(a,b)=>a.confirmed&&sameLoad(a,b)&&a.prescribedRpe!=null&&a.rpe<=a.prescribedRpe&&b.rpe-a.rpe>=1&&b.prescribedRpe-a.prescribedRpe>=b.rpe-a.rpe));
  if(recent.some(r=>r.confirmed&&r.prescribedRpe!=null&&r.rpe!=null&&r.rpe>r.prescribedRpe))return {direction:'review',signal:'above-prescribed-effort',reason:'Some recent actual RPE exceeded the verified prescribed target. Review the exact sets, recovery and current phase before changing volume.'};
  if(harder>=2&&plannedIncrease.length===higherEffortRows.length&&!improved)return {direction:'review',signal:'planned-effort-rise',reference:{sessionId:plannedIncrease.at(-1).workoutId,date:plannedIncrease.at(-1).date},reason:'Recorded effort rose alongside explicit prescribed RPE targets on comparable sets and did not exceed them. This may be an intentional effort progression, not evidence to cut volume. Review recovery and the current phase before changing work.'};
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
  let phase=null,ambiguous=false,protectedPhase=false,builderProgram=null;
  try{
   const Follow=typeof module==='object'&&module.exports?require('./coach-followthrough'):globalThis.LoadnoteCoachFollowthrough;
   const builders=Follow?.programs?.(state,asOf+'T23:59:59.999Z')?.filter(p=>p.kind==='reviewed-program'&&p.startDate<=asOf&&p.endDate>=asOf)||[];
   const selected=lifecycle.select(state,asOf);
   ambiguous=selected.status==='ambiguous'||builders.length>1||builders.length===1&&selected.selection==='active';
   if(builders.length===1&&!ambiguous){const p=builders[0];builderProgram={name:p.name,week:Math.floor((Date.parse(asOf)-Date.parse(p.startDate))/(7*86400000))+1};protectedPhase=builderProgram.week===4;}
   if(selected.selection==='active'&&!ambiguous){
    const p=selected.program,progress=lifecycle.progress(p,asOf);
    phase={name:p.name,label:progress.phaseLabel};
    protectedPhase=p.kind==='meet-cycle'||['deload','peaking','taper'].includes(progress.phase);
   }
   const report=continuity.conversation(state,{asOf,weekStartsOn:weekStart});
   const evidence=continuity.priorityEvidence(state,report,{phaseProtected:protectedPhase,ambiguous});
   const c=evidence.checkIn;
   const recovery=evidence.concern?'concern':c&&c.sleep==='adequate'&&c.soreness==='usual'&&c.fatigue==='usual'?'reported':'unknown';
   return {recovery,checkIn:c,fatigueReports:evidence.recent.fatigueReports.length,phase,protectedPhase,ambiguous,...(builderProgram?{builderProgram}:{})};
  }catch{return {recovery:'unknown',checkIn:null,fatigueReports:0,phase:null,protectedPhase:false,ambiguous:true};}
 }
 function guardedDirection(candidate,unmarked,context){
  if(!candidate||candidate.direction==='insufficient')return candidate;
  const reasons=[];
  if(unmarked)reasons.push(unmarked+' set entries have unmarked completion; comparable completed work is not established.');
  if(context.recovery==='concern')reasons.push('Recent recovery reports flag poor sleep, soreness or fatigue; review the check-in before changing volume.');
  if(context.protectedPhase||context.ambiguous)reasons.push('Preserve the reviewed phase and event timeline; resolve program context before changing volume.');
  if(candidate.direction==='increase'&&context.recovery==='unknown')reasons.push('Recovery is unknown; a low RPE is not proof of recovery.');
  if(context.builderProgram&&['increase','reduce'].includes(candidate.direction))reasons.push('Use the current four-week program’s dedicated reviewed workflow before changing its dose.');
  else if(candidate.direction==='increase'&&!context.phase&&!context.ambiguous)reasons.push('No single current reviewed phase is established.');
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
  const targetsFor=targetResolver(state,workouts,asOf);
  let ranges,title;
  const explicitWindow=historyWindow(request.q,asOf,weekStart);
  if(explicitWindow?.error)return result(explicitWindow.error);
  const historical=!!request.imported||!!explicitWindow;
  const todayIndex=(new Date(asOf+'T12:00:00Z').getUTCDay()+6)%7;
  const current=shift(asOf,-((todayIndex-(Number.isInteger(weekStart)&&weekStart>=0&&weekStart<7?weekStart:0)+7)%7));
  if(request.imported){
   const chosen=selectImports(workouts,request.imported);
   if(chosen.error)return result(chosen.error);
   workouts=chosen.workouts;
   if(!workouts.length)return result('No imported workouts were found in the saved log.');
   ranges=[workouts[0].date,workouts.at(-1).date];
   const window=historyWindow(request.q,asOf,weekStart);
   if(window?.error)return result(window.error);
   if(window){
    ranges=[window.start,window.end];
    workouts=workouts.filter(w=>w.date>=window.start&&w.date<=window.end);
   }
   title=chosen.title+' ('+ranges.join(' to ')+'). Only workouts in the requested import scope are counted.';
  }else if(historical){
   ranges=[explicitWindow.start,explicitWindow.end];
   title=explicitWindow.label+' ('+ranges.join(' to ')+').';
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
    const target=targetsFor(w,e,s);
    group.rows.push({date:w.date,workoutId:String(w.id),confirmed,reps:Number.isInteger(reps)&&reps>0?reps:null,weight:weight!==null&&weight>=0?weight:null,rpe:validEffort(rpe),prescribedRpe:target.value,targetOrigin:target.origin,targetGap:target.gap});
   }
   groups.set(key,group);
  }
  const entries=[...groups.values()], access=entries.filter(e=>!e.ambiguous&&(!e.role||['supplemental','assistance','isolation-rehab'].includes(e.role.role)));
  const specificLifts=liftNames.filter(l=>new RegExp('\\b'+l+'\\b','i').test(request.focus));
  const accessories=/\baccessor\w*\b/i.test(request.focus),scopeAll=request.volume&&!accessories&&!specificLifts.length&&!named.length;
  const selected=[],combined=accessories&&specificLifts.length===3;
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
   if(mapped.length>1||candidates.length>1){
    selected.push({name:lift,rows:[],unmarked:0,clarify:'Multiple distinct exercises matched. Name the exact lift or confirm its competition mapping.'});
    if(combined||scopeAll)selected.push(...candidates.filter(e=>!selected.includes(e)));
   }else selected.push(candidates[0]||{name:lift,rows:[],unmarked:0,...(combined?{clarify:'No uniquely identified competition movement in this window. Recorded variations, if any, are shown separately.'}:{})});
   if(combined&&!candidates.length)selected.push(...entries.filter(e=>!e.ambiguous&&e.role?.role==='close-variation'&&e.role.competitionLift===lift&&!selected.includes(e)));
  }
  if(accessories||scopeAll){
   selected.push({name:'All accessory work',aggregate:true,rows:access.flatMap(e=>e.rows),unmarked:access.reduce((n,e)=>n+e.unmarked,0)});
   if(!combined)selected.push(...access.filter(e=>!selected.includes(e)).sort((a,b)=>b.rows.length-a.rows.length||a.name.localeCompare(b.name)).slice(0,10));
  }
  if(scopeAll||combined){
   const variations=entries.filter(e=>e.role?.role==='close-variation'&&(!combined||!selected.includes(e)));
   if(variations.length)selected.push({name:combined?'Other close lift variations (separate)':'Close lift variations (separate)',aggregate:true,rows:variations.flatMap(e=>e.rows),unmarked:variations.reduce((n,e)=>n+e.unmarked,0)});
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
   const historicalRows=historical?e.rows.filter(r=>r.confirmed&&r.reps!==null):e.rows;
   const total=stats(historicalRows);
   const unknown=historicalRows.length-total.rpeSets;
   const noReps=historical?e.rows.filter(r=>r.confirmed&&r.reps===null).length:0;
   const targetContext=targetEvidence(historicalRows.filter(r=>r.confirmed)),note=(targetContext.targets?' '+targetText(targetContext):'')+(unknown?' '+unknown+' set(s) missing actual RPE.':'')+(e.unmarked?' '+e.unmarked+' saved set(s) did not retain a completion flag.'+(historical?' Excluded from completed totals.':''):'')+(noReps?' '+noReps+' confirmed entry/entries lack actual reps and are excluded from completed totals.':'');
   if(historical){
    let matched=null,sameReps=null;
    if(!e.aggregate){
     const byRep=new Map(),byEffort=new Map();
     for(const row of historicalRows)if(row.weight>0){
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
    lines.push(e.name+': '+tally(total)+' completed recorded work.'+note+(pair?' '+pair[0].date+' '+fmt(pair[0].weight)+' → '+pair[1].date+' '+fmt(pair[1].weight)+' for '+pair[0].reps+' reps'+
      (matched?' at the same logged RPE '+pair[0].rpe+'. '+(pair[1].weight>pair[0].weight?'Logged performance improved in this comparison.':'This comparison does not show a heavier load.'):'; effort did not match or was missing, so no like-for-like trend is established.'):' No like-for-like performance pair in this window.'));
    evidence.push({name:e.name,total,matched,sameReps,...(targetContext.targets?{targetEvidence:targetContext}:{})});
   }else{
    const earlier=e.rows.filter(r=>r.date<ranges[2]),recent=e.rows.filter(r=>r.date>=ranges[2]);
    const prior=stats(earlier),latest=stats(recent);
    const candidate=e.aggregate?null:volumeDirection(earlier,recent,ranges[2]);
    const decision=guardedDirection(candidate,e.unmarked,reviewContext);
    lines.push(e.name+': '+tally(prior)+' → '+tally(latest)+'.'+note+
      (decision?' '+({reduce:'Consider reducing',hold:'Keep the same',increase:'Consider increasing',insufficient:'Not enough evidence',review:'Review before changing volume'}[decision.direction])+': '+decision.reason:' Decide per exercise, not from the combined tonnage.'));
    const refs=[...new Map(e.rows.map(r=>[r.workoutId,{sessionId:r.workoutId,date:r.date}])).values()].reverse();
    evidence.push({name:e.name,prior,latest,decision,unmarked:e.unmarked,aggregate:!!e.aggregate,refs:refs.slice(0,3),...(targetContext.targets?{targetEvidence:targetContext}:{})});
   }
  }
  if(reviewContext?.checkIn){const c=reviewContext.checkIn;lines.push('Saved check-in '+c.date+': sleep '+c.sleep+', soreness '+c.soreness+', fatigue '+c.fatigue+'. These are reported observations, not a measured recovery score.');}
  if(reviewContext?.fatigueReports)lines.push('Recent logs include '+reviewContext.fatigueReports+' reported fatigue deviation(s).');
  if(combined&&access.length)lines.push('Accessory total includes all '+access.length+' exercises; ask for accessory volume or an exact exercise name for individual recommendations.');
  else if(access.length>10&&(accessories||scopeAll))lines.push('Accessory total includes all '+access.length+' exercises; the ten with most logged sets are listed. Ask by exercise name for the rest.');
  if(entries.some(e=>e.ambiguous))lines.push('Ambiguous exercise names were excluded; resolve them in Exercises.');
  lines.push(historical?'This is a historical comparison, not a current volume recommendation. No workout or program changed.':'Recommendations use logged sets, comparable work and actual effort, not tonnage alone. Check recovery and planned deloads, tapers or peaks before adjusting. No workout or program changed.');
  const actions=[];
  if(reviewContext?.recovery==='concern'||evidence.some(e=>e.decision?.direction==='review'&&e.decision.signal==='steady-low-effort'&&reviewContext?.recovery==='unknown'))actions.push({kind:'check-in',label:'Review recovery check-in'});
  if(reviewContext?.protectedPhase||reviewContext?.ambiguous)actions.push({kind:'programming',label:'Review training plan'});
  if(!historical&&evidence.length===1)actions.push(...navigationActions(evidence[0].refs||[]).slice(0,Math.max(0,4-actions.length)));
  return result(lines.join('\n\n'),[{ranges,unit:shownUnit,exercises:evidence,...(reviewContext?{reviewContext}:{})}],request.imported?['What about bench?','What about deadlift?']:['What about accessories?','What about squat?'],actions);
 }
 // Weekly evidence is a descriptive ledger, not a prescription. Compare
 // actual effort only on explicitly completed strength sets; imported targets
 // are retained as independent evidence (including target-only sets).
 const weeklyAnchor=q=>/\b(?:weekly|week[- ]by[- ]week|each week|per week|by week|week to week|week-to-week|every week)\b/i.test(q)&&(/\b(?:rpe|effort|intensity)\b/i.test(q)||/\b(?:break(?:down| down)|show|compare|chart)\b/i.test(q)&&/\b(?:volume|tonnage|sets|reps|workload|squat|bench|deadlift|accessor\w*)\b/i.test(q));
 function weeklyRequest(state,question,history){
  const q=clean(question);
  if(!q||Support.health(q)||/\b(?:what if|should i|can i increase|could i increase|build|create|draft|write|generate|schedule|cancel|delete|replace|swap|prescribe|save|apply|edit|increase my|reduce my|training max|1rm|one.rep max)\b/i.test(q))return null;
  if(weeklyAnchor(q)&&!(/^(?:what (?:is|are|does)|define|explain)\b/i.test(q)&&!/\b(?:my|logged|recorded|imported|imports)\b/i.test(q)))return {q,focus:q,scope:importScope(q)};
  const f=followUp(q);
  if(!f)return null;
  const turns=(history||[]).filter(h=>h.role==='user').slice(-8).map(h=>clean(h.content));
  const sequence=[];
  for(let i=turns.length-1;i>=0;i--){
   const t=turns[i];if(Support.health(t))break;
   if(weeklyAnchor(t)){
    let request={q:t,focus:t,scope:importScope(t)};
    for(const next of [...sequence.reverse(),q]){
     const focus=followUp(next)?.[1];if(!focus)return null;
     if(/\b(?:this|current|last|previous|past) (?:\d+ )?(?:completed )?(?:training )?weeks?\b/i.test(focus))request={...request,q:focus};
     else if(importScope(focus)||/\b(?:previous|prior|first|second|third|latest) block\b/i.test(focus))request={...request,scope:importScope(focus)||importScope(focus.replace(/\bblock\b/i,'imported block'))};
     else if(exactNamed(state,focus).length||/\b(?:squat|bench|deadlift|accessor\w*)\b/i.test(focus))request={...request,focus};
     else return null;
    }
    return request;
   }
   if(!followUp(t))break;sequence.push(t);
  }
  return null;
 }
 function answerWeekly(state,question,{asOf,unit='kg',history=[],weekStart=globalThis.LoadnoteWeekStart?.get?.()??0,weeklySelection=null,nextBlock=false}={}){
  const request=weeklySelection||weeklyRequest(state,question,history);if(!request||!validDay(asOf))return null;
  const reply=(message,evidence=[],actions=[],followUps=[])=>({text:message,source:'Offline Coach · weekly effort and volume',readOnly:true,exactLoggedVolume:true,evidence,actions,followUps,intent:{topic:'weekly-effort'}});
  const startOf=day=>shift(day,-(((new Date(day+'T12:00:00Z').getUTCDay()+6)%7-(Number.isInteger(weekStart)&&weekStart>=0&&weekStart<7?weekStart:0)+7)%7));
  const current=startOf(asOf),completedEnd=shift(current,-1);
  let workouts=Readiness.workoutsAt(state,asOf,null,true).workouts,title='Saved workout history';
  const targetsFor=targetResolver(state,workouts,asOf);
  if(request.scope){const selection=selectImports(workouts,request.scope);if(selection.error)return reply(selection.error);workouts=selection.workouts;title=selection.title;}
  const window=historyWindow(request.q,asOf,weekStart);if(window?.error)return reply(window.error);
  const additionallyCurrent=/\b(?:include|including|through) (?:this|current|the current) (?:training )?week\b/i.test(request.q);
  const explicitCurrent=!additionallyCurrent&&/\b(?:this|current) (?:training )?week\b/i.test(request.q);
  const includeCurrent=explicitCurrent||additionallyCurrent;
  const number=request.q.match(/\b(?:last|past|previous)\s+(\d{1,3})\s+(?:completed\s+)?(?:training\s+)?weeks?\b/i);
  // Unlike a rolling performance window, weekly comparisons use full training
  // weeks. Include a partial current week only when explicitly requested.
  let end=includeCurrent?asOf:completedEnd,start=number?shift(current,-7*Number(number[1])):explicitCurrent?current:window?.start||null;
  if(additionallyCurrent&&!number)start=null;
  if(!start)start=request.scope&&workouts.length?startOf(workouts[0].date):shift(current,-28);
  if(request.scope&&!window&&!includeCurrent&&workouts.length)end=shift(startOf(workouts.at(-1).date),6)<end?shift(startOf(workouts.at(-1).date),6):end;
  if(window&&!number&&!includeCurrent)end=window.end;
  if(nextBlock){
   const complete=workouts.filter(w=>w.date<=completedEnd);
   end=request.scope&&complete.length?shift(startOf(complete.at(-1).date),6):completedEnd;
   start=shift(end,-27);
  }
  if(start>end)return reply(title+'. No completed training week in this scope. Ask to include this week for its partial saved history.');
  const originalStart=start,earliest=shift(startOf(end),-77);
  if(start<earliest)start=earliest;
  title+=' · '+start+' to '+end+'. '+(includeCurrent?'Current week is partial.':'Current partial week excluded.')+(start!==originalStart?' Showing the latest 12 weeks of the requested range; use a specific import for earlier history.':'');
  const catalog=state.exerciseCatalog||[],roles=Readiness.list(state.exerciseRoles||[]),groups=new Map();let unidentified=0;
  for(const w of workouts.filter(w=>w.date>=start&&w.date<=end))for(const e of w.exercises||[]){
   if(!e||['cardio','practice','timed','duration'].includes(e.type)||e.trackBy==='duration')continue;
   const owners=catalog.filter(c=>c?.id!=null&&[c.name,...(c.aliases||[])].some(n=>normalize(n)===normalize(e.name)));
   const id=e.exerciseId!=null?String(e.exerciseId):owners.length===1?String(owners[0].id):null;
   const saved=catalog.find(c=>String(c.id)===id);
   if(!saved){unidentified++;continue;}
   const explicit=roles.find(r=>String(r.exerciseId)===id),g=groups.get(id)||{id,name:saved.name,role:explicit||Readiness.suggestion(saved.name),mapped:!!explicit,rows:[],excluded:[]};
   for(const s of e.sets||[]){
    if(!done(s))continue;
    const reps=numericEvidence(s.reps),kg=numericEvidence(s.weight);
    if((s.done!==true&&s.completed!==true)||!Number.isInteger(reps)||reps<1){g.excluded.push(w.date);continue;}
    const target=targetsFor(w,e,s);
    g.rows.push({date:w.date,workoutId:String(w.id),confirmed:true,reps,weight:kg!==null&&kg>0?kg:null,rpe:validEffort(numericEvidence(s.rpe)),prescribedRpe:target.value,targetOrigin:target.origin,targetGap:target.gap});
   }
   groups.set(id,g);
  }
  const selected=[],issues=[],entries=[...groups.values()],named=exactNamed(state,request.focus).filter(h=>!liftNames.includes(h.label));
  const blank=(name,id=null)=>({name,id,rows:[],excluded:[]});
  const add=g=>{if(!selected.some(x=>x.id===g.id&&x.name===g.name))selected.push(g);};
  const aggregate=(name,items)=>({...blank(name),aggregate:true,rows:items.flatMap(g=>g.rows),excluded:items.flatMap(g=>g.excluded)});
  if(variantRequest(request.focus)&&!named.some(h=>namedLiftLabel(h.label)))return reply('Name the exact saved exercise for that variation. I will not substitute a different lift.');
  for(const h of named){
   const id=String(h.row.id);
   if(named.some(other=>other!==h&&other.label===h.label)||catalog.some(c=>String(c.id)!==id&&normalize(c.name)===normalize(h.row.name)))return reply('Multiple saved identities share this exercise name or alias. Confirm which exercise to review.');
   add(groups.get(id)||blank(h.row.name,id));
  }
  const main=liftNames.filter(l=>new RegExp('\\b'+l+'\\b','i').test(request.focus)&&!named.some(h=>phrase(h.label,l))),access=/\baccessor\w*\b/i.test(request.focus);
  const combined=main.length===3&&access;
  for(const lift of main){
   const mapping=roles.filter(r=>r.role==='competition'&&r.competitionLift===lift);
   const candidates=mapping.length?mapping.map(r=>groups.get(String(r.exerciseId))||blank(catalog.find(c=>String(c.id)===String(r.exerciseId))?.name||lift,String(r.exerciseId))):entries.filter(g=>!g.mapped&&g.role?.role==='competition'&&g.role.competitionLift===lift);
   if(candidates.length!==1){issues.push(lift+': '+(candidates.length?'Multiple distinct lifts match; shown separately. Confirm competition mapping.':'No uniquely identified competition movement.'));for(const c of candidates)add(c);}
   else add(candidates[0]);
   if(!candidates.length){const variants=entries.filter(g=>g.role?.role==='close-variation'&&g.role.competitionLift===lift).sort((a,b)=>b.rows.length-a.rows.length||a.name.localeCompare(b.name));for(const v of variants.slice(0,3)){add(v);issues.push(v.name+' is a variation only, not competition '+lift+' evidence.');}if(variants.length>3)issues.push('Showing the three '+lift+' variations with most logged sets. Name another exact variation to review it individually.');}
  }
  if(access){
   const accessories=entries.filter(g=>!g.role||['supplemental','assistance','isolation-rehab'].includes(g.role.role));
   add(aggregate('All accessory work',accessories));
   if(nextBlock){
    for(const g of accessories.slice().sort((a,b)=>b.rows.length-a.rows.length||a.name.localeCompare(b.name)).slice(0,6))add(g);
    if(accessories.length>6)issues.push('Individual accessory review shows the six with most recorded sets; name another exact exercise to review it.');
   }
  }
  if(combined){const variants=entries.filter(g=>g.role?.role==='close-variation'&&!selected.some(s=>s.id===g.id));if(variants.length)add(aggregate('Other close lift variations (separate)',variants));}
  if(!selected.length&&!main.length&&!named.length&&!access)add(aggregate('All identified strength work',entries));
  if(!selected.length)return reply(title+'\n\n'+issues.join(' ')+' Name an exact saved exercise.');
  const shownUnit=unit==='lb'?'lb':'kg',fmt=kg=>Number((kg*(shownUnit==='lb'?2.2046226218:1)).toFixed(1)).toLocaleString('en-US')+' '+shownUnit;
  const range=(rows,key)=>{const values=rows.map(r=>r[key]).filter(v=>v!=null);return values.length?[Math.min(...values),Math.max(...values)]:null;};
  const rangeText=v=>v?(v[0]===v[1]?String(v[0]):v.join('–')):'not recorded';
  const compare=(prior,recent)=>{
   const best=rows=>{const map=new Map();for(const r of rows){if(r.rpe==null||!(r.weight>0))continue;const k=r.reps+':'+r.rpe;if(!map.has(k)||map.get(k).weight<r.weight)map.set(k,r);}return map;};
   const a=best(prior),b=best(recent),pairs=[];for(const [k,r] of b)if(a.has(k))pairs.push([a.get(k),r]);
   return {higher:pairs.filter(([a,b])=>b.weight>a.weight+0.00001).length,same:pairs.filter(([a,b])=>Math.abs(b.weight-a.weight)<=0.00001).length,lower:pairs.filter(([a,b])=>b.weight<a.weight-0.00001).length,pairs};
  };
  const lines=[title,...issues],exercises=[],refs=[];
  for(const g of selected){
   lines.push(g.name+(g.aggregate?' (aggregate; not a like-for-like lift comparison)':''));
   const weekly=[];let prior=[];
   for(let day=start;day<=end;day=shift(day,7)){
    const last=shift(day,6),stop=last>end?end:last,rows=g.rows.filter(r=>r.date>=day&&r.date<=stop),total=stats(rows),targets=targetEvidence(rows),targetRange=range(rows,'prescribedRpe'),actualRange=range(rows,'rpe'),excluded=g.excluded.filter(d=>d>=day&&d<=stop).length,matched=g.aggregate?null:compare(prior,rows),partial=stop!==last||day===current;
    const calendarTargets=rows.filter(r=>r.targetOrigin==='calendar').length,unverifiedTargets=rows.filter(r=>r.targetGap).length;
    const record={start:day,end:stop,partial,total,targets,calendarTargets,unverifiedTargets,targetRange,actualRange,missingActual:rows.length-total.rpeSets,missingTarget:rows.length-targets.targets,excluded,matched};weekly.push(record);prior=rows;
    const date=day+' to '+stop+(partial?' (partial)':'');
    if(!rows.length){lines.push(date+': No confirmed strength work recorded; coverage unknown.'+(excluded?' '+excluded+' unconfirmed or missing-rep entries excluded.':''));continue;}
    let line=date+': '+total.sets+' sets / '+total.reps+' reps / '+(total.weightedSets?fmt(total.volumeKg)+' load × reps':'no loaded tonnage')+(total.weightedSets<total.sets?' ('+total.weightedSets+' loaded sets)':'')+'. Target RPE '+rangeText(targetRange)+' ('+targets.targets+'/'+total.sets+'); actual RPE '+rangeText(actualRange)+' ('+total.rpeSets+'/'+total.sets+').';
    if(targets.paired)line+=' Paired: '+targets.below+' below, '+targets.at+' at, '+targets.above+' above target.';
    if(targets.unknown)line+=' '+targets.unknown+' target-only; actual unknown.';
    if(calendarTargets)line+=' '+calendarTargets+' exact saved Calendar targets.';
    if(unverifiedTargets)line+=' '+unverifiedTargets+' linked set(s) without verified comparable target; excluded from effort pairing.';
    if(excluded)line+=' '+excluded+' unconfirmed or missing-rep entries excluded.';
    if(matched?.pairs.length)line+=' Same reps and actual RPE vs prior week: '+matched.higher+' heavier, '+matched.same+' unchanged, '+matched.lower+' lighter matched signatures (heaviest recorded set per signature).';
    else if(!g.aggregate&&weekly.length>1)line+=' No like-for-like performance match vs prior week.';
    lines.push(line);
    refs.push(...rows.map(r=>({sessionId:r.workoutId,date:r.date})));
   }
   if(!g.aggregate){const observed=weekly.filter(w=>w.targetRange);if(observed.length>=2){const first=observed[0],last=observed.at(-1);if(last.targetRange[0]>first.targetRange[0]&&last.targetRange[1]>first.targetRange[1])lines.push('Prescribed target range rose from '+rangeText(first.targetRange)+' to '+rangeText(last.targetRange)+'. This may be an intentional intensity progression, not proof of fatigue or adherence.');}}
   exercises.push({id:g.id,name:g.name,aggregate:!!g.aggregate,weekly,...(nextBlock?{rows:g.rows}: {})});
  }
  if(unidentified)lines.push(unidentified+' exercise record(s) without a unique saved identity excluded.');
  lines.push('Only explicitly completed strength sets with known actual reps count. Target RPE is not actual effort; ranges describe recorded sets, not averaged effort across unlike work. A higher target, harder set or increased tonnage alone does not establish fatigue or strength gain. Missing history is not zero. Check current phase and recovery before any adjustment. No workout or program changed.');
  return reply(lines.join('\n\n'),[{scope:request.scope?.kind||'whole-log',start,end,unit:shownUnit,exercises,issues,unidentified}],navigationActions([...new Map(refs.map(r=>[r.sessionId,r])).values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3)),['What about bench?','What about accessories?','What about this week?']);
 }

 // A next-block review is a decision aid, not a program generator. Reuse
 // the weekly ledger's exact identity, completed-set and import safeguards.
 const doseQuestion=q=>/^(?:should|can|could|would) (?:i|we)\b/i.test(q)&&/\b(?:add|drop|cut|reduce|increase|decrease|remove|keep|hold|fewer|more|less|same)\b/i.test(q)&&/\b(?:sets?|volume|workload)\b/i.test(q);
 const nextBlockAnchor=q=>/\b(?:next|upcoming|following)[ -](?:training )?(?:block|cycle)\b/i.test(q)&&(/\b(?:recommend\w*|suggest\w*|adjust\w*|change\w*|focus|prioriti[sz]\w*|review)\b/i.test(q)||doseQuestion(q));
 function nextBlockRequest(state,question,history){
  const q=clean(question),blocked=s=>Support.health(s)||Support.kind(s)==='urgent-support'||/\b(?:what if|hypothetical|suppose|build|create|generate|schedule|cancel|delete|replace|swap|save|apply|edit|remember|forget|prescribe|today|current set|live workout)\b/i.test(s);
  if(!q||blocked(q))return null;
  const named=s=>exactNamed(state,s).length||/\b(?:squat|bench|deadlift|accessor\w*)\b/i.test(s)||variantRequest(s);
  const focusName=s=>{
   if(!variantRequest(s)||exactNamed(state,s).length)return s;
   // A natural exact variant phrase can refer to the competition-prefixed
   // saved name, but not to a different variant or multiple matching rows.
   const hits=(state.exerciseCatalog||[]).filter(e=>/^competition /i.test(e.name||'')&&variantRequest(e.name)&&phrase(s,e.name.replace(/^competition /i,'')));
   return hits.length===1?s+' '+hits[0].name:s;
  };
  const defaultFocus='squat bench deadlift accessories';
  const explicit=s=>nextBlockAnchor(s)&&(/\b(?:recommend\w*|suggest\w*)\b/i.test(s)||named(s));
  const scopeFollow=s=>importScope(s)||(/\b(?:previous|prior|first|second|third|latest) block\b/i.test(s)?importScope(s.replace(/\bblock\b/i,'imported block')):null);
  const turns=(history||[]).filter(h=>h.role==='user').slice(-8).map(h=>clean(h.content));
  const direct=nextBlockAnchor(q),f=followUp(q);
  if(!direct&&!f)return null;
  // Keep the older performance follow-through when its question is anchored
  // to performance only. An explicit detailed review or a weekly anchor opts in.
  let prior=null,pending=[];
  for(let i=turns.length-1;i>=0;i--){
   const t=turns[i];if(blocked(t))break;
   if(nextBlockAnchor(t)||weeklyAnchor(t)){
    const resolved=nextBlockAnchor(t)?nextBlockRequest(state,t,turns.slice(0,i).map(content=>({role:'user',content}))):null;
    if(nextBlockAnchor(t)&&!resolved)break;
    prior=resolved?{...resolved,next:true}:{focus:named(t)?t:defaultFocus,scope:importScope(t),next:false};
    for(const turn of pending.reverse()){
     const focus=followUp(turn)?.[1];if(!focus){prior=null;break;}
     const scope=scopeFollow(focus);
     if(scope)prior.scope=scope;else if(named(focus))prior.focus=focus;else {prior=null;break;}
    }
    break;
   }
   if(!followUp(t))break;pending.push(t);
  }
  if(direct){
   if(!explicit(q)&&!prior&&!(turns.length===0&&/^what should (?:i|we) change (?:for (?:my |the )?)?next (?:training )?(?:block|cycle)[?!.]*$/i.test(q)))return null;
   return {q,focus:named(q)?focusName(q):prior?.focus||defaultFocus,scope:importScope(q)||prior?.scope||null};
  }
  if(!prior?.next)return null;
  const focus=f[1],scope=scopeFollow(focus);
  if(scope)return {q,focus:prior.focus,scope};
  return named(focus)?{q,focus:focusName(focus),scope:prior.scope}:null;
 }
 function answerNextBlock(state,question,opts={}){
  const request=nextBlockRequest(state,question,opts.history||[]);if(!request||!validDay(opts.asOf))return null;
  const reply=(message,evidence=[],actions=[],followUps=[])=>({text:message,source:'Offline Coach · next-block recommendations',readOnly:true,exactLoggedVolume:true,evidence,actions,followUps,intent:{topic:'next-block-recommendations'}});
  const ledger=answerWeekly(state,question,{...opts,weeklySelection:request,nextBlock:true});
  if(!ledger?.evidence?.length)return reply(ledger?.text||'No saved completed strength evidence. Review the training log first. No program changed.');
  const data=ledger.evidence[0],ctx=volumeReviewContext(state,{asOf:opts.asOf,weekStart:opts.weekStart??globalThis.LoadnoteWeekStart?.get?.()??0});
  const weekStart=opts.weekStart??globalThis.LoadnoteWeekStart?.get?.()??0,dayIndex=(new Date(opts.asOf+'T12:00:00Z').getUTCDay()+6)%7;
  const current=shift(opts.asOf,-((dayIndex-(Number.isInteger(weekStart)&&weekStart>=0&&weekStart<7?weekStart:0)+7)%7));
  const historical=data.end!==shift(current,-1);
  const contextReasons=[];
  if(historical)contextReasons.push('The requested import ends before the latest completed training week.');
  if(ctx.protectedPhase||ctx.ambiguous)contextReasons.push('Preserve the reviewed phase and event timeline; resolve program context.');
  else if(ctx.builderProgram)contextReasons.push('Current reviewed program: '+ctx.builderProgram.name+' (week '+ctx.builderProgram.week+'); use its dedicated program review before adjusting workload.');
  else if(!ctx.phase)contextReasons.push('No single active reviewed phase is established.');
  if(ctx.recovery==='concern')contextReasons.push('Recent recovery reports flag poor sleep, soreness or fatigue.');
  else if(ctx.recovery!=='reported')contextReasons.push('Current recovery is unknown.');
  if(data.unidentified||data.issues.some(i=>/Multiple distinct lifts match|No uniquely identified competition movement/i.test(i)))contextReasons.push('Confirm unresolved competition-lift or exercise identities.');
  // A current phase by itself does not establish that the selected historical
  // movement belongs to that program. Require exact future scheduled identity
  // before proposing a change in dose, even when the history is complete.
  const plannedIds=new Set();let phaseAllowsDoseReview=false;
  try{
   const lifecycle=typeof module==='object'&&module.exports?require('./program-lifecycle'):globalThis.LoadnoteProgramLifecycle;
   const schedule=typeof module==='object'&&module.exports?require('./schedule'):globalThis.LoadnoteSchedule;
   const selected=lifecycle.select(state,opts.asOf);
   if(selected.selection==='active'&&!selected.startedEarly){
    phaseAllowsDoseReview=['accumulation','strength','hypertrophy'].includes(lifecycle.progress(selected.program,opts.asOf).phase);
    const records=schedule.rows(state.scheduledSessions||[],state.workouts||[],{asOf:opts.asOf});
    for(const r of records.filter(r=>r.state==='scheduled'&&r.date>=opts.asOf&&r.id.startsWith(selected.program.prefix))){
     for(const e of r.prescription?.plannedExercises||[])if(e.exerciseId!=null)plannedIds.add(String(e.exerciseId));
    }
   }
  }catch{/* No validated current schedule; dose changes stay blocked. */}
  const lines=['Next-block review · '+data.start+' to '+data.end+' (completed training weeks; current partial week excluded). '+(request.scope?'Requested saved import scope.':'Saved workout history.'),'Confidence describes the available evidence, not a prediction or guarantee. '+(contextReasons.length?contextReasons.join(' ')+' Keep the reviewed plan unchanged until context is resolved.':'Current reviewed phase: '+ctx.phase.label+'. Recent self-reported recovery is usual; that is not measured readiness.')];
  const evidence=[],actions=[],unit=data.unit,fmt=v=>Number((v*(unit==='lb'?2.2046226218:1)).toFixed(1)).toLocaleString('en-US');
  const sum=(weeks,key)=>weeks.reduce((n,w)=>n+w.total[key],0);
  const range=x=>x?(x[0]===x[1]?String(x[0]):x.join('–')):'unknown';
  for(const g of data.exercises){
   const weeks=g.weekly,older=weeks.slice(0,2),newer=weeks.slice(2),total=sum(weeks,'sets'),actual=sum(weeks,'rpeSets'),paired=weeks.reduce((n,w)=>n+w.targets.paired,0),targets=weeks.reduce((n,w)=>n+w.targets.targets,0),above=newer.reduce((n,w)=>n+w.targets.above,0),excluded=weeks.reduce((n,w)=>n+w.excluded,0),matched=weeks.reduce((o,w)=>({higher:o.higher+(w.matched?.higher||0),same:o.same+(w.matched?.same||0),lower:o.lower+(w.matched?.lower||0)}),{higher:0,same:0,lower:0});
   const first=weeks[0]?.targetRange,last=weeks.at(-1)?.targetRange,targetRamp=!!(first&&last&&last[0]>first[0]&&last[1]>first[1]);
   const priorSets=sum(older,'sets'),recentSets=sum(newer,'sets'),priorReps=sum(older,'reps'),recentReps=sum(newer,'reps'),priorVolume=sum(older,'volumeKg'),recentVolume=sum(newer,'volumeKg');
   const complete=weeks.length===4&&weeks.every(w=>w.total.sets>0&&w.total.rpeSets===w.total.sets&&w.total.weightedSets===w.total.sets&&!w.excluded)&&!excluded;
   const raw=complete&&!g.aggregate?volumeDirection(g.rows.filter(r=>r.date<weeks[2].start),g.rows.filter(r=>r.date>=weeks[2].start),weeks[2].start):null;
   let direction='review',confidence='limited',reason='',next='';
   if(!total){reason='No confirmed strength sets in this window; missing history is not zero.';next='Confirm the exact movement and log completed work before reviewing this lift.';}
   else if(g.aggregate){reason='Combined exercise totals are useful workload context but do not establish a like-for-like performance or fatigue trend.';next='Review individual exercises; do not add or remove accessory sets as a group.';}
   else if(ctx.protectedPhase||ctx.ambiguous||historical){reason='The current phase or historical scope limits a safe change.';next='Preserve the reviewed program and compare current completed work before changing this movement.';}
   else if(ctx.recovery==='concern'){reason='Recovery concerns outweigh an isolated performance or volume signal.';next='Review recovery and the current training phase before adding work; no automatic reduction.';}
   else if(above&&paired){reason=above+' recent paired set(s) exceeded the prescribed target. This is a review signal, not proof of fatigue.';confidence=complete?'moderate':'limited';next='Inspect the exact sets and confirm intended versus achieved effort before adjusting load or sets.';}
   else if(!complete){reason='Comparable actual effort, loaded sets or completion evidence is missing in at least one of the four weeks.'+(!priorSets||!recentSets?' An empty period means no recorded work, not proof that the lift was omitted.':'');next='Retain the reviewed progression; record exact completed reps, load and actual RPE (including top sets and back-offs) before a workload decision.';}
   else if(targetRamp&&(raw?.signal==='planned-effort-rise'||raw?.direction==='reduce'||raw?.direction==='increase')){
    confidence='moderate';reason='Prescribed effort increased across the window; a harder planned week is not evidence to cut or add volume.';next='Compare only equivalent reps and actual effort, and reassess after the planned progression.';
   }else if(matched.higher&&matched.lower){confidence='moderate';reason='Like-for-like weekly comparisons are mixed; a consistent performance direction is not established.';next='Keep the reviewed dose unchanged and repeat matching work before reassessing.';}
   else if(raw?.direction==='hold'&&!matched.lower){
    direction=plannedIds.has(g.id)?'hold':'review';confidence=contextReasons.length||!plannedIds.has(g.id)?'moderate':'strong';reason=raw.reason;next=plannedIds.has(g.id)?'Keep the reviewed workload; compare the next equivalent sessions. Do not add sets just because load increased.':'Confirm this exact movement belongs in the next reviewed plan; do not infer a future dose from past work.';
   }else if(raw?.direction==='increase'||raw?.direction==='reduce'){
    confidence='moderate';
    // Volume changes need explicit context, full paired target coverage, and
    // no target ramp, conflicting comparisons or ambiguous exercise identities.
    if(contextReasons.length||!phaseAllowsDoseReview||!plannedIds.has(g.id)||paired!==total||targetRamp||matched.lower&&raw.direction==='increase'){
     reason=(raw.direction==='increase'?'Comparable work was steady at low actual RPE.':'Repeated comparable work took higher actual effort.')+' The missing or conflicting target, exact planned movement, phase or recovery context prevents a workload change.';next='Review the exact sets and confirm the intended effort and phase first.';
    }else if(raw.direction==='increase'&&!newer.every(w=>w.targets.below===w.total.sets)){
     reason='Steady low RPE alone does not justify additional volume when prescribed effort is being met.';next='Keep the reviewed dose and reassess against the next planned target.';direction='hold';
    }else{
     direction=raw.direction;confidence='strong';reason=raw.reason;next=direction==='increase'?'Consider a one-set trial on this exact movement only, if the next reviewed phase calls for more work; reassess before repeating.':'Consider a small reduction in this exact movement’s workload after reviewing the intended phase. Reassess comparable sets before further changes.';
    }
   }else{confidence='moderate';reason=raw?.reason||'The completed evidence does not establish a consistent matched performance signal.';next='Keep the reviewed workload and repeat comparable work before changing it.';}
   const decision={direction,confidence,reason,next,exactUpcomingMovement:plannedIds.has(g.id)};
   const calendarTargets=g.rows.filter(r=>r.targetOrigin==='calendar').length,unverifiedTargets=g.rows.filter(r=>r.targetGap).length;
   const effort=actual+'/'+total+' actual RPE; '+paired+'/'+targets+' prescribed sets paired'+(above?', '+above+' above target in recent weeks':'')+'.'+(calendarTargets?' '+calendarTargets+' exact saved Calendar targets.':'')+(unverifiedTargets?' '+unverifiedTargets+' linked set(s) lack a verified comparable scheduled target; excluded from effort pairing.':'');
   const trend=targetRamp?' Target range '+range(first)+' → '+range(last)+'; prescribed progression is not achieved effort.':'';
   const example=weeks.slice().reverse().flatMap(w=>w.matched?.pairs||[])[0];
   const performance=g.aggregate?'':(' Matched signatures: '+matched.higher+' heavier, '+matched.same+' unchanged, '+matched.lower+' lighter'+(!matched.higher&&!matched.same&&!matched.lower?' (no like-for-like match)':'')+'.'+(example?' Example: '+example[0].date+' '+fmt(example[0].weight)+' → '+example[1].date+' '+fmt(example[1].weight)+' '+unit+' for '+example[0].reps+' reps @ actual RPE '+example[0].rpe+'.':''));
   lines.push(g.name+' — '+({hold:'Hold reviewed workload',review:'Review before changing',increase:'Consider increasing',reduce:'Consider reducing'}[direction])+' ('+confidence+' evidence). '+priorSets+' → '+recentSets+' recorded sets; '+priorReps+' → '+recentReps+' reps; '+(sum(older,'weightedSets')&&sum(newer,'weightedSets')?fmt(priorVolume)+' → '+fmt(recentVolume)+' '+unit+' load × reps.':'loaded tonnage not comparable.')+' '+effort+trend+performance+' '+reason+' '+next);
   const {rows,...publicGroup}=g;evidence.push({...publicGroup,decision,priorSets,recentSets,priorReps,recentReps,priorVolume,recentVolume,actual,paired,targets,above,matched,targetRamp});
  }
  lines.push(...data.issues);
  if(ctx.recovery==='concern'||ctx.recovery==='unknown')actions.push({kind:'check-in',label:'Review recovery check-in'});
  if(contextReasons.length||ctx.phase)actions.push({kind:'programming',label:'Review training plan'});
  actions.push(...ledger.actions.slice(0,Math.max(0,4-actions.length)));
  lines.push('These are review suggestions, not changes to your program, a readiness prediction or medical advice. No workout or program changed.');
  return reply(lines.join('\n\n'),[{...data,exercises:evidence,reviewContext:{...ctx,historical},contextReasons}],actions,['What about squat?','What about bench?','What about accessories?']);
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
 return {targetResolver,resolve,resolveExact,inspect,answer,answerPerformance,answerCoachingFollowthrough,answerScope,answerPeriod,answerVolume,answerWeekly,answerNextBlock,navigationActions,insight,answerInsight,volumeReviewContext};
});
