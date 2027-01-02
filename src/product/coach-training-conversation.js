/* Bounded, session-only training dialogue. User turns identify the movement;
 * current corrected saved workouts supply all performance evidence.
 * No writes, prescriptions, online model, or assistant-message fact recall.
 */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./coach-training-history'),require('./decision-readiness'),require('./coach-support'),require('./training-continuity'),require('./program-lifecycle'),require('./training-week-start'));
 else root.LoadnoteCoachTrainingConversation=factory(root.LoadnoteCoachTrainingHistory,root.LoadnoteReadiness,root.LoadnoteCoachSupport,root.LoadnoteTrainingContinuity,root.LoadnoteProgramLifecycle,root.LoadnoteWeekStart);
})(typeof globalThis!=='undefined'?globalThis:this,function(History,Readiness,Support,Continuity,Lifecycle,WeekStart){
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
  m=plain.match(/^how did (?:my )?(.+?) go (today|last time)$/i);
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
 // Narrow, explicit counterfactuals. The numbers here are never saved facts.
 function hypothetical(q){
  let plain=q.replace(/[?!.]+$/,'').trim().replace(/^(?:and|so)\s+/i,'');
  plain=plain.replace(/^what should i do if\s+/i,'what if ');
  if(!/^what if\s+/i.test(plain))return null;
  plain=plain.replace(/^what if\s+/i,'').replace(/\s+(?:instead|next time|next session)$/i,'');
  const named=plain.match(/\s+(?:on|for) (?:my )?(.+)$/i);
  let name;
  if(named&&!/^(?:the |my )?(?:last|final) set$/i.test(named[1])){name=named[1];plain=plain.slice(0,named.index);}
  const count='(\\d+|one|two|three|four|five|six|seven|eight|nine|ten)';
  let m=plain.match(new RegExp('^(?:i )?(?:only )?(?:got|get|hit|complete(?:d)?|manage(?:d)?|do|did) (?:only )?'+count+' reps?$','i'));
  if(m){const reps=words[m[1].toLowerCase()]??Number(m[1]);return reps>=1&&reps<=100?{kind:'reps',reps,name}:null;}
  if(/^(?:i )?(?:miss(?:ed)?|fail(?:ed)?) (?:a|one|the|my|another) rep$/i.test(plain))return {kind:'missed-rep',name};
  const lastSet=/\b(?:my |the )?(?:last|final) set\b/i.test(plain);
  const effortPlain=plain.replace(/\s+(?:on|for) (?:my |the )?(?:last|final) set$/i,'');
  m=effortPlain.match(/^(?:my |the )?rpe (?:is|was|were|gets|goes) (?:an? )?(\d+(?:\.\d+)?|higher|lower)(?: than (?:planned|expected|last time))?$/i)||
    effortPlain.match(/^(?:i )?(?:hit|got|get) (?:an? )?rpe (\d+(?:\.\d+)?)$/i)||
    effortPlain.match(/^(?:my |the )?(?:last|final) set (?:is|was|were|ends up at|hits) (?:an? )?rpe (\d+(?:\.\d+)?)$/i);
  if(m){const effort=m[1].toLowerCase();const rpe=Number(effort);return ['higher','lower'].includes(effort)?{kind:'effort',relative:effort,name,lastSet}:rpe>=1&&rpe<=10?{kind:'effort',rpe,name,lastSet}:null;}
  if(!name&&/^(?:i )?repeat (?:(?:this|the|last|my current) week|week \d{1,2})$/i.test(plain))return {kind:'repeat-week',program:true,previousWeek:/last week/i.test(plain),requestedWeek:plain.match(/week (\d{1,2})/i)?.[1]||null};
  m=plain.match(/^(?:i )?(?:miss(?:ed)?|skip(?:ped)?) (monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|yesterday|\d{4}-\d{2}-\d{2}|(?:a|my|the) (?:workout|session))(?:'s (?:workout|session))?$/i);
  if(m&&!name)return {kind:'missed-session',program:true,when:/^(?:a|my|the) /i.test(m[1])?null:m[1].toLowerCase()};
  if(!name){
   const namedSession=plain.match(new RegExp('^(?:i )?(?:miss(?:ed)?|skip(?:ped)?) (?:my |the )?(.{1,100}?) (?:workout|session|day) ('+dayRef+')$','i'));
   if(namedSession&&!/^(?:a|my|the)$/.test(namedSession[1]))return {kind:'missed-session',program:true,when:namedSession[2].toLowerCase(),sessionHint:namedSession[1]};
  }
  return null;
 }
 // Actual user reports are conversation context, never a Calendar outcome.
 // Narrow phrasing keeps health reports, action commands and unrelated queries
 // in their existing routes. Resolve follow-ups from user turns only.
 const dayRef='(?:(?:(?:last|next) )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|today|yesterday|tomorrow|\\d{4}-\\d{2}-\\d{2})';
 const suffix="(?:'s (?:workout|session))?";
 function continuityRequest(q,prior){
  const plain=q.replace(/[?!.]+$/,'').trim().toLowerCase().replace(/^(?:and|so|then)\s+/,'');
  const before=prior?.scenario?.program?prior.scenario:null,missed=before?.kind==='missed-session'?before:null;
  const follow=/^(?:should|can|could) i (?:make (?:it|that|the workout|the session) up|make up (?:the missed workout|the missed session)|skip it|omit it)$/i;
  const repeat=/^(?:should|can|could) i repeat (?:this|the|last|my current) week$/i;
  const move=plain.match(new RegExp('^(?:should|can|could) i (?:(?:move|push) (?:it|that|the workout|the missed workout|the session) to|make it up|do (?:it|that|the workout|the session)) ('+dayRef+')(?: instead)?$','i'))||
    plain.match(new RegExp('^(?:what|how) about ('+dayRef+')(?: instead)?$','i'));
  const named=plain.match(/^(?:actually[, ]+)?i meant (.{1,160})$/i);
  const priority=/^(?:(?:which|what) (?:of these )?(?:workouts?|sessions?|training days?) (?:should|can) i (?:prioriti[sz]e|keep|focus on)(?: this week)?|(?:what|which) should i (?:prioriti[sz]e|keep|focus on)(?: this week)?|(?:how should i|can you help me) prioriti[sz]e (?:my )?(?:workouts?|sessions?)(?: this week)?)$/i;
  if(missed?.when&&named)return {...missed,sessionName:named[1],sessionHint:null};
  if(missed&&move)return {...missed,moveTo:move[1]};
  if(priority.test(plain)&&(before||/\b(?:workouts?|sessions?|training days?|this week)\b/.test(plain))){
   if(missed)return {...missed,moveTo:null,askPriorities:true};
   if(before?.kind==='short-week')return {...before,askPriorities:true};
   return {kind:'priorities',program:true,hypothetical:false};
  }
  if(follow.test(plain))return {...missed,moveTo:null,kind:'missed-session',program:true,hypothetical:missed?.hypothetical??false};
  if(repeat.test(plain))return {...before,kind:'repeat-week',program:true,hypothetical:before?.hypothetical??false,previousWeek:/last week/.test(plain)||!!before?.previousWeek};
  const namedReport=plain.match(new RegExp("^(?:i (?:missed|skipped)|i (?:couldn't|could not|didn't|did not) do) (?:my |the )?(.{1,100}?) (?:workout|session|day) ("+dayRef+")(?:[,.; ]+(?:what should i do|should i make it up))?$",'i'));
  if(namedReport&&!/^(?:a|my|the|last|next)$/.test(namedReport[1]))return {kind:'missed-session',program:true,when:namedReport[2],sessionHint:namedReport[1],hypothetical:false};
  const noTraining=plain.match(new RegExp("^(?:i (?:couldn't|could not|didn't|did not) train) ("+dayRef+")(?:[,.; ]+what should i do)?$",'i'));
  if(noTraining)return {kind:'missed-session',program:true,when:noTraining[1],hypothetical:false};
  let m=plain.match(new RegExp('^i (?:missed|skipped) ('+dayRef+')'+suffix+'(?:[,.; ]+(?:what should i do|should i make it up|should i repeat (?:this|the) week))?$','i'));
  if(!m)m=plain.match(new RegExp('^i (?:missed|skipped) (?:a|my|the) (?:workout|session) ('+dayRef+')(?:[,.; ]+(?:what should i do|should i make it up|should i repeat (?:this|the) week))?$','i'));
  if(m)return {kind:/repeat /.test(plain)?'repeat-week':'missed-session',program:true,when:m[1],hypothetical:false};
  m=plain.match(/^i (?:missed|skipped) (?:a|my|the) (?:workout|session)(?:[,.; ]+(?:what should i do|should i make it up))?$/i);
  if(m)return {kind:'missed-session',program:true,hypothetical:false};
  if(/^i missed (?:last week|a week of training)(?:[,.; ]+what should i do)?$/i.test(plain))return {kind:'repeat-week',program:true,previousWeek:true,hypothetical:false};
  m=plain.match(/^(?:i (?:can only|only can|can) train|i only have) (one|two|three|four|five|six|seven|[1-7]) days? (?:this week|left this week)(?:[,.; ]+what should i do)?$/i);
  if(m)return {kind:'short-week',program:true,capacity:words[m[1]]??Number(m[1]),capacityRemaining:/left this week/.test(plain),hypothetical:false};
  if(before?.kind==='missed-session'&&!before.when&&new RegExp('^'+dayRef+suffix+'$','i').test(plain))return {...before,when:plain.replace(/'s (?:workout|session)$/i,'')};
  return null;
 }
 function turn(q,prior,identify){
  if(!q||noRoute(q))return null;
  // Only split two recognized, compatible training requests. Other compound
  // queries continue to use the established Coach router.
  const parts=q.split(/\?\s+(?:and\s+|also[, ]+)?|[.!]\s+(?:and\s+)?(?=(?:what|how|should|can|could|would)\b)|,?\s+and\s+(?=(?:what|how|should|can|could|would)\b)/i);
  if(parts.length===2){
   const h=historyRequest(parts[0]),p=suggestion(parts[1]);
   if(h&&p&&!p.name)return {name:h.name,today:h.today,progress:p,compound:true};
   const counter=h&&hypothetical(parts[1]);
   if(h&&counter&&!counter.program&&!counter.name)return {name:h.name,today:h.today,scenario:counter,progress:null,compound:true};
   // A second explicitly recognized Calendar question can build on the first.
   const hypotheticalFirst=hypothetical(parts[0]);
   const first=hypotheticalFirst?.program?{...hypotheticalFirst,hypothetical:true}:continuityRequest(parts[0],prior);
   const second=first&&continuityRequest(parts[1],{scenario:first});
   if(first&&second&&(second.moveTo||second.askPriorities))return {name:null,today:false,scenario:second,progress:null,compound:true};
  }
  const h=historyRequest(q);
  if(h)return {...h,progress:null};
  const scenario=hypothetical(q);
  if(scenario)return {name:scenario.program?null:scenario.name||prior?.name||null,today:false,scenario:scenario.program?{...scenario,hypothetical:true}:scenario,progress:null};
  const continuity=continuityRequest(q,prior);
  if(continuity)return {name:null,today:false,scenario:continuity,progress:null};
  const p=suggestion(q);
  if(p){
   if(p.name)return {name:p.name,today:false,progress:p};
   if(prior?.name)return {name:prior.name,today:false,progress:p};
   return {progress:p,name:null};
  }
  if(prior?.progress||prior?.scenario){
   const candidate=q.replace(/[?!.]+$/,'');
   if(!prior.scenario?.program&&(!prior.name||!identify(prior.name))&&identify(candidate))return {...prior,name:candidate,today:false,compound:false,direct:false};
   const correction=q.match(/^(?:actually[, ]+)?(?:i meant|what about|and what about) (?:my )?(.+?)[?!.]*$/i);
   if(!prior.scenario?.program&&correction&&!/^(?:it|that|next (?:time|week)|last time|the previous (?:one|workout|session))$/i.test(correction[1]))return {...prior,name:correction[1],compound:false,direct:false};
   if(/^(?:and )?(?:why|why not|how so|can you explain that)[?!.]*$/i.test(q)&&(prior.name||prior.scenario?.program))return {...prior,compound:false,direct:false,explain:true};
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
 // Explicit reported multi-day gaps, or a Today question with a relevant saved
 // gap. A question about a single missed session stays in the existing route.
 function returnAnswer(state,question,{asOf,now=new Date().toISOString(),dayEnd,unit='kg',history=[]}={}){
  const q=clean(question).toLowerCase();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf||'')||noRoute(q))return null;
  const number='(a|one|two|three|four|five|six|seven|eight|nine|ten|\\d{1,3}|a few|several)';
  const gap=new RegExp("^(?:i (?:missed|skipped|took (?:off )?|have been (?:off|away) (?:for )?|haven't trained (?:in|for) |haven't worked out (?:in|for) |didn't train (?:for )?)|(?:i'm |i am )?returning after )\\s*"+number+"\\s*(weeks?|days?|months?)\\b",'i');
  let parsed=q.match(gap);
  // Exclude unrelated absences such as work, nutrition logging and medication.
  if(parsed&&/^(?: of | from )/.test(q.slice(parsed[0].length))&&!/^(?: of | from )(?:my )?(?:workouts?|training|lifting|exercise|the gym)\b/.test(q.slice(parsed[0].length)))parsed=null;
  const contextReply=/^(?:i (?:was|had been|am|feel|have been) (?:travel(?:ing|ling)|away|busy|sick|ill|recovered|rested|tired|sore|fatigued)|it was (?:travel|work|a vacation|illness|planned rest)|my (?:sleep|soreness|fatigue) (?:is|was))\b/i.test(q);
  const anchor=contextReply?(history||[]).filter(t=>t?.role==='user').at(-1)?.content:null;
  if(!parsed&&anchor){const prior=clean(anchor).toLowerCase();parsed=prior.match(gap);if(parsed&&/^(?: of | from )/.test(prior.slice(parsed[0].length))&&!/^(?: of | from )(?:my )?(?:workouts?|training|lifting|exercise|the gym)\b/.test(prior.slice(parsed[0].length)))parsed=null;}
  const explicit=!!parsed||/^(?:how (?:should|can) i |what should i do to )(?:get back|return|ease back|restart) (?:into |to )?(?:training|lifting|working out)\b/i.test(q)||/^i (?:haven't trained|haven't worked out|took time off|missed (?:a few|several) weeks)\b/i.test(q);
  const generic=/^what should i do today[?!.]*$/.test(q);
  if(!explicit&&!generic)return null;
  let days=null;
  if(parsed){const n=parsed[1]==='a'?1:words[parsed[1]]??Number(parsed[1]);if(Number.isFinite(n)&&n>0)days=n*(parsed[2].startsWith('week')?7:parsed[2].startsWith('month')?30:1);}
  let r;try{r=Continuity.returnReview(state,{asOf,now,dayEnd,reportedDays:days});}catch{return explicit?{text:'I could not validate the saved training and Calendar dates. Review your last training and current plan before restarting. No workout or program changed.',readOnly:true,source:'Offline Coach · return to training',evidence:[],actions:[],intent:{topic:'return-to-training'}}:null;}
  if(generic&&!r.relevant)return null;
  const medical=/\b(?:ill|illness|sick|fever|flu|covid|infection|surgery|hospital|unwell)\b/.test(q+' '+(anchor||''));
  const planned=/\b(?:planned rest|planned break|planned time off|deload|vacation)\b/.test(q+' '+(anchor||''));
  const label={'short':'short break','one-week':'one-week return','two-weeks':'two-week return','three-weeks':'three-week return','four-plus':'four-or-more-week return',unknown:'return after an uncertain break'}[r.band];
  const lines=[days!=null?'Welcome back. Let’s review a '+label+' rather than trying to make up everything.':r.gapDays!=null?'Your saved history suggests reviewing a '+label+' if you were actually away.':'Welcome back. Let’s review your return before trying to make up everything.'];
  if(days!=null)lines.push('You reported '+days+' days away.');
  if(r.last)lines.push('Last saved workout with activity: '+r.last+' ('+r.gapDays+' days before today). Missing logs do not prove you did not train.');
  else lines.push('No usable previous saved workout establishes the length of the break.');
  if(r.from)lines.push('Since '+r.from+' before today: '+r.counts.skipped+' explicitly skipped, '+r.counts.unconfirmed+' outcomes unconfirmed, '+r.counts.cancelled+' cancelled. Unconfirmed is not skipped.');
  if(r.program)lines.push('Current scheduled program: '+r.program.name+'.');
  if(r.next&&!r.ambiguous){const n=r.next,p=n.performance;lines.push('Next scheduled session: '+n.name+' on '+n.date+'.');if(p){const weight=v=>String(Math.round(v*(unit==='lb'?2.2046226218:1)*100)/100)+' '+(unit==='lb'?'lb':'kg');const convention={'per-hand':' per hand',stack:' on stack',added:' added'}[p.loadConvention]||'';const dose=(v,rpe)=>weight(v.weightKg)+convention+' × '+(v.minReps!=null&&v.maxReps!=null?v.minReps+'–'+v.maxReps:v.reps)+(rpe!=null?' @ RPE '+rpe:'');lines.push(p.name+' planned: '+dose(p.target,p.target.targetRpe)+(p.previous?'; last logged '+p.previous.date+': '+dose(p.previous,p.previous.rpe):'; no matching prior logged set')+'. This is the saved target, not a return-load recommendation.');}}
  if(contextReply&&anchor)lines.push('Your latest message is a report, not a saved recovery check-in.');
  if(r.checkIn)lines.push('Saved recovery check-in '+r.checkIn.date+': sleep '+r.checkIn.sleep+', soreness '+r.checkIn.soreness+', fatigue '+r.checkIn.fatigue+'.');
  else lines.push('Recent recovery is not established.');
  if(medical)lines.push('If the break was illness or a medical issue, do not use this log as clearance. If symptoms persist or you are unsure about restarting, seek appropriate clinical guidance before training.');
  else if(r.restricted)lines.push('Your saved training restrictions require review before choosing exercises or changing the workload. This comparison does not clear those restrictions.');
  else if(r.conflict)lines.push('There is a more recent workout than the reported break suggests. Confirm whether you trained, imported an older session, or meant time away from a particular lift before changing the plan.');
  else if(r.ambiguous||r.protectedPhase)lines.push((r.ambiguous?'More than one possible plan or session needs review. ':'The next session or phase is protected. ')+'Review the plan before deciding. Preserve planned recovery and event timing; do not automatically repeat or shift a week.');
  else if(planned)lines.push('If this was planned rest, preserve the intended recovery and review the next scheduled session rather than treating it as missed training.');
  else if(r.concern||contextReply&&/\b(?:tired|sore|fatigued|poor sleep)\b/.test(q))lines.push('Reported recovery concerns warrant reviewing the session before adding load or volume.');
  else if(r.band==='short')lines.push('If it was only a brief interruption and recovery is usual, review continuing the scheduled sequence or moving one missed session if spacing permits.');
  else if(r.band==='one-week')lines.push('Review continuing or repeating the incomplete week; consider an easier first session rather than stacking missed work. Confirm how warm-ups feel before performing the planned dose.');
  else if(r.band==='two-weeks')lines.push('Review a reduced first session with fewer working sets and/or easier loads, then reassess logged effort before restoring the original week. Do not automatically jump to the next planned intensity.');
  else if(r.band==='three-weeks')lines.push('Review a gradual return week with fewer sets and lower effort than the original plan. Build back across multiple sessions only as actual effort and recovery support it.');
  else if(r.band==='four-plus')lines.push('Review a gradual return block rather than resuming old peak targets. Re-establish current tolerable workload and effort over multiple sessions; old performance does not establish current capacity.');
  else lines.push('Confirm when you last trained, why you stopped and your recovery before choosing a return approach.');
  lines.push((contextReply?'Confirm the remaining recovery details before adjusting.':'What caused the break, and how are sleep, soreness and fatigue now?')+' No workout or program changed.');
  const actions=r.next&&!r.ambiguous?[{kind:'calendar-session',label:'Review '+r.next.name+' · '+r.next.date,sessionId:r.next.id,date:r.next.date,name:r.next.name,state:'scheduled'}]:[{kind:'calendar',label:'Review Calendar'}];
  actions.push({kind:'check-in',label:'Review recovery check-in'});
  return {text:lines.join(' '),source:'Offline Coach · return to training',readOnly:true,evidence:[r],actions,intent:{topic:'return-to-training'},followUps:['Which workouts should I prioritize?','Should I repeat this week?']};
 }
 // A lifter's report is a transient conversational observation, not a log
 // entry or a prescribed target. Only explicit, bounded first-person reports
 // and their immediate numeric clarification qualify; the rest of Coach keeps
 // its existing routes. Never recover facts from an assistant reply.
 const reportPattern=/^(?:my |i felt my )(.{1,100}?) (?:felt|seemed) (heavier|harder|tougher|more difficult|easier|lighter)(?: than (expected|planned|usual|normal))?(?: (today|yesterday))?[.!]?$/i;
 const numericReport=/^(?:my |the )?(?:actual )?rpe (?:was |is )?(\d+(?:\.\d+)?)(?: (?:instead of|vs\.?|versus|rather than) (?:a planned |a target |an? )?(?:rpe )?(\d+(?:\.\d+)?))?[.!]?$/i;
 const directNumericReport=/^my (.{1,100}?) (?:was|felt like|ended up at) (?:an? )?rpe (\d+(?:\.\d+)?)(?: (?:instead of|vs\.?|versus|rather than) (?:a planned |a target |an? )?(?:rpe )?(\d+(?:\.\d+)?))?(?: (today|yesterday))?[.!]?$/i;
 const validRpe=value=>typeof value==='string'&&Number.isFinite(Number(value))&&Number(value)>=1&&Number(value)<=10;
 const reportGuard=q=>!q||noRoute(q)||/\b(?:if|hypothetical|not|never|didn't|don't|wasn't|isn't|and|but|or|versus the|quoted|example|what|why|should|can|could|would)\b/i.test(q)||/[?"“”]/.test(q);
 function parseReport(raw){
  const q=clean(raw);if(reportGuard(q))return null;
  let m=q.match(reportPattern);
  if(m)return {name:m[1],relative:m[2].toLowerCase(),reference:m[3]?.toLowerCase()||null,day:m[4]?.toLowerCase()||null};
  m=q.match(directNumericReport);
  if(m&&validRpe(m[2])&&(!m[3]||validRpe(m[3])))return {name:m[1],actual:Number(m[2]),comparison:m[3]?Number(m[3]):null,day:m[4]?.toLowerCase()||null};
  m=q.match(/^i (?:missed|failed) (?:a|one) rep on (?:my )?(.{1,100}?)(?: (today|yesterday))?[.!]?$/i);
  if(m)return {name:m[1],missedRep:true,day:m[2]?.toLowerCase()||null};
  m=q.match(/^i (?:only )?(?:got|completed|managed) (\d{1,3}) reps?(?: instead of (\d{1,3})(?: reps?)?)? on (?:my )?(.{1,100}?)(?: (today|yesterday))?[.!]?$/i);
  if(m&&Number(m[1])<=100&&Number(m[1])>0&&(!m[2]||Number(m[2])<=100&&Number(m[2])>0))return {name:m[3],reps:Number(m[1]),referenceReps:m[2]?Number(m[2]):null,day:m[4]?.toLowerCase()||null};
  return null;
 }
 function reportAnswer(state,question,{asOf,now,dayEnd,unit='kg',history=[]}={}){
  const q=clean(question);if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf||'')||reportGuard(q))return null;
  let report=parseReport(question),anchorDate=asOf;
  if(!report){
   const m=q.match(numericReport);if(!m||!validRpe(m[1])||m[2]&&!validRpe(m[2]))return null;
   // The previous user turn must itself be a report, not a generic effort
   // question, a hypothesis, a topic switch or another person's assertion.
   const anchor=(Array.isArray(history)?history:[]).slice(-8).filter(r=>r?.role==='user').at(-1);
   const prior=anchor&&parseReport(anchor.content);if(!prior)return null;
   report={...prior,actual:Number(m[1]),comparison:m[2]?Number(m[2]):null};
   // UI timestamps belong to the user turn, not the assistant. Without an
   // original local date, a relative report cannot safely be assigned a day.
   anchorDate=/^\d{4}-\d{2}-\d{2}$/.test(anchor.localDate||'')&&anchor.localDate<=asOf?anchor.localDate:null;
  }
  let selected;
  try{selected=select(state,report.name,asOf);}catch{return null;}
  // Do not match non-training reports about work, objects or a different
  // activity. Unrecognized named strength variations instead get a question.
  if(selected.clarify&&!/\b(?:bench|squat|deadlift|press|row|curl|pulldown|pull.up|push.up|lunge|extension|raise|fly)\b/i.test(report.name))return null;
  const source='Offline Coach · reported training experience';
  const response=(text,details,actions=[],movement=null,followUps=[])=>({text:text+' No workout or program changed.',source,readOnly:true,evidence:[details],actions,intent:{topic:'training-report',movement,kind:report.actual!=null?'reported-effort':report.reps!=null||report.missedRep?'reported-reps':'reported-difficulty'},followUps});
  if(selected.clarify)return response(selected.clarify+' I will keep your report separate from saved training.',{report:{...report},savedReference:[]});
  let date=null;
  if(anchorDate&&report.day==='today')date=anchorDate;
  if(anchorDate&&report.day==='yesterday'){const d=new Date(anchorDate+'T12:00:00Z');if(Number.isFinite(d.getTime())){d.setUTCDate(d.getUTCDate()-1);date=d.toISOString().slice(0,10);}}
  let saved=[];
  // Date and known timestamp constrain reference evidence; a chat report
  // does not choose among multiple sets. Missing completion stays unknown.
  // No date means ask rather than borrow a recent saved performance.
  if(date)try{
   const cutoff=Date.parse(now||dayEnd||asOf+'T23:59:59.999Z');
   const rows=Readiness.workoutsAt(state,date,Number.isFinite(cutoff)?new Date(cutoff).toISOString():null,false).workouts.filter(w=>w.date===date);
   const review=History.inspect({...state,workouts:rows,workoutRevisions:[]},selected,{asOf:date,unit:unit==='lb'?'lb':'kg',withSetEvidence:true});
   saved=review.sessions.map(r=>({...r,sets:r.sets.filter(s=>s.explicitlyCompleted)})).filter(r=>r.sets.length);
  }catch{}
  const label=selected.name,day=date?' on '+date:'',lines=[];
  if(report.actual!=null){
   lines.push('You reported '+label+' at RPE '+report.actual+day+(report.comparison!=null?' compared with RPE '+report.comparison:'')+'.');
   if(report.comparison!=null){const delta=report.actual-report.comparison;lines.push(delta===0?'That matches the effort you described as your reference.':'That is '+Math.abs(delta)+' RPE point'+(Math.abs(delta)===1?'':'s')+' '+(delta>0?'above':'below')+' your reported reference.');}
   lines.push('That comparison is your report, not a verified prescription or a newly saved set.');
  }else if(report.missedRep)lines.push('You reported missing a rep on '+label+day+'. I have not recorded that as a failed or incomplete set.');
  else if(report.reps!=null)lines.push('You reported completing '+report.reps+' reps on '+label+day+(report.referenceReps!=null?' rather than '+report.referenceReps:'')+'. That is a report, not a saved result.');
  else lines.push('You reported that '+label+' felt '+report.relative+(report.reference?' than '+report.reference:'')+day+'. Let’s check what changed before deciding what to do next.');
  if(saved.length){const shown=saved.flatMap(r=>r.sets).slice(0,3);lines.push('Separate saved reference for that date: '+shown.map(describe).join(' / ')+'. I have not linked your report to any particular saved set.');}
  else if(date)lines.push('No explicitly completed saved working set for that exercise and date is available to compare.');
  if(!date)lines.push('Which session or date was that?');
  else if(report.actual==null)lines.push(report.missedRep||report.reps!=null?'What were your actual load and RPE, and how many reps were planned? Review the actual completed work before changing the target.':'Was your actual RPE higher or lower than planned, or did you miss any repetitions?');
  else if(report.comparison!=null&&report.actual>report.comparison)lines.push('Before considering an increase, review the prescribed effort, completed reps, load and recovery. Was this one set or the whole session?');
  else lines.push('What was the planned effort and were all intended reps completed? Review the plan and recovery before changing the dose.');
  return response(lines.join(' '),{report:{...report,movement:label,date},savedReference:saved},History.navigationActions(saved),label);
 }
 function answer(state,question,{asOf,unit='kg',history=[]}={}){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf||''))return null;
  const identify=name=>{try{return !!select(state,name,asOf).exerciseId;}catch{return false;}};
  const entry=turn(clean(question),context(history,identify),identify);
  // Preserve existing single-history and other domain-specific routes.
  if(!entry||!entry.progress&&!entry.scenario&&!(entry.direct&&entry.today))return null;
  const response=(text,evidence=[],movement=null,followUps=[],actions=[])=>({text,source:'Offline Coach · saved training conversation',readOnly:true,evidence,intent:{topic:'training-conversation',movement},followUps,actions});
  if(entry.scenario?.program){
   const s=entry.scenario;
   let report,phase=null,ambiguous=false;
   try{
    report=Continuity.conversation(state,{asOf,when:s.when,hypothetical:s.hypothetical,moveTo:s.moveTo,previousWeek:s.previousWeek,weekStartsOn:WeekStart?.get?.()??0});
    const selected=Lifecycle?.select?.(state,asOf);
    ambiguous=selected?.status==='ambiguous';
    if(selected?.selection==='active'){
     const p=selected.program,progress=Lifecycle.progress(p,asOf);
     phase={name:p.name,phase:progress.phaseLabel,week:progress.week,protected:p.kind==='meet-cycle'||['deload','peaking','taper'].includes(progress.phase),eventDate:p.eventDate||null};
    }
   }catch{return response('I could not validate your Calendar or program. Review the saved sessions before changing training. No workout or program changed.');}
   const lead=entry.explain?'Why: ':s.hypothetical?'Hypothetical only: ':'Training continuity: ';
   const row=r=>r.date+' · '+r.name+' ('+(r.state==='completed'?'linked workout saved':r.state==='unconfirmed'?'outcome unconfirmed':r.state)+', '+r.roleLabel+')';
   const c=report.counts;
   const hint=normalize(s.sessionHint);
   const named=!!(s.sessionName||s.sessionHint);
   const matchesHint=r=>[r.name,...r.exercises].some(label=>(' '+normalize(label)+' ').includes(' '+hint+' '));
   const selectedMatches=s.sessionName?report.matches.filter(r=>normalize(s.sessionName)&&normalize(r.name)===normalize(s.sessionName)):
    s.sessionHint?(hint?report.matches.filter(matchesHint):[]):report.matches;
   const matches=selectedMatches.length?selectedMatches:report.matches;
   const week='Training week '+report.from+' to '+report.to+': '+c.completed+' linked workout(s), '+c.skipped+' explicitly skipped, '+c.unconfirmed+' unconfirmed, '+c.scheduled+' scheduled'+(c.cancelled?', '+c.cancelled+' cancelled':'')+'. A linked workout may be partial; unconfirmed is not missed.';
   const caution=phase?.protected?' '+phase.name+' is in '+phase.phase+' (week '+phase.week+')'+(phase.eventDate?', event '+phase.eventDate:'')+'. Keep the fixed event timeline or planned fatigue reduction intact; review the program before moving or repeating work.':ambiguous?' More than one reviewed program is active; choose the correct program before changing training.':phase?' '+phase.name+' · '+phase.phase+' · week '+phase.week+'. Review the planned phase before changing targets.':' No single current reviewed program is established; do not assume its phase.';
   let detail='';
   const priorities=()=>report.remaining.length?
    'Remaining planned sessions in this training week: '+report.remaining.map(row).join('; ')+'. Use the reviewed session roles and program phase to decide what is essential; confirm which dates you can train and spacing between demanding sessions. I cannot rank your readiness or prescribe a replacement from the Calendar alone.':
    'No remaining planned sessions are visible in this training week. Which training days are available, and which reviewed program are you following?';
   if(s.kind==='priorities'){
    detail=week+' '+priorities();
   }else if(s.kind==='short-week'){
    detail=week+' You reported '+s.capacity+' training day(s) '+(s.capacityRemaining?'remaining':'available this week')+'. Calendar has '+report.remainingDays+' remaining scheduled day(s)'+(report.remaining.length&&!s.askPriorities?': '+report.remaining.map(row).join('; '):'')+'. ';
    detail+=s.capacityRemaining&&report.remainingDays>s.capacity?'There are more planned days than you have time for. ':'Confirm which dates you can train and whether that count includes days already trained. ';
    detail+='Keep the highest-priority reviewed sessions where spacing permits, and review omitting lower-priority work instead of stacking missed sets or doubling demanding sessions.';
    if(s.askPriorities)detail+=' '+priorities();
   }else if(s.kind==='repeat-week'){
    detail=(s.requestedWeek?'You asked about program week '+s.requestedWeek+'. The Calendar summary below is not necessarily that program week; confirm the exact program and dates. ':'')+week+' Repeating a week may make sense when the intended work was not completed or effort exceeded the target, but do not repeat automatically. Check actual completed work, recovery, and the next phase. A repeated week shifts the training sequence.';
   }else{
    if(report.date&&matches.length===1&&(!named||selectedMatches.length)){
     const r=matches[0];detail='Calendar on '+report.date+': '+row(r)+(r.exercises.length?' · planned '+r.exercises.join(', '):'')+'. ';
     if(r.state==='completed')detail+='A linked workout already exists. Review actual sets; do not mark it missed or duplicate it.';
     else if(r.state==='skipped'||r.state==='cancelled')detail+='This outcome is already recorded; do not create another entry.';
     else if(r.state==='unconfirmed')detail+='The past session has no linked saved workout. If you actually trained, log only what you completed; if you did not, review marking it explicitly skipped or rescheduling in Calendar.';
     else detail+='This is still planned; it is not a missed session. Review moving or omitting it only if needed.';
    }else if(report.date&&report.matches.length)detail=(named&&!selectedMatches.length?(s.sessionName?'That exact name does not match a Calendar session on ':'Your named workout does not match a Calendar session on '):'More than one Calendar session falls on ')+report.date+': '+report.matches.slice(0,4).map(row).join('; ')+'. Which session did you mean? Do not assume all were missed.';
    else if(report.date)detail='No saved Calendar session matches '+report.date+'. Was this a different date or an unscheduled workout? I cannot identify the planned work.';
    else detail='Which date or session did you mean?'+(report.recentUnconfirmed.length?' Recent unresolved Calendar sessions: '+report.recentUnconfirmed.map(row).join('; ')+'.':' No recent unconfirmed sessions in Calendar.')+' Do not count them as missed without confirmation.';
    if(report.next.length)detail+=' Next planned: '+report.next.map(row).join('; ')+'.';
    if(s.moveTo&&report.destination){
     if(!report.date||selectedMatches.length!==1)detail+=' Confirm the original session before considering a move. ';
     if(report.destination<asOf)detail+=' '+report.destination+' is a past date. Review the correct date instead.';
     else if(report.conflicts.length)detail+=' '+report.destination+' already has '+report.conflicts.map(row).join('; ')+'. Do not stack the sessions; review a different date or omit the missed work.';
     else detail+=' '+report.destination+' has no matching Calendar entry, but that does not establish availability or recovery. Review spacing and the program before moving the workout.';
    }
    detail+=' Do not automatically make up all sets or combine heavy sessions.';
    if(s.askPriorities)detail+=' '+priorities();
   }
   const exact=selectedMatches.length===1?selectedMatches[0]:null;
   let review=null;
   try{review=Continuity.priorityEvidence(state,report,{sessionId:s.kind==='missed-session'?exact?.id:null,
    phaseProtected:!!phase?.protected,ambiguous,capacity:s.capacity??null,capacityRemaining:!!s.capacityRemaining});}catch{}
   const reviewActions=[];
   if(review){
    const w=review.week,r=review.recent;
    const lines=[];
    if(w.workouts)lines.push('Logged training: '+w.workouts+' saved workout record(s) with working-set entries across '+w.days+' day(s) in this training week, including '+w.independent+' without a Calendar link ('+w.sets+' recorded working-set entries). These are not proof of completed prescriptions.');
    if(r.sets)lines.push('Recent 7 days: '+r.knownEffort+'/'+r.sets+' working-set entries have logged RPE; '+r.highEffort+' at RPE 9 or higher. Effort is not a recovery score.');
    if(review.checkIn){const c=review.checkIn;lines.push('Reported check-in '+c.date+': sleep '+c.sleep+', soreness '+c.soreness+', fatigue '+c.fatigue+'.');}
    else if(w.workouts||review.queue.length||review.missed)lines.push('No recent saved recovery check-in; sleep, soreness and fatigue are unknown.');
    if(r.fatigueReports.length)lines.push('Fatigue was explicitly reported as a workout deviation in '+r.fatigueReports.length+' recent log(s).');
    if(r.highEffort)lines.push('Review the logged high-effort work and spacing before adding more sessions; high RPE alone does not establish fatigue or readiness.');
    if(review.concern)lines.push('Review recovery before adding missed work or moving demanding sessions. Do not treat reported fatigue or poor sleep as a reason to force more work.');
    const m=review.missed;
    if(m&&exact?.state!=='completed'){
     if(m.sameDayUnlinked.length){
      lines.push('Independent same-date logs contain '+m.sameDayUnlinked.map(x=>x.matchingMovement+' ('+x.sets+' set entries, '+x.confirmed+' explicitly completed)').join('; ')+'. Review those saved workouts before making it up. Matching movements do not establish that the scheduled session was completed.');
      const independent=[...new Map(m.sameDayUnlinked.map(x=>[x.workoutId,{sessionId:x.workoutId,date:x.date}])).values()];
      reviewActions.push(...History.navigationActions(independent).slice(0,1));
     }else if(m.matchingSets)lines.push('The training log already contains '+m.matchingSets+' matching working-set entries for this planned session in the review week. Check actual dose before repeating it; do not assume the missed work was covered.');
     if(m.recentMatch.length)lines.push('Recent overlapping work near '+m.nearDate+': '+m.recentMatch.slice(0,3).map(x=>x.date+' '+x.name+' ('+x.sets+' entries'+(x.highEffort?', '+x.highEffort+' at RPE 9+':'')+')').join('; ')+'.');
     if(m.upcomingOverlap.length)lines.push('Other scheduled sessions with the same exercise identity near that date: '+m.upcomingOverlap.slice(0,3).map(x=>x.date+' '+x.name).join('; ')+'. Review whether to keep those existing sessions rather than adding missed volume.');
    }
    if(s.kind==='short-week'||s.kind==='priorities'||s.askPriorities){
     if(review.capacity!=null&&review.remainingDays>review.capacity)lines.push('You reported '+review.capacity+' remaining training day(s), with '+review.remainingDays+' scheduled day(s). Review what fits without combining sessions.');
     if(review.phaseProtected||review.ambiguous||review.concern)lines.push('No ranked replacement is appropriate until the protected phase, program choice or recovery concern is reviewed. Preserve planned recovery and event timing.');
     else if(review.queue.length&&w.workouts){
      const first=review.queue.filter(x=>x.category==='review-first').slice(0,3),overlap=review.queue.filter(x=>x.category==='review-overlap').slice(0,3);
      if(first.length)lines.push('Review first (captured training roles, no matching logged work or nearby scheduled overlap found): '+first.map(x=>x.date+' '+x.name).join('; ')+'. Missing logs do not prove these are untrained movements.');
      if(overlap.length)lines.push('Review for possible overlap before fitting more work in: '+overlap.map(x=>x.date+' '+x.name+(x.matchingSets?' · '+x.matchingSets+' matching set entries logged':'')+(x.adjacent.length?' · nearby scheduled overlap':'')).join('; ')+'.');
      if(!first.length&&!overlap.length)lines.push('No distinct evidence-based review order established; review the captured session roles and actual availability.');
      lines.push('This is a review order, not a readiness ranking or a replacement workout. Do not double demanding sessions or assume lower-priority work is disposable.');
     }
    }
    if(lines.length)detail+='\n\n'+lines.join(' ');
   }
   if(entry.explain)detail+=' The reason is that recovering between demanding sessions matters more than squeezing every missed set into the week; saved outcomes and the reviewed program determine the next decision.';
   const context=report.matches.length||report.recentUnconfirmed.length||report.next.length||phase||Object.values(c).some(Boolean)||review?.week.workouts||review?.recent.sets||review?.checkIn?[{...report,phase,ambiguous,hypothetical:!!s.hypothetical,priorityEvidence:review}]:[];
   // Only uniquely resolved missed-session references get an exact action.
   // Priority lists are independently named, not a guessed missed workout.
   const actionFor=r=>({kind:'calendar-session',label:'Review '+r.name+' · '+r.date,sessionId:r.id,date:r.date,name:r.name,state:r.state});
   const actions=[];
   if(s.kind==='priorities'||s.kind==='short-week'){
    const ranked=review?.queue?.length?review.queue.map(x=>({...x,state:'scheduled'})):report.remaining;
    if(review?.concern)actions.push({kind:'check-in',label:'Review recovery check-in'});
    actions.push(...ranked.slice(0,3-actions.length).map(actionFor));
   }else if(s.kind==='missed-session'&&exact){
    const linked=exact.workoutIds.length===1?(state.workouts||[]).filter(w=>String(w.id)===exact.workoutIds[0]&&w.sessionIntent?.schedule?.id===exact.id&&w.date<=asOf):[];
    if(exact.state==='completed'&&linked.length===1)actions.push({kind:'history-record',label:'Review linked workout · '+linked[0].date,workoutId:String(linked[0].id),date:linked[0].date,scheduleId:exact.id});
    actions.push(actionFor(exact));
    actions.push(...reviewActions.slice(0,Math.max(0,3-actions.length)));
    for(const conflict of report.conflicts.filter(r=>r.id!==exact.id).slice(0,Math.max(0,3-actions.length)))actions.push(actionFor(conflict));
   }
   if(s.kind==='repeat-week')actions.push({kind:'programming',label:'Review training plan'});
   if(review?.concern&&actions.length<3&&exact?.state!=='completed'&&!actions.some(a=>a.kind==='check-in'))actions.push({kind:'check-in',label:'Review recovery check-in'});
   actions.push({kind:'calendar',label:'Open Calendar'});
   const guidance=exact?.state==='completed'?' Review the linked workout in Workout History, or open its Calendar entry.':' Open Calendar to review the relevant sessions; any schedule change requires a separate action.';
   return response(lead+detail+caution+guidance+' '+(s.hypothetical?'I have not assumed this happened. ':'Your message is not a saved outcome. ')+'No workout or program changed.',context,null,['Why?','Which workouts should I prioritize?','Should I repeat this week?'],actions);
  }
  if(!entry.name){
   // Time-specific load proposals need a lift, not a guessed context. Leave
   // generic "what should I do next time" to existing planning workflows.
   const p=entry.progress;
   if(!entry.scenario&&!p?.amount)return null;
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
  // Exact saved workout navigation is separate from a hypothetical or load proposal.
  const records=visible.length?visible:entry.progress&&latest?[latest]:[];
  const historyActions=History.navigationActions(records);
  const planAction={kind:'programming',label:'Review training plan'};
  const summary=visible.length?visible.map(r=>r.date+': '+r.sets.slice(0,4).map(describe).join(' / ')+(r.sets.length>4?' / '+(r.sets.length-4)+' more recorded sets':'')+'. '+r.confirmed+' explicitly completed; '+r.unmarked+' completion unmarked.').join(' '):'No saved working sets for '+selected.name+(entry.today?' today ('+asOf+')':' through '+asOf)+'.';
  let text=selected.name+' — '+summary;
  if(entry.scenario){
   const s=entry.scenario,pair=comparison(review.sessions),
    last=latest?.sets.at(-1),example=s.lastSet?(last&&usable(last)?last:null):pair?.current||latest?.sets.find(usable);
   let detail;
   const hypotheticalLabel=entry.explain?'Why this matters: ':'Hypothetical only: ';
   if(s.kind==='reps'){
    detail='If you completed '+s.reps+' rep'+(s.reps===1?'':'s')+' instead, '+(example?(example.reps===s.reps?'the rep count would match this recorded example, but load and actual RPE would still need to match.':'that would not be a same-rep comparison with the recorded '+example.reps+'-rep set.'): 'I would need the intended reps, actual load and effort before comparing the set.');
    detail+=' Do not infer progress or add weight from that alone. Compare what was actually completed against the reviewed target.';
   }else if(s.kind==='missed-rep'){
    detail='If you missed a rep, treat the completed reps and actual effort as the outcome, not the prescribed reps. It would not be an equivalent completed set unless reps, load and effort are confirmed. Do not force an extra attempt or increase simply to make up the miss.';
   }else{
    const effort=s.relative?s.relative+' than expected':'RPE '+s.rpe;
    detail='If '+(s.lastSet?'your last set was at ':'effort was ')+effort+', '+(example?'the recorded reference is RPE '+example.rpe+' at '+example.reps+' reps. ':'there is no explicitly completed comparable example with known RPE to use. ');
    detail+='A higher RPE at the same weight and reps is not evidence for an increase; a lower RPE alone does not establish a progression trend. Check the prescribed effort cap and recovery before reviewing the next target.';
   }
   const evidence={...review,comparison:s.lastSet?null:pair,...(s.lastSet?{lastSetReference:example||null}:{}),hypothetical:{kind:s.kind,...(s.reps!=null?{reps:s.reps}:{}),...(s.rpe!=null?{rpe:s.rpe}:{}),...(s.relative?{relative:s.relative}:{}),...(s.lastSet?{lastSet:true}:{})}};
   if(entry.explain){
    const actual=example?('The saved reference is '+example.reps+' reps × '+example.weight+' at RPE '+example.rpe+'. '):'Comparable saved effort evidence is incomplete. ';
    const reason=s.kind==='reps'?'A different rep count changes the amount of work and makes a load-only comparison ambiguous. Even an equal rep count needs comparable effort and completion.':s.kind==='missed-rep'?'A prescribed rep is a target, not evidence of a completed rep. Recording only completed work prevents a false comparison.':'RPE describes reported effort, so the same load and reps at a different RPE are not equivalent performance evidence.';
    detail=actual+reason+' I would compare the actual completed set with the reviewed target before discussing a change.';
   }
   const reference=entry.explain?'':text+'\n\n';
   return response(reference+hypotheticalLabel+selected.name+': '+detail+' This is a scenario, not saved performance. No workout or program changed.',[evidence],selected.name,['Why?','Should I keep the same weight?','What if my RPE is higher?'],[...historyActions,planAction]);
  }
  if(!entry.progress)return response(text+' This is saved history, not the unsaved logger or planned training.',[{...review,sessions:visible}],selected.name,['What should I do next time?'],historyActions);
  if(entry.today&&!today.length&&latest)text+=' The latest saved session was '+latest.date+': '+latest.sets.slice(0,4).map(describe).join(' / ')+'.';
  const p=entry.progress,proposal=p.amount?(p.direction==='candidate'?'Your suggested '+p.amount+' '+p.unit+' target':p.direction==='reduce'?'Your proposed '+p.amount+' '+p.unit+' reduction':'Your proposed '+p.amount+' '+p.unit+' increase'):'The next-session load';
  const pair=comparison(review.sessions);
  if(entry.explain){
   const detail=pair?'The reason is the saved comparison: '+pair.previousDate+' '+pair.previous.weight+' → '+pair.currentDate+' '+pair.current.weight+', both '+pair.current.reps+' reps at RPE '+pair.current.rpe+'. '+(pair.current.weightKg>pair.previous.weightKg+0.0001?'That supports a heavier equivalent example, not a guarantee of readiness.':'It does not demonstrate a heavier equivalent load.'):'The saved sessions do not contain two explicitly completed sets on different dates with matching reps and known RPE. Without a like-for-like comparison, I cannot infer readiness from the load alone.';
   return response(selected.name+' — Why: '+detail+' '+proposal+' still depends on the reviewed effort cap, program phase and recovery. No workout or program changed.',[{...review,comparison:pair,proposal:{direction:p.direction,...(p.amount?{amount:p.amount,unit:p.unit}:{})}}],selected.name,['What if I only got 4 reps?','Should I keep the same weight?'],[...historyActions,planAction]);
  }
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
  return response(text,[{...review,comparison:pair,proposal:{direction:p.direction,...(p.amount?{amount:p.amount,unit:p.unit}:{})}}],selected.name,['Why?','Should I keep the same weight?'],[...historyActions,planAction]);
 }
 return {returnAnswer,reportAnswer,answer};
});
