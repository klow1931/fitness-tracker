(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('../core/loadnote-core'),require('./programming-profile'),require('./decision-readiness'),require('./schedule'),require('./session-intent'),require('./goal-programming'),require('./block-objectives'),require('./starting-prescription'),require('./cycle-observability'),require('./accessory-programming'),require('./program-cancellation'),require('./data-integrity'));
  else root.LoadnotePhaseBuilder=factory(root.LoadnoteCore,root.LoadnoteProgrammingProfile,root.LoadnoteReadiness,root.LoadnoteSchedule,root.LoadnoteIntent,root.LoadnoteGoalProgramming,root.LoadnoteBlockObjectives,root.LoadnoteStartingPrescription,root.LoadnoteCycleObservability,root.LoadnoteAccessories,root.LoadnoteProgramCancellation,root.LoadnoteIntegrity);
})(typeof globalThis!=='undefined'?globalThis:this,function(Core,Profile,Readiness,Schedule,Intent,GoalProgramming,BlockObjectives,StartingPrescription,Observability,Accessories,Cancellation,Integrity){
  'use strict';
  const LIFTS=['squat','bench','deadlift'],TYPES=['accumulation','strength','deload'],POLICY='phase-builder-v1';
  const clone=x=>JSON.parse(JSON.stringify(x));
  const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
  const offset=(start,day)=>(day+8-new Date(start+'T12:00:00Z').getUTCDay())%7;
 const move=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
  // Establish athlete-confirmed identities without inventing workout evidence.
  function registerCompetitionLifts(input,names,{confirmed=false,now=new Date().toISOString()}={}){
    if(!confirmed)throw Error('Confirm your three competition lifts before continuing.');
    if(!iso(now))throw Error('Choose a valid mapping time.');
    const state=Integrity.normalizeState(input),selected={},ids=new Set();
    for(const lift of LIFTS){
      const name=String(names?.[lift]||'').trim().replace(/\s+/g,' ');
      if(!name||name.length>120)throw Error('Enter a competition '+lift+' exercise name (1–120 characters).');
      let entry=Integrity.resolveExercise(state.exerciseCatalog,name);
      if(!entry){let id=Integrity.stableExerciseId(name),n=1;while(state.exerciseCatalog.some(e=>e.id===id))id=Integrity.stableExerciseId(name)+'_'+n++;entry={id,name,aliases:[]};state.exerciseCatalog.push(entry);}
      if(ids.has(entry.id))throw Error('Choose a different exercise identity for each competition lift.');
      ids.add(entry.id);selected[lift]=entry;
    }
    for(const role of Readiness.list(state.exerciseRoles))if(role.role==='competition'&&selected[role.competitionLift]?.id!==role.exerciseId)state.exerciseRoles=Readiness.remove(state.exerciseRoles,role.exerciseId,{now});
    for(const lift of LIFTS){const existing=Readiness.list(state.exerciseRoles).find(r=>r.exerciseId===selected[lift].id);if(existing?.role==='competition'&&existing.competitionLift===lift)continue;state.exerciseRoles=Readiness.upsert(state.exerciseRoles,{exerciseId:selected[lift].id,role:'competition',competitionLift:lift,notes:'Athlete confirmed in program setup.'},{now});}
    return Integrity.normalizeState(state);
  }
  function exercise(raw){if(!raw||typeof raw.exerciseId!=='string'||!raw.exerciseId||raw.exerciseId.length>160||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>160||!Number.isFinite(raw.trainingMaxKg)||raw.trainingMaxKg<10||raw.trainingMaxKg>1000)throw Error('Every selected exercise needs an identity and explicit 10–1000 kg training max');return {exerciseId:raw.exerciseId,name:raw.name.trim(),trainingMaxKg:raw.trainingMaxKg};}
  function config(raw){
    if(!raw||raw.version!==1||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>100||!Schedule.date(raw.startDate))throw Error('Choose a name and valid start date');
    const days=raw.days;if(!Array.isArray(days)||days.length<2||days.length>5||days.some(d=>!Number.isInteger(d)||d<0||d>6)||new Set(days).size!==days.length)throw Error('Choose 2–5 distinct training days');
    if(!Number.isInteger(raw.sessionMinutes)||raw.sessionMinutes<30||raw.sessionMinutes>240||!Number.isFinite(raw.incrementKg)||raw.incrementKg<.1||raw.incrementKg>10)throw Error('Choose 30–240 minutes and a 0.1–10 kg load increment');
    if(!Array.isArray(raw.phases)||raw.phases.length!==3||raw.phases.some((p,i)=>p.type!==TYPES[i]||!Number.isInteger(p.weeks)||p.weeks<(i===2?1:2)||p.weeks>(i===2?1:6)))throw Error('Use accumulation (2–6 weeks), strength (2–6 weeks), then one deload week');
    if(raw.periodization!=null&&!['linear','wave','undulating','weekly-undulating'].includes(raw.periodization))throw Error('Choose linear, wave, daily-undulating or weekly-undulating loading');
    const lifts={},used=new Set(),exerciseIds=new Set();
    for(const lift of LIFTS){
      const v=raw.lifts?.[lift],main=exercise(v);if(exerciseIds.has(main.exerciseId))throw Error('Competition lifts need distinct identities');exerciseIds.add(main.exerciseId);
      if(!Number.isInteger(v.sets)||v.sets<2||v.sets>4||!Number.isFinite(v.stepPct)||v.stepPct<0||v.stepPct>2.5)throw Error('Choose 2–4 sets and 0–2.5 percentage-point steps per lift');
      if(!Array.isArray(v.exposures)||v.exposures.length<1||v.exposures.length>3||v.exposures.some(e=>!days.includes(e.day)||!['primary','light','variation'].includes(e.role)||!['straight','top-backoff'].includes(e.format))||new Set(v.exposures.map(e=>e.day)).size!==v.exposures.length||v.exposures.filter(e=>e.role==='primary').length!==1)throw Error('Each lift needs exactly one primary exposure and up to two light/variation exposures on distinct selected days');
      let variation=null;if(v.exposures.some(e=>e.role==='variation')){variation=exercise(v.variation);if(variation.exerciseId===main.exerciseId||v.variationEquipmentConfirmed!==true)throw Error('Select a distinct variation, its own training max, and confirm equipment access');}
      v.exposures.forEach(e=>used.add(e.day));lifts[lift]={...main,sets:v.sets,stepPct:v.stepPct,variation,variationEquipmentConfirmed:!!variation,exposures:v.exposures.map(e=>({day:e.day,role:e.role,format:e.format})).sort((a,b)=>a.day-b.day)};
    }
    const all=[...exerciseIds,...LIFTS.map(l=>lifts[l].variation?.exerciseId).filter(Boolean)];if(new Set(all).size!==all.length)throw Error('Do not reuse an exercise identity across lift roles');
    if(days.some(d=>!used.has(d)))throw Error('Each selected training day needs at least one lift exposure');
    if(raw.periodization==='undulating'&&!LIFTS.some(l=>lifts[l].exposures.some(e=>e.role==='light')))throw Error('Daily-undulating loading needs primary and light competition practice on two different days');
    const accessories=Accessories.normalize(raw.accessories,days,all);
    return {...(['wave','undulating','weekly-undulating'].includes(raw.periodization)?{periodization:raw.periodization}:{}),...(accessories.length?{accessories}:{}),version:1,name:raw.name.trim(),startDate:raw.startDate,days:[...days].sort((a,b)=>offset(raw.startDate,a)-offset(raw.startDate,b)),sessionMinutes:raw.sessionMinutes,incrementKg:raw.incrementKg,phases:raw.phases.map(p=>({type:p.type,weeks:p.weeks})),lifts};
  }
  function build(raw){
    const c=config(raw),sessions=[],weekly=[],warnings=['Rule-based phase proposal, not an individually validated coaching prescription.','Percentages refer to separately chosen training maxes, not measured 1RMs or estimated capacity.','RPE values are caps, not predictions. Review actual effort before progressing; no increase is automatically earned.','No meet taper, max test or attempt selection is included. Accessories require athlete selection and review.','Existing four-week review/adjustment rules do not apply to phase programs. Review these manually in Calendar and training history.'];let week=0;
    if(c.periodization==='wave')warnings.push('Wave loading uses three-week loading waves: 5/4/3 accumulation reps or 4/3/2 strength reps, at base + 0/2.5/5 percentage points. The next wave resets reps and increases its base by your chosen step. A partial wave stops at the phase boundary; deload stays fixed. Straight/top sets use the wave reps; strength back-off sets retain five reps at the lower-load target. Waves are a programming option, not evidence that this athlete should progress.');
    if(c.periodization==='undulating')warnings.push('Daily-undulating loading varies competition practice within each week: primary exposures use 5 accumulation reps or 3 strength reps; light exposures use 8 or 6 reps at 7.5 percentage points less. Weekly base steps remain athlete-reviewed; variations keep the phase reps. Deload, peak and taper stay fixed.');
    if(c.periodization==='weekly-undulating')warnings.push('Weekly-undulating loading alternates volume and intensity weeks within each base phase: accumulation uses 6/4 reps at base + 0/5 percentage points; strength uses 4/2 at base + 0/5. The base increases by the chosen step per two-week pair, not each week. Strength back-off sets use 6/4 reps at the existing lower load. Light exposures retain the 7.5-point reduction. Partial pairs stop at phase boundaries; deload, peak and taper remain unchanged. This is an athlete-reviewed option, not evidence of earned progression.');
    const rounded=(tm,pct)=>{const weight=Math.round(Math.floor((tm*pct/100+1e-9)/c.incrementKg)*c.incrementKg*100)/100;if(!(weight>0))throw Error('Load increment is too large for a selected training max');return weight;};
    for(const phase of c.phases)for(let pw=0;pw<phase.weeks;pw++){
      week++;const metrics=Object.fromEntries(LIFTS.map(l=>[l,{sets:0,volumeKg:0}]));
      for(const day of c.days){
        const exercises=[];
        for(const lift of LIFTS){const l=c.lifts[lift],exposure=l.exposures.find(e=>e.day===day);if(!exposure)continue;
          const selected=exposure.role==='variation'?l.variation:l,deload=phase.type==='deload';
          const weeklyUndulating=c.periodization==='weekly-undulating'&&!deload;
          const step=c.periodization==='wave'?Math.floor(pw/3)*l.stepPct+(pw%3)*2.5:weeklyUndulating?Math.floor(pw/2)*l.stepPct+(pw%2)*5:pw*l.stepPct;
          const pct=(deload?60:phase.type==='accumulation'?65+step:75+step)-(exposure.role==='light'?7.5:0);
          if(pct>85)throw Error('Progression exceeds the supported 85% training-max ceiling. Reduce the step or phase duration.');
          const count=deload?Math.max(1,Math.ceil(l.sets/2)):l.sets,reps=weeklyUndulating?(phase.type==='accumulation'?6:4)-(pw%2)*2:c.periodization==='wave'&&!deload?(phase.type==='accumulation'?5:4)-pw%3:c.periodization==='undulating'&&!deload&&exposure.role==='light'?(phase.type==='accumulation'?8:6):phase.type==='accumulation'?5:3,cap=(deload?6:phase.type==='accumulation'?7:8)-(exposure.role==='light'&&!deload?1:0);
          const sets=Array.from({length:count},(_,i)=>{const backoff=!deload&&exposure.format==='top-backoff'&&i>0;return {weight:rounded(selected.trainingMaxKg,pct-(backoff?7.5:0)),reps:backoff&&phase.type==='strength'?(weeklyUndulating?reps+2:5):reps,targetRpe:cap-(backoff?1:0)};});
          exercises.push({lift,exerciseId:selected.exerciseId,name:selected.name,type:'strength',trackBy:'reps',role:exposure.role,format:deload?'straight':exposure.format,trainingMaxKg:selected.trainingMaxKg,percentOfTrainingMax:pct,purpose:exposure.role==='primary'?'Competition-lift practice':exposure.role==='light'?'Lower-load competition practice':'Athlete-selected variation; no weakness diagnosis',sets});
          metrics[lift].sets+=sets.length;metrics[lift].volumeKg+=sets.reduce((n,s)=>n+s.weight*s.reps,0);
        }
        const extra=Accessories.exercises(c.accessories||[],day,phase.type);
        const estimatedMinutes=15+exercises.reduce((n,e)=>n+6*e.sets.length,0)+Math.max(0,exercises.length-1)*5+Accessories.minutes(extra);
        exercises.push(...extra);
        if(estimatedMinutes>c.sessionMinutes)throw Error(`Week ${week}, day ${offset(c.startDate,day)+1} needs about ${estimatedMinutes} minutes. Reduce sets, redistribute exposures or review your time budget.`);
        sessions.push({...((c.accessories||[]).length?{accessoryWorkload:Accessories.workload(extra)}:{}),...(c.periodization==='wave'&&phase.type!=='deload'?{wave:Math.floor(pw/3)+1,waveWeek:pw%3+1}:{}),key:`w${week}d${day}`,date:move(c.startDate,(week-1)*7+offset(c.startDate,day)),week,phase:phase.type,phaseWeek:pw+1,name:`Week ${week} · ${phase.type} · Day ${offset(c.startDate,day)+1}`,estimatedMinutes,exercises});
      }
      for(const lift of LIFTS){metrics[lift].volumeKg=Math.round(metrics[lift].volumeKg*100)/100;const previous=weekly.at(-1)?.lifts[lift];if(previous&&metrics[lift].volumeKg>previous.volumeKg*1.2)warnings.push(`Week ${week} ${lift}: prescribed tonnage rises more than 20% from the prior week. Review the transition; tonnage is not capacity or recovery.`);}
      weekly.push({...((c.accessories||[]).length?{accessoryWorkload:Accessories.workload(sessions.filter(s=>s.week===week).flatMap(s=>s.exercises))}:{}),week,phase:phase.type,lifts:metrics});
    }
    for(const lift of LIFTS){const d=c.lifts[lift].exposures.map(e=>e.day);if(d.some((day,i)=>i&&day-d[i-1]===1)||d.length>1&&d[0]+7-d.at(-1)===1)warnings.push(`${lift}: adjacent-day exposures need manual recovery review.`);}
    warnings.push('Time estimates use 15 minutes preparation, 6 minutes per working set and 5 minutes per exercise transition; actual needs vary.');
    warnings.push(...Accessories.warnings(c.accessories||[]));
    return {config:c,sessions,weekly,warnings};
  }
  function constraints(profile,c){
    if(!profile?.context)throw Error('Create a programming profile before using the phase builder');const p=profile.context;Profile.assessIntake(p,[...Object.values(c.lifts).flatMap(e=>[e.exerciseId,e.variation?.exerciseId].filter(Boolean)),...(c.accessories||[]).map(e=>e.exerciseId)],true);
    if((c.accessories||[]).some(a=>p.avoidedExerciseIds.includes(a.exerciseId)))throw Error('A selected accessory is marked avoided in your profile');
    if(p.goal==='meet'){
      if(c.days.some(day=>!p.availableDays.includes(day))||c.sessionMinutes>p.sessionMinutes||!['barbell','plates','rack','bench'].every(e=>p.equipment.includes(e)))throw Error('Lift setup exceeds meet-profile availability, equipment or time budget');
      if(p.consistency==='returning')throw Error('Returning athletes should use the return/base program');
      if(LIFTS.some(l=>p.avoidedExerciseIds.includes(c.lifts[l].exerciseId)))throw Error('A competition lift is marked avoided in the meet profile');
    }else Profile.assess(profile,{...c,structure:'strength'});
    if(LIFTS.some(l=>c.lifts[l].variation&&p.avoidedExerciseIds.includes(c.lifts[l].variation.exerciseId)))throw Error('A selected variation is marked avoided in your profile');
  }
  function prepare(state,raw,{asOf,now=new Date().toISOString()}={}){
    if(!Schedule.date(asOf)||!iso(now))throw Error('A valid current date is required');const result=build(raw),c=result.config;if(c.startDate<asOf)throw Error('Choose a start date today or later');const cutoff=now<asOf+'T23:59:59.999Z'?now:asOf+'T23:59:59.999Z';
    const profileSnapshot=Profile.current(state.programmingProfiles||[],cutoff);constraints(profileSnapshot,c);Accessories.context(state,c.accessories||[],profileSnapshot);const profileContext=profileSnapshot.context,weeks=c.phases.reduce((n,p)=>n+p.weeks,0),sequenceEnd=move(c.startDate,weeks*7-1);
    if(profileContext.eventDate&&profileContext.eventDate<=sequenceEnd)result.warnings.push(profileContext.goal==='meet'?`Profile event date ${profileContext.eventDate} falls inside this standalone lift-setup sequence. That no longer blocks setup; use the meet-prep cycle step to fit the full program to the event before scheduling.`:`Profile event date ${profileContext.eventDate} overlaps this phase sequence. Review whether you intend a meet-prep cycle before scheduling.`);
    const roles=Readiness.list(state.exerciseRoles||[],cutoff),roleSnapshot=[];
    for(const lift of LIFTS){const l=c.lifts[lift],primary=roles.filter(r=>r.role==='competition'&&r.competitionLift===lift);if(primary.length!==1||primary[0].exerciseId!==l.exerciseId)throw Error('Confirm exactly one competition exercise per lift in Decisions');
      for(const [e,role]of [[l,'competition'],...(l.variation?[[l.variation,'close-variation']]:[])]){const mapping=roles.find(r=>r.exerciseId===e.exerciseId&&r.role===role&&r.competitionLift===lift),entry=(state.exerciseCatalog||[]).find(x=>x.id===e.exerciseId);if(!mapping||entry?.name!==e.name)throw Error('Exercise identity or role changed. Review the mapping and rebuild.');roleSnapshot.push(clone(mapping));}
    }
    const used=new Set(result.sessions.flatMap(s=>s.exercises.map(e=>e.exerciseId)));if(profileSnapshot.context.preferredExerciseIds.some(id=>!used.has(id)))result.warnings.push('Some preferred exercises are not selected; no accessories or substitutions are added automatically.');
    const recent=Readiness.workoutsAt(state,asOf,cutoff,false).workouts.filter(w=>iso(w.createdAt)&&w.createdAt<=cutoff&&w.date>=move(asOf,-27));
    for(const lift of LIFTS){const ids=new Set([c.lifts[lift].exerciseId,c.lifts[lift].variation?.exerciseId].filter(Boolean));const observations=recent.filter(w=>(w.exercises||[]).some(e=>ids.has(e.exerciseId)));const dates=[...new Set(observations.map(w=>w.date))].sort();if(dates.length<3||dates.at(-1)<move(dates[0],14)){result.warnings.push(`${lift}: not enough dated recent history to compare starting workload.`);continue;}
      const count=observations.reduce((n,w)=>n+(w.exercises||[]).filter(e=>ids.has(e.exerciseId)&&e.type!=='cardio'&&e.trackBy!=='duration').reduce((m,e)=>m+(e.sets||[]).filter(s=>Number.isFinite(s.weight)&&s.weight>0&&Number.isInteger(s.reps)&&s.reps>0).length,0),0),average=count/4;
      if(average>0&&result.weekly[0].lifts[lift].sets>average*1.25)result.warnings.push(`${lift}: first-week sets exceed the recorded 28-day weekly average by over 25%. History may be incomplete; review this workload, not a presumed capacity limit.`);
    }
    const goalSnapshot=GoalProgramming?.inspect?GoalProgramming.inspect(state,{asOf,knownAt:cutoff,config:c}):null;
    const objectiveSnapshot=BlockObjectives?.inspect?BlockObjectives.inspect(state,{asOf,knownAt:cutoff,config:c}):null;
    if(goalSnapshot?.status==='ambiguous')result.warnings.push('Multiple active powerlifting goals contain lift targets; select/archive goals before relying on goal-specific program context.');
    if(goalSnapshot?.status==='ready')for(const lift of LIFTS){const g=goalSnapshot.lifts[lift];if(g?.targetKg)result.warnings.push(`${lift} goal context: ${g.objective.label}. Target distance changes programming context, not the selected training max or weekly loading rules.`);}
    if(objectiveSnapshot?.status==='ready'&&objectiveSnapshot.transition)for(const lift of LIFTS){const o=objectiveSnapshot.lifts[lift]?.nextObjective;if(o&&objectiveSnapshot.lifts[lift]?.targetKg)result.warnings.push(`${lift} transition objective: ${o.label}. This records why the next block emphasis was chosen; it does not auto-change lift prescriptions.`);}
    const startingPrescriptionSnapshot=StartingPrescription?.inspect?StartingPrescription.audit(StartingPrescription.inspect(state,{asOf,knownAt:cutoff}),c):null;
    if(startingPrescriptionSnapshot?.warnings?.length)result.warnings.push(...startingPrescriptionSnapshot.warnings.map(w=>'Starting prescription review: '+w));
    const library=typeof module==='object'&&module.exports?require('./coaching-library'):globalThis.LoadnoteCoachingLibrary;const knowledgeReview=library?.review(state,result,{asOf,knownAt:cutoff});if(knowledgeReview)result.warnings.push(...knowledgeReview.findings.map(f=>'Referenced review: '+f.message));
    return {...result,profileSnapshot,roleSnapshot,goalSnapshot,objectiveSnapshot,startingPrescriptionSnapshot,...(knowledgeReview?{knowledgeReview}:{})};
  }
  function validate(records){
    if(!Array.isArray(records)||records.length>100)throw Error('Invalid phase programs');const ids=new Set();return records.map(r=>{
      if(!r||r.version!==1||typeof r.id!=='string'||!r.id||ids.has(r.id)||!iso(r.createdAt)||!r.review||r.review.confirmed!==true||r.review.recordedAt!==r.createdAt||typeof r.review.notes!=='string'||r.review.notes.length>1000||!Array.isArray(r.roleSnapshot))throw Error('Invalid phase-program review');ids.add(r.id);
      const built=build(r.config);if(JSON.stringify(r.sessions)!==JSON.stringify(built.sessions))throw Error('Phase sessions differ from the reviewed configuration');const profile=Profile.validate([r.profileSnapshot])[0];if(profile.recordedAt>r.createdAt)throw Error('Profile was not known at review');constraints(profile,built.config);
      if(r.scheduledAt!=null&&(!iso(r.scheduledAt)||r.scheduledAt<r.createdAt))throw Error('Invalid phase scheduling time');
      if(!Array.isArray(r.warnings)||r.warnings.some(w=>typeof w!=='string'||w.length>1000)||r.warnings.length>100)throw Error('Invalid phase quality report');
      for(const role of r.roleSnapshot){Readiness.context(role);if(!iso(role.updatedAt)||role.updatedAt>r.createdAt)throw Error('Invalid role snapshot');}
      const expected=LIFTS.flatMap(l=>[{exerciseId:built.config.lifts[l].exerciseId,role:'competition',competitionLift:l},...(built.config.lifts[l].variation?[{exerciseId:built.config.lifts[l].variation.exerciseId,role:'close-variation',competitionLift:l}]:[])]);
      if(r.roleSnapshot.length!==expected.length||expected.some(e=>r.roleSnapshot.filter(role=>role.exerciseId===e.exerciseId&&role.role===e.role&&role.competitionLift===e.competitionLift).length!==1))throw Error('Incomplete or conflicting phase exercise-role snapshot');
      const normalized={version:1,id:r.id,createdAt:r.createdAt,config:built.config,sessions:built.sessions,profileSnapshot:profile,roleSnapshot:clone(r.roleSnapshot),goalSnapshot:r.goalSnapshot===undefined?null:clone(r.goalSnapshot),objectiveSnapshot:r.objectiveSnapshot===undefined?null:clone(r.objectiveSnapshot),warnings:[...r.warnings],review:clone(r.review),scheduledAt:r.scheduledAt||null};
      if(r.startingPrescriptionSnapshot!==undefined)normalized.startingPrescriptionSnapshot=StartingPrescription.validateAudit(r.startingPrescriptionSnapshot,built.config);
      if(r.decisionEnvironment!==undefined){const env=Observability.validateEnvironment(r.decisionEnvironment,{capturedAt:r.createdAt,purpose:'phase-program-review'});if(built.config.periodization==='wave'&&env.policies.waveLoading!=='phase-wave-v1')throw Error('Invalid wave-loading policy identity');if(built.config.periodization==='weekly-undulating'&&env.policies.weeklyUndulatingLoading!=='phase-weekly-undulating-v1')throw Error('Invalid weekly-undulating policy identity');if(built.config.periodization==='undulating'&&env.policies.undulatingLoading!=='phase-undulating-v1')throw Error('Invalid daily-undulating policy identity');if(env.policies.phaseBuilder!==POLICY||env.policies.startingPrescription!==StartingPrescription.POLICY)throw Error('Invalid phase-program decision policy identity');normalized.decisionEnvironment=env;}
      return normalized;
    });
  }
  function comparableProposal(value){const x=clone(value);if(x?.startingPrescriptionSnapshot)delete x.startingPrescriptionSnapshot.cutoff;return x;}
  function save(state,proposal,{confirmed=false,notes=''}={}, {asOf,now=new Date().toISOString(),id=Core.createId()}={}){
    if(!confirmed||typeof notes!=='string'||notes.length>1000)throw Error('Review every phase and quality warning before saving');const fresh=prepare(state,proposal.config,{asOf,now});if(JSON.stringify(comparableProposal(fresh))!==JSON.stringify(comparableProposal(proposal)))throw Error('Profile, exercise context or recent evidence changed; generate a fresh preview');
    const record={version:1,id,createdAt:now,config:fresh.config,sessions:fresh.sessions,profileSnapshot:fresh.profileSnapshot,roleSnapshot:fresh.roleSnapshot,goalSnapshot:fresh.goalSnapshot||null,objectiveSnapshot:fresh.objectiveSnapshot||null,startingPrescriptionSnapshot:fresh.startingPrescriptionSnapshot,decisionEnvironment:Observability.programEnvironment({capturedAt:now,purpose:'phase-program-review',policies:{startingPrescription:StartingPrescription.POLICY,phaseBuilder:POLICY,...(fresh.config.periodization==='wave'?{waveLoading:'phase-wave-v1'}:{}),...(fresh.config.periodization==='weekly-undulating'?{weeklyUndulatingLoading:'phase-weekly-undulating-v1'}:{}),...(fresh.config.periodization==='undulating'?{undulatingLoading:'phase-undulating-v1'}:{})}}),warnings:fresh.warnings,review:{confirmed:true,recordedAt:now,notes:notes.trim()},scheduledAt:null};
    return {...Accessories.attach(state,fresh.config.accessories||[]),phasePrograms:validate([...(state.phasePrograms||[]),record])};
  }
  function comparableStartingSnapshot(value){const x=clone(value);if(x){delete x.cutoff;delete x.profileId;}return x;}
  function schedule(state,id,{asOf,now=new Date().toISOString()}={}){
    const records=validate(state.phasePrograms||[]),record=records.find(r=>r.id===id);if(!record||record.scheduledAt)throw Error('Phase program unavailable or already scheduled');const fresh=prepare(state,record.config,{asOf,now});
    const contextChanged=JSON.stringify(fresh.roleSnapshot)!==JSON.stringify(record.roleSnapshot)||(record.goalSnapshot!==null&&JSON.stringify(fresh.goalSnapshot)!==JSON.stringify(record.goalSnapshot))||(record.objectiveSnapshot!==null&&JSON.stringify(fresh.objectiveSnapshot)!==JSON.stringify(record.objectiveSnapshot))||(record.startingPrescriptionSnapshot!==undefined&&JSON.stringify(comparableStartingSnapshot(fresh.startingPrescriptionSnapshot))!==JSON.stringify(comparableStartingSnapshot(record.startingPrescriptionSnapshot)));if(contextChanged)throw Error('Exercise roles, goal context, transition objective or starting evidence changed since review; build and review a fresh proposal');
    if((state.sportPrograms||[]).some(p=>!Cancellation.isCancelled(state,p.id,'sport-program')&&p.scheduledAt&&p.config.startDate<=record.sessions.at(-1).date&&p.weekly.at(-1).through>=record.config.startDate))throw Error('A sport cycle overlaps this program');
    const existing=Schedule.list(state.scheduledSessions||[]);if(existing.some(s=>s.status==='scheduled'&&record.sessions.some(p=>p.date===s.date)))throw Error('Calendar conflict: resolve existing scheduled dates first');
    let sessions=state.scheduledSessions||[];for(const s of record.sessions)sessions=Schedule.create(sessions,{name:record.config.name+' · '+s.name,date:s.date,role:s.phase==='deload'?'deload':'mixed',goal:record.config.name,prescription:Intent.createPrescription(s.exercises,{type:'program',referenceId:record.id,label:record.config.name+' · '+s.name},now)},{id:`phase:${record.id}:${s.key}`,now});
    record.scheduledAt=now;return {...state,phasePrograms:validate(records),scheduledSessions:sessions};
  }
  return {POLICY,LIFTS,TYPES,registerCompetitionLifts,config,build,prepare,validate,save,schedule};
});
