/* Offline, read-only nutrition evidence. A blank or incomplete day is not
 * zero intake, and an association in the log is not a causal training finding. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./nutrition-model'),require('./decision-readiness'),require('./training-week-start'));
 else root.LoadnoteCoachNutrition=factory(root.LoadnoteNutrition,root.LoadnoteReadiness,root.LoadnoteWeekStart);
})(typeof globalThis!=='undefined'?globalThis:this,function(N,Readiness,Week){
 'use strict';
 const metrics={protein:['Protein','g'],calories:['Calories','kcal'],carbs:['Carbohydrates','g'],fat:['Fat','g'],fiber:['Fiber','g']};
 const patterns={protein:/\bprotein\b/i,calories:/\b(?:calories?|kcal|caloric|energy intake)\b/i,carbs:/\b(?:carbs?|carbohydrates?)\b/i,fat:/\b(?:dietary fat|fat intake|fat grams|grams of fat|fat did i|average fat|my fat)\b/i,fiber:/\b(?:fiber|fibre)\b/i};
 const clean=x=>String(x??'').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x;
 const move=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 const numeric=v=>typeof v==='number'||typeof v==='string'&&v.trim()?N.number(v):null;
 const rounded=x=>Math.round(x*1000)/1000;
 const fmt=x=>String(Math.round(x*10)/10);
 const select=q=>Object.keys(metrics).filter(k=>patterns[k].test(q));
 function period(q){
  if(/\b(?:last|past|previous|over the last)\s+(?:28|twenty.eight)\s+days?\b|\b(?:last|past)\s+(?:four|4)\s+weeks?\b/i.test(q))return '28';
  if(/\b(?:last|past|previous|over the last)\s+(?:7|seven)\s+days?\b|\b(?:last|past)\s+seven\s+days?\b/i.test(q))return '7';
  if(/\b(?:this|current) week\b/i.test(q))return 'this-week';
  if(/\blast week\b/i.test(q))return 'last-week';
  if(/\byesterday\b/i.test(q))return 'yesterday';
  if(/\btoday\b/i.test(q))return 'today';
  if(/\b(?:last|past|previous)\s+(?:\d+|one|two|three|five|six|eight|nine|ten)\s+(?:days?|weeks?|months?)\b|\b(?:this|last|past) month\b|\b\d{4}-\d{2}-\d{2}\b/i.test(q))return 'unsupported';
  return null;
 }
 function request(q,history=[]){
  q=clean(q);
  if(!q||q.length>500||/\b(?:save|delete|edit|set|change|update|log) (?:my |a |the )?(?:nutrition|food|meal|target|protein|calorie|carb|fat|fiber)\b/i.test(q)||/^(?:what is|define|explain)\s+(?:protein|calories|carbs|fat|fiber|nutrition)\b/i.test(q))return null;
  let keys=select(q);
  const broad=/\b(?:nutrition|food logs?|diet|macros?|intake|eating|food)\b/i.test(q);
  const personal=/\b(?:my|did i|have i|am i|was i|i (?:eat|ate|logged|eating|meet|met|consum|hit))\b/i.test(q);
  const context=/\b(?:recovery|fatigue|performance|strength|training|workouts?|sessions?|rpe|progress|squat|bench|deadlift)\b/i.test(q);
  const target=/\b(?:target|goal|enough|meeting|meet|hitting|hit|adequate)\w*\b/i.test(q);
  const p=period(q);
  // A bounded follow-up can carry only the preceding user's request, not
  // assistant prose or data. Re-read today's saved records for every reply.
  const priorTurns=(Array.isArray(history)?history:[]).filter(t=>t?.role==='user').slice(-6);
  const previous=priorTurns.pop()?.content;
  const follow=/^(?:(?:and|what about|how about|instead|for)\b|why\??$)/i.test(q);
  if(follow&&previous){
   const prior=request(previous,priorTurns);
   if(prior&&(keys.length||p||context||/^why\??$/i.test(q)))return {...prior,keys:keys.length?keys:prior.keys,period:p||prior.period,context:context||prior.context,target:target||prior.target,why:/^why/i.test(q),total:/\baverage\b/i.test(q)?false:/\btotal\b/i.test(q)?true:prior.total};
  }
  if(!keys.length&&!broad||!personal&&!/^(?:review|show) (?:nutrition|food logs?|macros?|calories|protein)\b/i.test(q))return null;
  if(/\b(?:how much|how many) (?:protein|calories|carbs|fat|fiber) should i\b/i.test(q)&&!/\b(?:my (?:log|intake|history|target)|based on)\b/i.test(q))return null;
  if(/\b(?:how (?:do|can) i (?:log|add|enter|record|scan)|where (?:is|do i find)|how (?:do|can) i use)\b/i.test(q))return null;
  if(!/\b(?:average|averag\w*|total|how much|how many|review|show|compare|what|how (?:was|is|am)|enough|target|goal|did|affect\w*|impact\w*|support\w*|related|relationship|intake|is my|does my|am i)\b/i.test(q))return null;
  if(!keys.length)keys=/\bmacros?\b/i.test(q)?['protein','carbs','fat','calories']:['protein','calories'];
  const total=/\btotal\b/i.test(q)||!/\baverag\w*\b/i.test(q)&&/\bhow (?:many|much)\b/i.test(q)&&/\b(?:eat|ate|consum\w*|log\w*|have)\b/i.test(q);
  return {keys,period:p||'7',total,context,target};
 }
 function range(asOf,kind,weekStart){
  const offset=(Week.dayIndex(asOf)-(Number.isInteger(weekStart)&&weekStart>=0&&weekStart<7?weekStart:Week.get())+7)%7;
  const startWeek=move(asOf,-offset);
  if(kind==='this-week')return {start:startWeek,end:asOf};
  if(kind==='last-week')return {start:move(startWeek,-7),end:move(startWeek,-1)};
  if(kind==='today'||kind==='yesterday'){const end=kind==='today'?asOf:move(asOf,-1);return {start:end,end};}
  return {start:move(asOf,kind==='28'?-27:-6),end:asOf};
 }
 function review(state,{start,end,keys=Object.keys(metrics)}){
  if(!date(start)||!date(end)||start>end)throw Error('Invalid nutrition dates');
  const days=Math.round((Date.parse(end)-Date.parse(start))/86400000)+1,map=new Map();
  for(const n of state.nutrition||[])if(date(n?.date)&&n.date>=start&&n.date<=end){if(!map.has(n.date))map.set(n.date,[]);map.get(n.date).push(n);}
  const rows=[],duplicates=[];
  for(const [day,items] of map){
   if(items.length!==1){duplicates.push(day);continue;}
   const n=items[0];
   // Clearing a day creates a saved empty food row containing zero totals.
   // That is not evidence of actual zero intake. Legacy nonempty totals
   // without food details are still valid when explicitly marked complete.
   if(Array.isArray(n.foods)&&!n.foods.length&&!N.fields.some(k=>numeric(n[k])>0)||!Array.isArray(n.foods)&&!N.fields.some(k=>numeric(n[k])!==null)){continue;}
   const row={date:day,complete:n.complete===true,values:{}};
   const hasFoods=Array.isArray(n.foods)&&n.foods.length>0;
   for(const k of keys){
    const stored=numeric(n[k]);
    let measured=stored;
    if(hasFoods){
     const known=n.foods.map(f=>numeric(f?.[k]));
     const calc=known.every(v=>v!==null)?rounded(known.reduce((a,b)=>a+b,0)):null;
     // Never repair an unknown or inconsistent aggregate silently.
     measured=calc!==null&&stored!==null&&Math.abs(calc-stored)<0.0011?stored:null;
    }
    row.values[k]=measured;
   }
   rows.push(row);
  }
  const complete=rows.filter(r=>r.complete),partial=rows.length-complete.length;
  const values={};
  for(const k of keys){
   const eligible=complete.filter(r=>r.values[k]!==null),sum=eligible.length?rounded(eligible.reduce((n,r)=>n+r.values[k],0)):null;
   const target=numeric(state.nutritionTargets?.[k]);
   values[k]={knownDays:eligible.length,unknownComplete:complete.length-eligible.length,total:sum,average:eligible.length?rounded(sum/eligible.length):null,target:target>0?target:null,atOrAbove:target>0?eligible.filter(r=>r.values[k]>=target).length:null,dates:eligible.map(r=>r.date).sort()};
   if(days===1){const one=rows[0];values[k].partialValue=one&&!one.complete?one.values[k]:null;}
  }
  return {start,end,days,completeDays:complete.length,partialDays:partial,blankDays:days-rows.length-duplicates.length,duplicateDays:duplicates.length,values};
 }
 function context(state,r,asOf,now){
  const cutoff=now<asOf+'T23:59:59.999Z'?now:asOf+'T23:59:59.999Z',ids=new Map();
  for(const w of state.workouts||[])ids.set(String(w.id),1+(ids.get(String(w.id))||0));
  const logs=Readiness.workoutsAt(state,asOf,cutoff,false).workouts.filter(w=>w.id&&ids.get(String(w.id))===1&&w.date>=r.start&&w.date<=r.end);
  const performed=s=>s&&s.done!==false&&s.completed!==false&&!s.skipped&&!s.failed&&!s.warmup&&!s.isWarmup&&!['warmup','failed','skipped','incomplete'].includes(s.status)&&s.type!=='warmup'&&Number(s.reps)>0;
  let working=0,knownRpe=0,highRpe=0;const dates=new Set();
  for(const w of logs){let observed=false;for(const e of w.exercises||[]){if(e.type==='cardio'||e.type==='practice'||e.trackBy==='duration')continue;for(const s of e.sets||[])if(performed(s)){observed=true;working++;if(numeric(s.rpe)>=1&&numeric(s.rpe)<=10){knownRpe++;if(Number(s.rpe)>=9)highRpe++;}}}if(observed)dates.add(w.date);}
  const checkins=(state.coachingReviews||[]).filter(c=>c?.kind==='weekly'&&date(c.asOf)&&c.asOf>=r.start&&c.asOf<=r.end&&typeof c.createdAt==='string'&&c.createdAt<=cutoff&&c.checkIn&&['unknown','adequate','poor'].includes(c.checkIn.sleep)&&['unknown','usual','elevated'].includes(c.checkIn.soreness)&&['unknown','usual','elevated'].includes(c.checkIn.fatigue)).sort((a,b)=>a.asOf.localeCompare(b.asOf)||a.createdAt.localeCompare(b.createdAt));
  const check=checkins.at(-1);
  return {trainingDays:dates.size,working,knownRpe,highRpe,overlap:Object.fromEntries(Object.entries(r.values).map(([k,v])=>[k,v.dates.filter(d=>dates.has(d)).length])),checkIn:check?{date:check.asOf,sleep:check.checkIn.sleep,fatigue:check.checkIn.fatigue,soreness:check.checkIn.soreness}:null};
 }
 function answer(state,question,{asOf,now=new Date().toISOString(),history=[],weekStart}={}){
  if(!date(asOf))return null;
  const q=request(question,history);if(!q)return null;
  const response=(text,evidence=[],actions=[{kind:'nutrition-history',label:'Review nutrition history'}])=>({text,source:'Offline Coach · saved nutrition evidence',readOnly:true,evidence,actions,intent:{topic:'nutrition-evidence'},followUps:['What about the last 28 days?','What about calories?']});
  if(q.period==='unsupported')return response('I can review today, yesterday, this or last training week, or the last 7 or 28 days. Which period do you want?');
  try{
   const r=review(state,{...range(asOf,q.period,weekStart),keys:q.keys});
   const lines=['Nutrition log · '+r.start+' to '+r.end+' ('+r.days+' day'+(r.days===1?'':'s')+').'];
   for(const k of q.keys){
    const [label,unit]=metrics[k],v=r.values[k];
    if(v.knownDays){
     const value=q.total?fmt(v.total)+' '+unit+' total across '+v.knownDays+' complete day(s) with known values; '+fmt(v.average)+' '+unit+'/day average':fmt(v.average)+' '+unit+'/day average across '+v.knownDays+' complete day(s) with known values';
     lines.push(label+': '+value+'.');
    }else if(v.partialValue!=null)lines.push(label+': '+fmt(v.partialValue)+' '+unit+' logged so far on a partial day; no complete-day average.');
    else lines.push(label+': no complete day with a known value; no reliable average or total.');
    if(v.unknownComplete)lines.push(v.unknownComplete+' complete day(s) lack a reliable '+label.toLowerCase()+' value.');
    if(v.target!=null)lines.push('Current saved '+label.toLowerCase()+' target: '+fmt(v.target)+' '+unit+'/day.'+(v.knownDays?' '+v.atOrAbove+'/'+v.knownDays+' usable days at or above this current reference, not necessarily the historical target.':''));
    else if(q.target)lines.push('No saved '+label.toLowerCase()+' target to compare; I cannot determine whether your intake meets your goal.');
   }
   if(q.why)lines.push('Only complete days with a known nutrient total support a daily average; each nutrient may have a different denominator.');
   lines.push('Coverage: '+r.completeDays+' complete, '+r.partialDays+' partial/unconfirmed, '+r.blankDays+' blank/unlogged'+(r.duplicateDays?', '+r.duplicateDays+' duplicate date(s) need review':'')+'. Partial, blank and unknown nutrient values are excluded, not counted as zero. Totals describe only usable days, not total actual intake for the period.');
   let training=null;
   if(q.context){
    training=context(state,r,asOf,now);
    lines.push('Same dates: '+training.trainingDays+' days with saved working-set entries; '+training.knownRpe+'/'+training.working+' entries have recorded RPE, '+training.highRpe+' at RPE 9 or higher.');
    for(const k of q.keys)lines.push(metrics[k][0]+' known on '+training.overlap[k]+'/'+training.trainingDays+' logged training days.');
    if(training.checkIn){const c=training.checkIn;lines.push('Saved recovery check-in '+c.date+': sleep '+c.sleep+', soreness '+c.soreness+', fatigue '+c.fatigue+'.');}
    else lines.push('No saved recovery check-in in this window; recovery is unknown.');
    lines.push('Nutrition may be useful context for recovery, but these records do not establish that intake caused any change in strength or fatigue. Review comparable training, reported recovery and logging coverage before considering changes; do not adjust the program from food logs alone.');
   }
   lines.push('No nutrition target, workout or program changed.');
   return response(lines.join(' '),[{...r,training}], [{kind:'nutrition-history',label:'Review nutrition history'},...(q.context?[{kind:'check-in',label:'Review recovery check-in'}]:[])]);
  }catch{return response('I could not validate the saved nutrition dates or totals. Review Nutrition history; no records were changed.');}
 }
 return {answer,request,review,range};
});
