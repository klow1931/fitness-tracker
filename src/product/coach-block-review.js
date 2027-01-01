/* Read-only multi-block evidence. Exact owned Calendar sessions, captured
 * revisions and performed sets are separate from intent and recovery reports. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./coach-followthrough'),require('./schedule'),require('./session-intent'),require('./coach-training-history'),require('./decision-readiness'),require('./program-review'),require('./custom-program-weekly-review'));
 else root.LoadnoteCoachBlockReview=factory(root.LoadnoteCoachFollowthrough,root.LoadnoteSchedule,root.LoadnoteIntent,root.LoadnoteCoachTrainingHistory,root.LoadnoteReadiness,root.LoadnoteProgramReview,root.LoadnoteCustomProgramWeeklyReview);
})(typeof globalThis!=='undefined'?globalThis:this,function(Follow,S,I,H,R,BuilderReview,CustomReview){
 'use strict';
 const clean=q=>String(q??'').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
 const norm=q=>clean(q).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const phrase=(q,x)=>!!norm(x)&&(' '+norm(q)+' ').includes(' '+norm(x)+' ');
 const move=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
 const number=x=>typeof x==='number'&&Number.isFinite(x)?x:typeof x==='string'&&x.trim()&&Number.isFinite(Number(x))?Number(x):null;
 const confirmed=s=>s&&(s.done===true||s.completed===true)&&s.done!==false&&s.completed!==false&&!s.skipped&&!s.failed&&!s.warmup&&!s.isWarmup&&s.type!=='warmup'&&!['skipped','failed','warmup','incomplete'].includes(s.status)&&Number.isInteger(number(s.reps))&&number(s.reps)>0;
 const strength=e=>e&&e.type!=='cardio'&&e.type!=='practice'&&e.trackBy!=='duration';
 // Cardio is saved at exercise level (minutes and explicit distance
 // units); timed holds are confirmed sets measured in seconds. Neither
 // contributes to strength volume, target-RPE pairs, or a 1RM trend.
 const active=v=>v&&v.done!==false&&v.completed!==false&&!v.skipped&&!v.failed&&!v.warmup&&!v.isWarmup&&v.type!=='warmup'&&!['skipped','failed','warmup','incomplete'].includes(v.status);
 const activity=()=>({cardioEntries:0,cardioMinutes:0,cardioMinutesKnown:0,km:0,mi:0,unknownDistanceUnit:0,timedSets:0,timedSeconds:0});
 function addActivity(out,w){
  for(const e of w.exercises||[]){
   if(!active(e))continue;
   if(e.type==='cardio'){
    const minutes=number(e.duration),distance=number(e.distance);
    if(!(minutes>0||distance>0))continue;
    out.cardioEntries++;if(minutes>0){out.cardioMinutes+=minutes;out.cardioMinutesKnown++;}
    if(distance>0){if(['km','mi'].includes(e.distanceUnit))out[e.distanceUnit]+=distance;else out.unknownDistanceUnit++;}
   }else if(e.trackBy==='duration'&&e.type!=='practice'){
    for(const set of e.sets||[])if(active(set)&&(set.done===true||set.completed===true)&&number(set.duration)>0){out.timedSets++;out.timedSeconds+=number(set.duration);}
   }
  }
  return out;
 }
 function finishActivity(a){return Object.fromEntries(Object.entries(a).map(([k,v])=>[k,round(v)]));}
 function activityText(a){
  const parts=[];
  if(a.cardioEntries)parts.push(a.cardioEntries+' logged cardio '+(a.cardioEntries===1?'activity':'activities')+'; '+(a.cardioMinutesKnown?a.cardioMinutes+' min across '+a.cardioMinutesKnown+' with recorded duration':'duration unknown')+(a.km?' · '+a.km+' km':'')+(a.mi?' · '+a.mi+' mi':'')+(a.unknownDistanceUnit?' · '+a.unknownDistanceUnit+' distance entries with unknown units excluded':''));
  if(a.timedSets)parts.push(a.timedSets+' confirmed timed set'+(a.timedSets===1?'':'s')+' / '+a.timedSeconds+' s');
  return parts.join('; ');
 }
 const tally=()=>({linked:0,skipped:0,unconfirmed:0,cancelled:0,scheduled:0,ambiguous:0});
 const round=x=>Math.round(x*1000)/1000;
 function request(question){
  const q=clean(question);
  if(q.length>500||/\b(?:nutrition|protein|calories|diet|weight loss|delete|cancel|schedule|save|create|build|generate|replace|apply|injury|pain)\b/i.test(q))return null;
  if(/\b(?:weekly sets|each week|per week)\b/i.test(q)&&!/\b(?:blocks?|programs?)\b/i.test(q))return null;
  const history=/\b(?:review|compare|progress|performance|how (?:did|have|was|has|am)|what (?:worked|changed|improved)|which .*? (?:worked|better)|adherence|volume|results|training history)\b/i.test(q);
  const periods=/\b(?:past|last|previous|over|across|throughout)\b/i.test(q)&&/\b(?:blocks?|programs?|months?|year|weeks?)\b/i.test(q);
  const multi=/\b(?:multiple|training blocks|programs|blocks|long.term|year.long|block.to.block)\b/i.test(q);
  const end=/\b(?:last|previous|completed|end of (?:my|this|the)) (?:training )?(?:block|program)\b/i.test(q);
  const explicitYear=/\b(?:year to date|this year|last year|past year|12 months|twelve months|365 days)\b/i.test(q);
  if(!history||!(multi||end||explicitYear||(periods&&/\b(?:12|26|52|twelve|twenty.six|fifty.two) weeks|\b(?:3|6|three|six) months\b/i.test(q))))return null;
  if(/\b(?:should i|what should i|recommend)\b.*\bnext (?:block|program)\b/i.test(q)&&!multi&&!explicitYear&&!periods)return null;
  let mode='recent',days=null,count=3,ended=false;
  if(/\b(?:this year|year to date)\b/i.test(q))mode='this-year';
  else if(/\blast year\b/i.test(q)&&!/\b(?:over|across|throughout|during) (?:the )?last year\b/i.test(q))mode='last-year';
  else if(explicitYear||/\b(?:52|fifty.two) weeks\b/i.test(q)){mode='rolling';days=365;}
  else if(/\b(?:6|six) months\b|\b(?:26|twenty.six) weeks\b/i.test(q)){mode='rolling';days=182;}
  else if(/\b(?:3|three) months\b|\b(?:12|twelve) weeks\b/i.test(q)){mode='rolling';days=84;}
  else{
   const n=q.match(/\b(?:last|previous|past) (one|two|three|four|five|six|[1-6]) (?:training )?(?:blocks?|programs?)\b/i);
   if(n){count={one:1,two:2,three:3,four:4,five:5,six:6}[n[1].toLowerCase()]||Number(n[1]);ended=true;}
   else if(end){count=1;ended=!/\bend of (?:my|this|the)\b/i.test(q);}
  }
  return {mode,days,count,ended,q};
 }
 function selection(state,q,cutoff){
  const catalog=(state.exerciseCatalog||[]).filter(e=>e?.id!=null&&norm(e.name));
  const hits=catalog.flatMap(e=>[e.name,...(Array.isArray(e.aliases)?e.aliases:[])].filter(n=>phrase(q,n)).map(n=>({e,label:norm(n)})));
  const unique=[...new Map(hits.filter(h=>!hits.some(x=>x.label!==h.label&&phrase(x.label,h.label))).map(h=>[String(h.e.id),h.e])).values()];
  const allRoles=R.list(state.exerciseRoles||[],cutoff),roles=allRoles.filter(r=>r.role==='competition');
  const names=new Set(),ambiguities=[];
  for(const e of unique){if(catalog.filter(x=>norm(x.name)===norm(e.name)).length!==1)ambiguities.push(e.name);else names.add(String(e.id));}
  const requested=/\b(?:accessories|accessory work|accessory volume)\b/i.test(q);
  for(const lift of ['squat','bench','deadlift'])if(phrase(q,lift)&&!unique.some(e=>[e.name,...(e.aliases||[])].some(n=>phrase(n,lift)))){
   // Do not silently substitute a variant with a competition movement.
   if(/\b(?:close.grip|sumo|conventional|romanian|paused?|tempo|incline|front|safety.bar|deficit)\b/i.test(q)){ambiguities.push('exact '+lift+' variation');continue;}
   const matched=roles.filter(r=>r.competitionLift===lift).map(r=>catalog.find(e=>String(e.id)===String(r.exerciseId))).filter(Boolean);
   if(matched.length===1)names.add(String(matched[0].id));else ambiguities.push(lift);
  }
  const explicit=names.size>0||ambiguities.length>0||requested;
  const accessoryIds=allRoles.filter(r=>['supplemental','assistance','isolation-rehab'].includes(r.role)).map(r=>String(r.exerciseId)),variationIds=allRoles.filter(r=>r.role==='close-variation').map(r=>String(r.exerciseId));
  const defaults=['squat','bench','deadlift'].flatMap(lift=>{const m=roles.filter(r=>r.competitionLift===lift);return m.length===1?[String(m[0].exerciseId)]:[];});
  return {ids:explicit?[...names]:defaults,explicit,accessories:requested,ambiguities,competitionIds:defaults,accessoryIds,variationIds,catalog};
 }
 function recoveryRows(state,cutoff){
  const builder=BuilderReview.validate(state.programReviews||[]).filter(r=>r.createdAt<=cutoff).map(r=>({kind:'reviewed-program',id:r.programId,week:r.week,date:r.asOf,createdAt:r.createdAt,values:r.recovery,choices:r.choices,changes:r.changes||[]}));
  const custom=CustomReview.validate(state.customProgramWeeklyReviews||[]).filter(r=>r.createdAt<=cutoff).map(r=>({kind:'custom-program',id:r.programId,week:r.week,date:r.through,from:r.from,createdAt:r.createdAt,values:r.checkIn,choices:null,changes:[]}));
  return [...builder,...custom];
 }
 function inspect(state,{asOf,now=new Date().toISOString(),dayEnd,query=request('Review my training blocks')}={}){
  if(!S.date(asOf)||!iso(now)||!query)throw Error('Choose a valid multi-block review date');
  // The displayed date is local, but saved timestamps are absolute. Use
  // the same explicit end-of-local-day boundary as Calendar; historical
  // callers without a boundary retain UTC semantics. Never see past now.
  const end=S.dayBoundary(asOf,dayEnd),cutoff=now<end?now:end;
  const all=Follow.programs(state,cutoff,{includeArchived:true}).filter(p=>p.startDate<=asOf).sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.id.localeCompare(b.id));
  let from,through=asOf,programs=all;
  if(query.mode==='this-year')from=asOf.slice(0,4)+'-01-01';
  else if(query.mode==='last-year'){const y=String(Number(asOf.slice(0,4))-1);from=y+'-01-01';through=y+'-12-31';}
  else if(query.mode==='rolling')from=move(asOf,1-query.days);
  else{
   programs=all.filter(p=>!query.ended||p.endDate<asOf).slice(-query.count);
   from=programs[0]?.startDate||asOf;
  }
  const records=S.validate(state.scheduledSessions||[]),byId=new Map(records.map(r=>[r.id,r])),workouts=R.workoutsAt(state,asOf,cutoff,false).workouts;
  const idCounts=new Map();for(const w of state.workouts||[])if(S.date(w.date)&&w.date<=asOf&&(!w.createdAt||w.createdAt<=cutoff))idCounts.set(String(w.id),(idCounts.get(String(w.id))||0)+1);
  const linked=new Map();for(const w of workouts){const id=w.sessionIntent?.schedule?.id;if(id){if(!linked.has(id))linked.set(id,[]);linked.get(id).push(w);}}
  const rows=S.rows(records,workouts,{asOf,knownAt:cutoff,dayEnd:end}),own=(p,r)=>r.id.startsWith(p.prefix)&&r.prescription?.source?.referenceId===p.id;
  programs=programs.filter(p=>p.startDate<=through&&(p.endDate>=from||rows.some(r=>own(p,r)&&r.date>=from&&r.date<=through)));
  const selected=selection(state,query.q,cutoff),catalog=new Map(selected.catalog.map(e=>[String(e.id),e])),targetFor=H.targetResolver(state,workouts,asOf);
  const occupied=new Set(),attributed=new Set(),blocks=[],reviewRows=recoveryRows(state,cutoff);
  for(const p of programs){
   const counts=tally(),movements=new Map(),reasons={},sessions=[],otherActivity=activity(),changes={modified:0,changedIdentity:0,partial:0};
   const owned=rows.filter(r=>own(p,r)&&r.date>=from&&r.date<=through);
   for(const r of owned){
    // Unique exact ownership; even overlapping plan date ranges do not double-credit a log.
    if(programs.filter(other=>own(other,r)).length!==1){counts.ambiguous++;continue;}
    occupied.add(r.id);
    const links=linked.get(r.id)||[];
    if(r.state!=='completed'&&!links.length){counts[r.state]++;continue;}
    const w=links[0],rev=byId.get(r.id)?.revisions.filter(v=>v.recordedAt<=w?.createdAt).at(-1);
    let valid=false;try{valid=links.length===1&&(idCounts.get(String(w.id))??1)===1&&iso(w.createdAt)&&w.createdAt<=cutoff&&w.date===r.date&&r.status==='scheduled'&&rev?.recordedAt===w.sessionIntent?.schedule?.revisionAt&&rev.context.date===w.date&&rev.context.status==='scheduled'&&JSON.stringify(I.prescription(w.sessionIntent.prescription))===JSON.stringify(rev.context.prescription)&&I.planTiming(rev.context.prescription,w.date,w.sessionIntent.timing)==='before-training';}catch{}
    if(!valid||attributed.has(String(w.id))){counts.ambiguous++;continue;}
    counts.linked++;attributed.add(String(w.id));sessions.push({id:String(w.id),date:w.date,scheduleId:r.id});addActivity(otherActivity,w);
    const reason=w.sessionIntent.deviationReason||'none';if(reason!=='none')reasons[reason]=(reasons[reason]||0)+1;
    const planIds=new Set((rev.context.prescription.plannedExercises||[]).filter(strength).map(e=>String(e.exerciseId)));
    let changed=false,actualCount=0,plannedCount=(rev.context.prescription.plannedExercises||[]).filter(strength).reduce((n,e)=>n+(e.sets||[]).length,0);
    // Confirmed working-set entries only. An observed substitution is kept
    // under its own exact saved identity and never credited to the original.
    for(const e of (w.exercises||[]).filter(strength)){
     const sets=(e.sets||[]).filter(confirmed);actualCount+=sets.length;
     if(!sets.length)continue;
     const id=e.exerciseId==null?null:String(e.exerciseId),entry=id==null?null:catalog.get(id);
     if(id&&!planIds.has(id))changed=true;
     const convention=e.loadConvention||'total',key=entry?id+'|'+convention:'unidentified|'+convention;
     const g=movements.get(key)||{id:entry?id:null,name:entry?.name||'Unidentified movement',convention,sets:0,reps:0,weighted:0,volumeKg:0,actual:0,targets:0,paired:0,above:0,at:0,below:0,signatures:new Map()};
     for(const s of sets){
      const reps=number(s.reps),kg=number(s.weight),rpe=number(s.rpe);g.sets++;g.reps+=reps;
      if(kg!==null&&kg>=0){g.weighted++;g.volumeKg+=kg*reps;}
      const effort=rpe!==null&&rpe>=1&&rpe<=10;if(effort)g.actual++;
      const target=targetFor(w,e,s)?.value;if(target!=null){g.targets++;if(effort){g.paired++;g[rpe>target?'above':rpe<target?'below':'at']++;}}
      if(entry&&effort&&kg>0){const k=reps+'|'+rpe,h=g.signatures.get(k)||{reps,rpe,bestKg:0,dates:new Set()};h.bestKg=Math.max(h.bestKg,kg);h.dates.add(w.date);g.signatures.set(k,h);}
     }
     movements.set(key,g);
    }
    if(changed)changes.changedIdentity++;
    if(reason!=='none'||changed)changes.modified++;
    if(actualCount<plannedCount)changes.partial++;
   }
   const recovery={reported:0,concerns:0,unknown:0,approvedReviews:0,approvedTargetEdits:0};
   const grouped=new Map();
   for(const v of reviewRows.filter(v=>v.id===p.id&&v.kind===p.kind&&v.date>=from&&v.date<=through&&v.week>=1&&v.week<=p.totalWeeks&&v.date<=v.createdAt.slice(0,10))){
    // Reviews belong to exact plan/week. Only the latest report per week is
    // used; a later recheck never creates an extra recovery week.
    const end=move(p.startDate,v.week*7-1);if(v.date<end||v.from&&v.from!==move(end,-6))continue;
    const prior=grouped.get(v.week);if(!prior||v.createdAt>prior.createdAt)grouped.set(v.week,v);
   }
   for(const v of grouped.values()){
    const c=v.values||{},concern=['worse','poor','elevated'].some(x=>[c.sleep,c.soreness,c.fatigue].includes(x))||c.discomfort==='present';
    if(concern){recovery.reported++;recovery.concerns++;}
    else if(['sleep','soreness','fatigue'].every(k=>c[k]&&c[k]!=='unknown'))recovery.reported++;
    else recovery.unknown++;
    if(v.choices){recovery.approvedReviews++;recovery.approvedTargetEdits+=v.changes.filter(c=>{const rr=byId.get(c.id);return c.id.startsWith(p.prefix)&&rr?.revisions.some(x=>x.recordedAt===c.before.recordedAt&&JSON.stringify(x.context)===JSON.stringify(c.before.context))&&rr.revisions.some(x=>x.recordedAt===c.after.recordedAt&&JSON.stringify(x.context)===JSON.stringify(c.after.context));}).length;}
   }
   const groups=[...movements.values()].map(g=>({...g,volumeKg:round(g.volumeKg),signatures:[...g.signatures.values()].map(x=>({reps:x.reps,rpe:x.rpe,bestKg:x.bestKg,days:x.dates.size}))}));
   const full=p.startDate>=from&&p.endDate<=through&&p.endDate<asOf&&!p.archived;
   blocks.push({id:p.id,kind:p.kind,name:p.name,startDate:p.startDate,endDate:p.endDate,status:p.archived?'archived':full?'ended':'partial',counts,adherence:counts.linked+counts.skipped?Math.round(1000*counts.linked/(counts.linked+counts.skipped))/10:null,sets:groups.reduce((n,g)=>n+g.sets,0),paired:groups.reduce((n,g)=>n+g.paired,0),above:groups.reduce((n,g)=>n+g.above,0),actual:groups.reduce((n,g)=>n+g.actual,0),targets:groups.reduce((n,g)=>n+g.targets,0),movements:groups,activity:finishActivity(otherActivity),changes,reasons,recovery,sessions});
  }
  const totals=tally();for(const b of blocks)for(const k of Object.keys(totals))totals[k]+=b.counts[k];
  const outside=workouts.filter(w=>w.date>=from&&w.date<=through&&!attributed.has(String(w.id))).length;
  const unlinked=workouts.filter(w=>w.date>=from&&w.date<=through&&!w.sessionIntent?.schedule?.id&&w.id&&(w.createdAt==null||Number.isFinite(Date.parse(w.createdAt))&&Date.parse(w.createdAt)<=Date.parse(cutoff))&&(idCounts.get(String(w.id))??1)===1);
  const independent={workouts:unlinked.length,strengthSets:unlinked.reduce((n,w)=>n+(w.exercises||[]).filter(strength).reduce((m,e)=>m+(e.sets||[]).filter(confirmed).length,0),0),activity:finishActivity(unlinked.reduce(addActivity,activity()))};
  const linkedActivity=activity();for(const b of blocks)for(const k of Object.keys(linkedActivity))linkedActivity[k]+=b.activity[k];
  const otherCalendar=rows.filter(r=>r.date>=from&&r.date<=through&&!occupied.has(r.id)).length;
  const overlaps=programs.flatMap((p,i)=>programs.slice(i+1).filter(q=>p.startDate<=q.endDate&&q.startDate<=p.endDate).map(q=>[p.name,q.name]));
  const ids=selected.ids.length?selected.ids:!selected.explicit?[...new Set(blocks.flatMap(b=>b.movements.filter(g=>g.id).map(g=>g.id)))].slice(0,3):[];
  const comparisons=[];
  for(const id of ids){
   const groups=blocks.flatMap(b=>b.movements.filter(g=>g.id===id).map(g=>({b,g})));
   const lastBlock=groups.at(-1)?.b,latestGroups=groups.filter(g=>g.b===lastBlock);let match=null;
   for(const latest of latestGroups)for(const prev of groups.slice(0,-1).reverse()){
     if(prev.b.id===latest.b.id&&prev.b.kind===latest.b.kind||prev.g.convention!==latest.g.convention||prev.b.endDate>=latest.b.startDate)continue;
     const common=latest.g.signatures.flatMap(a=>prev.g.signatures.filter(b=>b.reps===a.reps&&b.rpe===a.rpe).map(b=>({a,b}))).sort((x,y)=>Math.min(y.a.days,y.b.days)-Math.min(x.a.days,x.b.days)||y.a.days+y.b.days-x.a.days-x.b.days||x.a.reps-y.a.reps||x.a.rpe-y.a.rpe);
     if(common.length){const candidate={previous:prev.b.name,current:latest.b.name,convention:latest.g.convention,previousKg:common[0].b.bestKg,currentKg:common[0].a.bestKg,reps:common[0].a.reps,rpe:common[0].a.rpe,previousDays:common[0].b.days,currentDays:common[0].a.days};if(!match||Math.min(candidate.previousDays,candidate.currentDays)>Math.min(match.previousDays,match.currentDays))match=candidate;break;}
   }
   comparisons.push({id,name:catalog.get(id)?.name||'Unidentified',match});
  }
  return {from,through,asOf,blocks,totals,adherence:totals.linked+totals.skipped?Math.round(1000*totals.linked/(totals.linked+totals.skipped))/10:null,outside,independent,activity:finishActivity(linkedActivity),otherCalendar,overlaps,comparisons,selected:{ids,explicit:selected.explicit,accessories:selected.accessories,competitionIds:selected.competitionIds,accessoryIds:selected.accessoryIds,variationIds:selected.variationIds,ambiguities:selected.ambiguities}};
 }
 function answer(state,question,opts={}){
  const q=request(question);if(!q||!S.date(opts.asOf))return null;
  const reply=(text,evidence=[],actions=[])=>({text,source:'Offline Coach · multi-block programming review',readOnly:true,exactLoggedVolume:true,evidence,actions,followUps:['What should I change next block?','Review my last training block','Compare my last three training blocks'],intent:{topic:'multi-block-programming'}});
  try{
   const r=inspect(state,{...opts,query:q});
   if(!r.blocks.length){
    const i=r.independent,more=activityText(i.activity);
    return reply('No verified scheduled program blocks were found for '+r.from+'–'+r.through+'. '+i.workouts+' independently saved workout record'+(i.workouts===1?'':'s')+', '+i.strengthSets+' confirmed working set'+(i.strengthSets===1?'':'s')+(more?'; '+more:'')+'. These records are not evidence of program adherence. '+(r.outside>i.workouts?(r.outside-i.workouts)+' other saved workout records could not be assigned to verified blocks. ':'')+'Review saved programs and Calendar before assigning past workouts to a block. No workout or program changed.',[r],[{kind:'calendar',label:'Review Calendar'}]);
   }
   const c=r.totals,unit=opts.unit==='lb'?'lb':'kg',weight=kg=>Math.round(kg*(unit==='lb'?2.2046226218:1)*10)/10+' '+unit;
   const lines=['Training blocks · '+r.from+'–'+r.through+' ('+r.blocks.length+' reviewed plans). '+c.linked+' verified linked workout records, '+c.skipped+' explicitly skipped, '+c.unconfirmed+' unconfirmed, '+c.cancelled+' cancelled, '+c.scheduled+' pending, '+c.ambiguous+' ambiguous. '+(r.adherence!=null?'Resolved-session adherence '+r.adherence+'% (linked ÷ (linked + skipped)). ':'No resolved-session adherence.')+' Linked workouts may be partial; unconfirmed is not missed.'];
   const linkedActivityText=activityText(r.activity);if(linkedActivityText)lines.push('Separate linked activity: '+linkedActivityText+'.');
   for(const b of r.blocks){
    const x=b.counts;let detail=b.name+' · '+b.startDate+'–'+b.endDate+' ('+b.status+'): '+x.linked+' linked / '+x.skipped+' skipped / '+x.unconfirmed+' unconfirmed'+(x.cancelled?' / '+x.cancelled+' cancelled':'')+(x.ambiguous?' / '+x.ambiguous+' ambiguous':'')+'; '+b.sets+' confirmed working sets, '+b.actual+' actual RPE, '+b.paired+' comparable prescribed/actual pairs ('+b.above+' above target)'+(b.changes.partial?', '+b.changes.partial+' logs with fewer confirmed strength sets than planned':'')+(b.changes.changedIdentity?', '+b.changes.changedIdentity+' logs with a different movement identity':'')+'. Saved program recovery: '+b.recovery.reported+' reported week(s), '+b.recovery.concerns+' flagged'+(!b.recovery.reported?' (unknown, not clearance)':'')+(b.recovery.approvedReviews?'; '+b.recovery.approvedReviews+' approved review(s), '+b.recovery.approvedTargetEdits+' future session target revisions':'')+'.';
    const activityDetail=activityText(b.activity);if(activityDetail)detail+=' Other recorded activity: '+activityDetail+'.';
    if(r.selected.explicit&&r.selected.ids.length)detail+=' '+b.movements.filter(g=>r.selected.ids.includes(g.id)).map(g=>g.name+' ('+g.convention+'): '+g.sets+' sets/'+g.reps+' reps, '+weight(g.volumeKg)+' summed load×reps across '+g.weighted+' known-load sets; '+g.actual+' actual RPE, '+g.paired+' paired, '+g.above+' above').join('; ')+'.';
    if(r.selected.accessories){const sum=ids=>b.movements.filter(g=>ids.includes(g.id)).reduce((n,g)=>n+g.sets,0);const other=b.movements.filter(g=>g.id&&![...r.selected.competitionIds,...r.selected.accessoryIds,...r.selected.variationIds].includes(g.id));detail+=' Current role mapping: '+sum(r.selected.accessoryIds)+' confirmed accessory sets, '+sum(r.selected.variationIds)+' close-variation sets, '+other.reduce((n,g)=>n+g.sets,0)+' other identified but unclassified sets.';}
    lines.push(detail);
   }
   for(const v of r.comparisons){const m=v.match;lines.push(v.name+': '+(m?m.previous+' → '+m.current+' best logged comparable set at '+m.reps+' reps and actual RPE '+m.rpe+' ('+m.convention+'): '+weight(m.previousKg)+' → '+weight(m.currentKg)+'; '+m.previousDays+'/'+m.currentDays+' matched-signature training days.':'No exact same-reps/same-actual-RPE, same-load-convention comparison across nonoverlapping blocks.'));}
   if(r.selected.ambiguities.length)lines.push('Confirm exact movement identity for '+r.selected.ambiguities.join(', ')+'.');
   if(r.overlaps.length)lines.push('Overlapping program dates found; outcomes stay with exact owned sessions and are not combined by date alone.');
   lines.push(r.outside+' other saved workout(s) are not attributed to these blocks; '+r.otherCalendar+' other Calendar session(s) are outside the reviewed scope. Prescribed effort is not actual effort; different variations are separate. Even comparable recorded loads do not establish a verified 1RM change. Reported recovery and recorded adjustments are context, not proof a block caused progress.');
   if(r.independent.workouts){const other=activityText(r.independent.activity);lines.push('Unlinked workout records: '+r.independent.workouts+'; '+r.independent.strengthSets+' confirmed working sets'+(other?'; '+other:'')+'. Separate from program totals.');}
   const recent=r.blocks.at(-1);
   if(recent.status!=='ended')lines.push('Latest block is partial or archived; do not treat its incomplete workload as a finished block.');
   if(recent.counts.unconfirmed||recent.counts.skipped)lines.push('First priority from '+recent.name+': review '+recent.counts.skipped+' skipped and '+recent.counts.unconfirmed+' unresolved session(s) before adding more planned volume.');
   const repeat=[];
   for(const v of r.comparisons){const observations=r.blocks.slice(-3).filter(b=>b.movements.some(g=>g.id===v.id&&g.paired>=3&&g.above>=3));if(observations.length>=2)repeat.push(v.name);}
   if(repeat.length)lines.push('Repeated above-target effort worth reviewing across distinct blocks: '+repeat.join(', ')+'. Verify current recovery and the next plan before choosing any dose adjustment.');
   if(recent.recovery.concerns)lines.push('The latest block has '+recent.recovery.concerns+' reported recovery concern week(s); ask about current recovery rather than treating historical effort as clearance.');
   if(recent.actual<recent.sets||recent.paired<recent.actual)lines.push('Latest block: '+recent.actual+'/'+recent.sets+' working sets have actual RPE; '+recent.paired+' exact prescribed/actual pairs. Confirm effort and target coverage before changing workload.');
   lines.push('For the next block, review unresolved sessions, comparable effort, completed volume, current recovery and planned movements before deciding to hold, increase or reduce. Do not copy missed sessions or automatically change a plan. Open the current reviewed program or Programming to review and approve any future changes. No workout or program changed.');
   const latest=r.blocks.filter(b=>b.status!=='archived').at(-1),actions=[...(latest?[{kind:'coach-followthrough',label:'Review '+latest.name,programId:latest.id,programKind:latest.kind}]:[]),{kind:'programming',label:'Review next program'},{kind:'calendar',label:'Review Calendar outcomes'}];
   return reply(lines.join('\n\n'),[r],actions);
  }catch{return reply('I could not validate the dated program, Calendar or review history. Review the saved records before comparing blocks. No workout or program changed.',[],[{kind:'calendar',label:'Review Calendar'}]);}
 }
 return {request,inspect,answer,recoveryRows};
});
