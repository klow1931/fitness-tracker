/* Bounded, session-only training dialogue. User turns identify the movement;
 * current corrected saved workouts supply all performance evidence.
 * No writes, prescriptions, online model, or assistant-message fact recall.
 */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./coach-training-history'),require('./decision-readiness'),require('./coach-support'));
 else root.LoadnoteCoachTrainingConversation=factory(root.LoadnoteCoachTrainingHistory,root.LoadnoteReadiness,root.LoadnoteCoachSupport);
})(typeof globalThis!=='undefined'?globalThis:this,function(History,Readiness,Support){
 'use strict';
 const clean=value=>String(value??'').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
 const normalize=value=>clean(value).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const names=row=>[row.name,...(Array.isArray(row.aliases)?row.aliases:[])];
 const bare={bench:['bench','bench press'],squat:['squat','barbell squat'],deadlift:['deadlift','barbell deadlift']};
 const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
 const amountPattern='(?:\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\\s*(?:pounds?|lbs?|kilograms?|kgs?)';
 const timePattern='(?:next time|next (?:workout|session)|on my next session)';
 const noRoute=q=>q.length>500||Support.health(q)||Support.kind(q)==='urgent-support'||/\b(?:build|create|draft|save|delete|cancel|schedule|replace|swap|remember|prescribe|override|edit|apply)\b/i.test(q);
 function select(state,requested,asOf){
  const label=normalize(requested).replace(/^my /,'');
  const entries=(state.exerciseCatalog||[]).filter(e=>e?.id!=null&&typeof e.name==='string'&&e.name.trim());
  let rows=entries.filter(e=>names(e).some(n=>normalize(n)===label));
  // Bare lift names can use a currently confirmed competition mapping.
  // Explicit variants are never substituted with a different movement.
  if(Object.hasOwn(bare,label)){
   const roles=Readiness.list(state.exerciseRoles||[],asOf+'T23:59:59.999Z').filter(r=>r.role==='competition'&&r.competitionLift===label);
   if(roles.length)rows=entries.filter(e=>roles.some(r=>String(r.exerciseId)===String(e.id)));
   else rows=entries.filter(e=>names(e).some(n=>bare[label].includes(normalize(n))));
   if(roles.length>1)return {clarify:'More than one competition '+label+' is mapped. Name the exact saved exercise before comparing its history.'};
  }
  rows=[...new Map(rows.map(e=>[String(e.id),e])).values()];
  if(rows.length!==1)return {clarify:rows.length?'More than one saved exercise matches "'+requested+'". Use one exact exercise name or resolve duplicate names in Exercises.':'I could not identify "'+requested+'" as one saved exercise. What exact exercise name is in your log?'};
  const row=rows[0];
  if(entries.some(e=>String(e.id)!==String(row.id)&&normalize(e.name)===normalize(row.name)))return {clarify:'Multiple saved exercises share the name '+row.name+'. Resolve the duplicate names in Exercises before comparing.'};
  return {exerciseId:String(row.id),name:row.name,aliases:names(row)};
 }
 function historyRequest(q){
  const plain=q.replace(/[?!.]+$/,'').trim();
  let m=plain.match(/^(?:what|how much) (?:did i|have i) (?:log(?:ged)? (?:for )?|lift(?:ed)? (?:for )?)?(.+?) (today|last time|in my last (?:workout|session))$/i);
  if(m)return {name:m[1],today:m[2].toLowerCase()==='today',direct:true};
  m=plain.match(/^what (?:was|were) my (?:last|latest|most recent) (.+?) (?:workout|session|sets?|performance)$/i)||
    plain.match(/^(?:show|review|tell me about) (?:me )?(?:my )?(.+?) (?:history|last (?:workout|session))$/i);
  if(m)return {name:m[1],today:false};
  return null;
 }
 function suggestion(q){
  let plain=q.replace(/[?!.]+$/,'').trim().replace(/^(?:and|so|then)\s+/i,'');
  const time=new RegExp('\\s+'+timePattern+'$','i');
  const timed=time.test(plain);plain=plain.replace(time,'');
  if(/^what should i do$/i.test(plain)&&timed)return {direction:'review'};
  if(/^(?:should|can|could) i (?:go|lift) (?:heavier|lighter)$/i.test(plain)&&timed)return {direction:/heavier/i.test(plain)?'increase':'reduce'};
  if(/^(?:should|can|could) i (?:keep|repeat|stay at|stick with) (?:the same|that|this|my current) (?:weight|load)$/i.test(plain))return {direction:'hold'};
  let m=plain.match(new RegExp('^(?:should|can|could) i (add|increase by|go up(?: by)?|reduce by|drop|go down(?: by)?) ('+amountPattern+')(?: (?:on|for) (?:my )?(.+))?$','i'));
  if(m){
   const parsed=m[2].match(/^(\d+(?:\.\d+)?|[a-z]+)\s*(pounds?|lbs?|kilograms?|kgs?)$/i);
   const value=words[parsed[1].toLowerCase()]??Number(parsed[1]);
   if(!Number.isFinite(value)||value<=0)return null;
   return {direction:/^(?:reduce|drop|go down)/i.test(m[1])?'reduce':'increase',amount:value,unit:/^(?:pound|lb)/i.test(parsed[2])?'lb':'kg',name:m[3]};
  }
  m=plain.match(/^(?:should|can|could) i (increase|raise|reduce|lower|keep) (?:the |my )?(.+?) (?:weight|load)$/i);
  if(m)return {direction:/^(?:increase|raise)$/i.test(m[1])?'increase':/^(?:reduce|lower)$/i.test(m[1])?'reduce':'hold',name:m[2]};
  m=plain.match(/^(?:should|can|could) i (increase|raise|reduce|lower|keep|add) (?:the |my )?(?:weight|load)$/i);
  if(m)return {direction:/^(?:increase|raise|add)$/i.test(m[1])?'increase':/^(?:reduce|lower)$/i.test(m[1])?'reduce':'hold'};
  m=plain.match(new RegExp('^would ('+amountPattern+') (?:work|be (?:okay|ok|good))(?: (?:on|for) (?:my )?(.+))?$','i'));
  if(m){
   const parsed=m[1].match(/^(\d+(?:\.\d+)?|[a-z]+)\s*(pounds?|lbs?|kilograms?|kgs?)$/i);
   const value=words[parsed[1].toLowerCase()]??Number(parsed[1]);
   if(value>0&&Number.isFinite(value))return {direction:'candidate',amount:value,unit:/^(?:pound|lb)/i.test(parsed[2])?'lb':'kg',name:m[2]};
  }
  return null;
 }
 function turn(q,prior,identify){
  if(!q||noRoute(q))return null;
  // Only split a history question and a recognized load/next-session question.
  // Other compound queries continue to use the established Coach router.
  const parts=q.split(/\?\s+(?:and\s+|also[, ]+)?|,?\s+and\s+(?=(?:what|should|can|could|would)\b)/i);
  if(parts.length===2){
   const h=historyRequest(parts[0]),p=suggestion(parts[1]);
   if(h&&p&&!p.name)return {name:h.name,today:h.today,progress:p,compound:true};
  }
  const h=historyRequest(q);
  if(h)return {...h,progress:null};
  const p=suggestion(q);
  if(p){
   if(p.name)return {name:p.name,today:false,progress:p};
   if(prior?.name)return {...prior,today:false,progress:p,compound:false,direct:false};
   return {progress:p,name:null};
  }
  if(prior?.progress){
   const candidate=q.replace(/[?!.]+$/,'');
   if((!prior.name||!identify(prior.name))&&identify(candidate))return {...prior,name:candidate,today:false,compound:false,direct:false};
   const correction=q.match(/^(?:actually[, ]+)?(?:i meant|what about|and what about) (?:my )?(.+?)[?!.]*$/i);
   if(correction&&!/^(?:it|that|next (?:time|week)|last time|the previous (?:one|workout|session))$/i.test(correction[1]))return {...prior,name:correction[1],compound:false,direct:false};
   if(/^(?:and )?(?:why|why not|how so|can you explain that)[?!.]*$/i.test(q)&&prior.name)return {...prior,compound:false,direct:false};
  }
  return null;
 }
 function context(history,identify){
  let prior=null;
  for(const item of (Array.isArray(history)?history:[]).slice(-12)){
   if(item?.role!=='user')continue;
   prior=turn(clean(item.content),prior,identify);
  }
  return prior;
 }
 const describe=s=>(s.reps==null?'reps unknown':s.reps+' reps')+' × '+s.weight+' · '+(s.rpe==null?'RPE unknown':'RPE '+s.rpe)+(s.explicitlyCompleted?'':' (completion unmarked)');
 const usable=s=>s.explicitlyCompleted&&s.reps!=null&&s.weightKg>0&&s.rpe!=null;
 function comparison(sessions){
  const latest=sessions[0];if(!latest)return null;
  for(const previous of sessions.slice(1)){
   if(previous.date===latest.date)continue;
   const candidates=[];
   for(const a of latest.sets.filter(usable))for(const b of previous.sets.filter(usable))if(a.reps===b.reps&&a.rpe===b.rpe)candidates.push({current:a,previous:b,currentDate:latest.date,previousDate:previous.date});
   // Compare heaviest equivalent completed examples, not arbitrary light sets.
   if(candidates.length)return candidates.sort((a,b)=>b.current.weightKg-a.current.weightKg||b.previous.weightKg-a.previous.weightKg)[0];
  }
  return null;
 }
 function answer(state,question,{asOf,unit='kg',history=[]}={}){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf||''))return null;
  const identify=name=>{try{return !!select(state,name,asOf).exerciseId;}catch{return false;}};
  const entry=turn(clean(question),context(history,identify),identify);
  // Preserve existing single-history and other domain-specific routes.
  if(!entry||!entry.progress&&!(entry.direct&&entry.today))return null;
  const response=(text,evidence=[],movement=null,followUps=[])=>({text,source:'Offline Coach · saved training conversation',readOnly:true,evidence,intent:{topic:'training-conversation',movement},followUps});
  if(!entry.name){
   // Time-specific load proposals need a lift, not a guessed context. Leave
   // generic "what should I do next time" to existing planning workflows.
   const p=entry.progress;
   if(!p?.amount)return null;
   return response('Which exercise are you asking about? Reply with the exact exercise name so I can review its saved sets before discussing the load. No training load changed.');
  }
  let selected,review;
  try{
   selected=select(state,entry.name,asOf);
   if(selected.clarify){
    // Do not claim generic daily activity or nutrition questions as lift history.
    if(entry.direct&&!entry.progress&&selected.clarify.startsWith('I could not identify')&&!Object.hasOwn(bare,normalize(entry.name)))return null;
    return response(selected.clarify+' No training load changed.');
   }
   review=History.inspect(state,selected,{asOf,unit:unit==='lb'?'lb':'kg',withSetEvidence:true});
  }catch{return response('I could not validate the saved workout history. Check your log before considering a change. No training load changed.');}
  const latest=review.sessions[0],today=review.sessions.filter(s=>s.date===asOf);
  const visible=entry.today?today:review.sessions.slice(0,1);
  const summary=visible.length?visible.map(r=>r.date+': '+r.sets.slice(0,4).map(describe).join(' / ')+(r.sets.length>4?' / '+(r.sets.length-4)+' more recorded sets':'')+'. '+r.confirmed+' explicitly completed; '+r.unmarked+' completion unmarked.').join(' '):'No saved working sets for '+selected.name+(entry.today?' today ('+asOf+')':' through '+asOf)+'.';
  let text=selected.name+' — '+summary;
  if(!entry.progress)return response(text+' This is saved history, not the unsaved logger or planned training.',[{...review,sessions:visible}],selected.name,['What should I do next time?']);
  if(entry.today&&!today.length&&latest)text+=' The latest saved session was '+latest.date+': '+latest.sets.slice(0,4).map(describe).join(' / ')+'.';
  const p=entry.progress,proposal=p.amount?(p.direction==='candidate'?'Your suggested '+p.amount+' '+p.unit+' target':p.direction==='reduce'?'Your proposed '+p.amount+' '+p.unit+' reduction':'Your proposed '+p.amount+' '+p.unit+' increase'):'The next-session load';
  const pair=comparison(review.sessions);
  text+='\n\nNext time: ';
  if(!latest)text+=proposal+' cannot be evaluated without saved work. Log actual reps, load, RPE and completion first; use the reviewed program target if available.';
  else if(!pair)text+=proposal+' is not supported by enough comparable evidence. '+(latest.sets.some(usable)?'I found no explicitly completed set on a different recent day matching both reps and logged RPE.':'The latest saved work lacks an explicitly completed positive-load set with known reps and RPE.')+' If you have a reviewed target, keep it rather than assuming a change is warranted; record actual effort next time.';
  else{
   text+='Comparable completed sets: '+pair.previousDate+' '+pair.previous.weight+' → '+pair.currentDate+' '+pair.current.weight+' for '+pair.current.reps+' reps at RPE '+pair.current.rpe+'. ';
   const improved=pair.current.weightKg>pair.previous.weightKg+0.0001;
   text+=improved?'That is a heavier equivalent example, not proof of a sustained trend. ':'That comparison does not establish a heavier equivalent load. ';
   text+=improved&&p.direction==='increase'&&pair.current.rpe<9?proposal+' is worth reviewing against your planned target, effort cap and recovery, not automatically applying.':proposal+' should be reviewed against the prescribed effort cap and recovery; this comparison alone does not establish a different target.';
  }
  text+=' Check Decisions or your reviewed plan before changing loads, especially in a deload, taper or peak. No workout or program changed.';
  return response(text,[{...review,comparison:pair,proposal:{direction:p.direction,...(p.amount?{amount:p.amount,unit:p.unit}:{})}}],selected.name,['Why?','Should I keep the same weight?']);
 }
 return {answer};
});
