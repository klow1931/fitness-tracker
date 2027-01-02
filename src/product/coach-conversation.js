/* Read-only local conversation: fresh evidence on every turn, session-only topic memory. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./decision-readiness'),require('./companion-intelligence'),require('./training-knowledge'),require('./muscle-workload-review'),require('./sport-training'),require('./hypertrophy-builder'),require('./sport-planner'),require('./coaching-context'),require('./smart-coach'),require('./program-cancellation'));
 else root.LoadnoteCoachConversation=factory(root.LoadnoteReadiness,root.LoadnoteCompanionIntelligence,root.LoadnoteTrainingKnowledge,root.LoadnoteMuscleReview,root.LoadnoteSportTraining,root.LoadnoteHypertrophyBuilder,root.LoadnoteSportPlanner,root.LoadnoteCoachingContext,root.LoadnoteSmartCoach,root.LoadnoteProgramCancellation);
})(typeof globalThis!=='undefined'?globalThis:this,function(Readiness,Intelligence,Knowledge,Workload,Sport,Hyp,Planner,Unified,Smart,Cancellation){
 'use strict';
 const Support=typeof module==='object'&&module.exports?require('./coach-support'):globalThis.LoadnoteCoachSupport;
 const Language=typeof module==='object'&&module.exports?require('./coach-language'):globalThis.LoadnoteCoachLanguage;
 const Dialogue=typeof module==='object'&&module.exports?require('./coach-dialogue'):globalThis.LoadnoteCoachDialogue;
 const SupportDialogue=typeof module==='object'&&module.exports?require('./coach-support-dialogue'):globalThis.LoadnoteCoachSupportDialogue;
 const Communication=typeof module==='object'&&module.exports?require('./coach-conversation-preferences'):globalThis.LoadnoteCoachConversationPreferences;
 const Memory=typeof module==='object'&&module.exports?require('./coach-memory'):globalThis.LoadnoteCoachMemory;
 const LiveConversation=typeof module==='object'&&module.exports?require('./coach-live-conversation'):globalThis.LoadnoteCoachLiveConversation;
 const Understanding=typeof module==='object'&&module.exports?require('./coach-understanding'):globalThis.LoadnoteCoachUnderstanding;
 const OpenDialogue=typeof module==='object'&&module.exports?require('./coach-open-dialogue'):globalThis.LoadnoteCoachOpenDialogue;
 const Flow=typeof module==='object'&&module.exports?require('./coach-conversation-flow'):globalThis.LoadnoteCoachFlow;
 const BlockReview=typeof module==='object'&&module.exports?require('./coach-block-review'):globalThis.LoadnoteCoachBlockReview;
 const PersonalNext=typeof module==='object'&&module.exports?require('./coach-personal-next'):globalThis.LoadnoteCoachPersonalNext;
 const Nutrition=typeof module==='object'&&module.exports?require('./coach-nutrition'):globalThis.LoadnoteCoachNutrition;
 const TrainingConversation=typeof module==='object'&&module.exports?require('./coach-training-conversation'):globalThis.LoadnoteCoachTrainingConversation;
 const KnowledgeLinks=typeof module==='object'&&module.exports?require('./coach-knowledge-links'):globalThis.LoadnoteCoachKnowledgeLinks;
 const clean=x=>String(x??'').replace(/\s+/g,' ').trim().slice(0,500);
 const liftOf=q=>/\b(bench|press)\b/i.test(q)?'bench':/\b(deadlift|sumo)\b/i.test(q)?'deadlift':/\b(squat)\b/i.test(q)?'squat':null;
 function topic(q){
  if(Support?.health(q))return 'health';
  if(liftOf(q)&&!/\bapproved\b/i.test(q)&&/\b(last|recent|previous|history)\b/i.test(q)&&/\b(workouts?|sessions?|training)\b/i.test(q)&&/\b(compare|change\w*|how|history)\b/i.test(q))return 'history';
  if(/\b(training goal|training priorit|primary goal|secondary goal|practice schedule|sport schedule|conditioning|game days)\w*\b/i.test(q))return 'training-context';
  const domain=Knowledge?.classify(q);if(domain)return domain;
  if(/\b(accessor|biceps|triceps|upper back|quad|core)\w*\b/i.test(q))return 'accessories';
  if(/\b(training max|1rm|one.rep max|estimated capacity|benchmark)\b/i.test(q))return 'benchmarks';
  if(/\b(progress|increase|add weight|plateau|stronger|trend|ready|readiness|evidence)\w*\b/i.test(q))return 'evidence';
  if(/\b(rpe|effort|failure)\b/i.test(q))return 'effort';
  if(/\b(program|phase|week|deload|taper|peak|meet)\w*\b/i.test(q))return 'program';
  if(/\b(why.*set|why.*load|why.*weight|last time|previous)\b/i.test(q))return 'session';
  return null;
 }
 function resolve(question,history=[]){
  const q=clean(question),explicitLift=liftOf(q),explicitTopic=topic(q);
  const follow=/^(why\??|how so\??|tell me more\.?|explain (that|more)\.?|what about (it|that|(my )?(bench|squat|deadlift))\??|and (my )?(bench|squat|deadlift)\??)$/i.test(q);
  let prior=null;
  // Never search across a clear topic change or reuse assistant assertions as evidence.
  const bounded=history.slice(-8);for(let i=bounded.length-1;i>=0;i--){const row=bounded[i];if(row.role!=='user')continue;prior=resolve(row.content,bounded.slice(0,i));break;}
  const muscles=Object.entries(Knowledge?.MUSCLES||{}).filter(([k,v])=>new RegExp('\\b'+(k==='quadriceps'?'quad\\w*':v.toLowerCase())+'\\b','i').test(q)).map(([k])=>k);
  const muscleProgression=!explicitLift&&prior?.topic==='hypertrophy'&&/^(should i |do i |can i )?(add|increase) (sets|weight|load)\??$/i.test(q);
  const sportProgression=!explicitLift&&['athlete','weightlifting','training-context'].includes(prior?.topic)&&/^(should i |do i |can i )?(add|increase) (sets|weight|load)\??$/i.test(q);
  const evidenceFollow=explicitTopic==='evidence'&&/\brecent (lift )?evidence\b/i.test(q)&&!explicitLift;
  return {question:q,lift:explicitLift||(follow||evidenceFollow?prior?.lift:null)||null,topic:muscleProgression?'hypertrophy':sportProgression?prior.topic:explicitTopic||(follow?prior?.topic:null)||null,muscles:muscles.length?muscles:(follow||muscleProgression?prior?.muscles||[]:[]),referenceQuestion:follow||sportProgression||muscleProgression?prior?.referenceQuestion||prior?.question||q:q,follow};
 }
 function answerCanonical(state,question,{asOf,unit='kg',weekStart=globalThis.LoadnoteWeekStart?.get?.()??0,history=[],live=null,intelligence=null,now,preferences=null,memory=null}={}){
  // Safety boundaries precede movement clarification, educational routing and AI.
  // Inspect the original question: truncation must not drop a reported symptom.
  const safetyKind=Support?.kind(String(question||''));
  if(safetyKind==='urgent-support')return Support.answer(question,{history,live});
  if(Support?.health(String(question||'')))return {text:'I cannot diagnose pain or decide that an injured area is safe to load from your log. Do not use this chat as clearance to continue training through symptoms. Describe the location, onset and what aggravates it to a qualified clinician. If symptoms are severe or you may be in immediate danger, contact local emergency services now. I will not prescribe injury rehabilitation or a substitute training dose.',source:'Shared coaching · capability limit',readOnly:true,evidence:[],intent:{topic:'health'},actions:[{kind:'intake',label:'Review athlete intake'}]};
  // Original text was screened for safety above, before any interpretation.
  const understood=Language?.interpret(question,history).question||question;
  const route=(typeof module==='object'&&module.exports?require('./coach-intent-router'):globalThis.LoadnoteCoachIntentRouter)?.classify(understood,history);
  if(route?.kind==='capabilities')return (typeof module==='object'&&module.exports?require('./coach-intent-router'):globalThis.LoadnoteCoachIntentRouter).capabilities();
  const beginner=(typeof module==='object'&&module.exports?require('./beginner-program'):globalThis.LoadnoteBeginnerProgram)?.coach(state,understood,{asOf,unit,history,selectedPlanId:live?.starterPlanId,live,timezoneOffsetMinutes:live?.starterDateOffsetMinutes||0});if(beginner)return beginner;
  // Memory never saves through chat: these are review/inspect actions only.
  // Existing explicit reply-length/encouragement settings remain canonical.
  const preferenceRequest=/\b(?:repl(?:y|ies)|responses?|tone|encouragement|brief|detailed|shorter)\b/i.test(String(question||''));
  const memoryReply=Memory?.response(question,memory);
  if(memoryReply&&!preferenceRequest)return memoryReply;
  const communication=Communication?.answer(question,{preferences});if(communication)return communication;
  if(memoryReply)return memoryReply;
  const programmingLanguage=KnowledgeLinks?.programmingLanguage(question);if(programmingLanguage)return programmingLanguage;
  const insight=(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answerInsight(state,question,{asOf,unit});if(insight)return insight;
  const volume=(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answerVolume(state,question,{asOf,unit,history,weekStart});if(volume)return volume;
  const dateRange=(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answerPeriod(state,question,{asOf,unit});if(dateRange)return dateRange;
  // Exact saved exercise history takes priority over a generic competition
  // word or a logger follow-up. This is observational, not a role assignment.
  const exactHistory=(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answer(state,question,{asOf,unit,history,exact:true});if(exactHistory)return exactHistory;
  // An explicitly opened reflection workspace can discuss everyday topics.
  // Direct factual/training requests exit it inside the dialogue module.
  const reflection=OpenDialogue?.answer(question,{history});if(reflection)return reflection;
  const supportive=SupportDialogue?.answer(question,{history,live});if(supportive)return supportive;
  const liveReply=LiveConversation?.answer(question,{live,asOf});if(liveReply)return liveReply;
  // User-requested readout of *checked draft* entries; no inferred saved training.
  const setReview=(typeof module==='object'&&module.exports?require('./coach-set-review'):globalThis.LoadnoteCoachSetReview)?.answer(question,{live,asOf});if(setReview)return setReview;
  // Tie an unnamed 'last time' question to one exact current logger exercise.
  // Existing saved-history identity and correction rules remain authoritative.
  const liveHistory=(typeof module==='object'&&module.exports?require('./coach-live-history'):globalThis.LoadnoteCoachLiveHistory)?.answer(state,question,{live,asOf,unit});if(liveHistory)return liveHistory;
  const followthrough=(typeof module==='object'&&module.exports?require('./coach-followthrough'):globalThis.LoadnoteCoachFollowthrough)?.answer(state,understood,{asOf,now,unit});if(followthrough)return followthrough;
  const planning=(typeof module==='object'&&module.exports?require('./offline-planner'):globalThis.LoadnoteOfflinePlanner)?.answer(state,understood,{history});if(planning)return planning;
  // Two named competition lifts can be reviewed independently; never compare
  // absolute loads, infer a causal reason, or authorize a programming change.
  const liftComparison=(typeof module==='object'&&module.exports?require('./coach-lift-comparison'):globalThis.LoadnoteCoachLiftComparison)?.answer(state,understood,{asOf,unit,history});
  if(liftComparison)return liftComparison;
  const turn=(typeof module==='object'&&module.exports?require('./coach-turn-context'):globalThis.LoadnoteCoachTurnContext).resolve(state,understood,history),intent={...resolve(turn.question,history),question:clean(question),resolvedQuestion:turn.question,movement:turn.movement||null},q=turn.question;
  if(turn.clarification)return {text:turn.clarification,source:'Shared coaching · clarification',readOnly:true,evidence:[],intent};
  // Exact supported options come from the already reviewed weekly engine.
  // Never create or apply a prescription in conversational comparison.
  const options=(typeof module==='object'&&module.exports?require('./coach-evidence-options'):globalThis.LoadnoteCoachEvidenceOptions)?.answer(state,understood,{asOf,now});
  if(options)return options;
  // Only compound informational questions go through the new coordinator.
  // Existing single-topic rules, planner drafts, medical and crisis safeguards stay first.
  const combined=(typeof module==='object'&&module.exports?require('./coach-reasoning'):globalThis.LoadnoteCoachReasoning)?.answer(state,understood,{asOf,unit,now,history});
  if(combined)return combined;
  // Athlete-specific retrospective outcomes of exact approved Decisions changes.
  // Excludes custom-program editing, new prescriptions, and current dose advice.
  const outcomeReview=(typeof module==='object'&&module.exports?require('./coach-outcome-review'):globalThis.LoadnoteCoachOutcomeReview)?.answer(state,understood,{asOf,now});
  if(outcomeReview)return outcomeReview;
  // Phase 3: explain apparent plateaus from the same read-only Progress trends.
  // Safety and confirmed movement references have already been checked.
  const trendReply=(typeof module==='object'&&module.exports?require('./coach-performance-insights'):globalThis.LoadnoteCoachPerformanceInsights)?.answer(state,q,{asOf,unit,history});
  if(trendReply)return {...trendReply,intent:{...intent,...(trendReply.intent||{})}};
  // Explicit 'why this lift direction?' questions get fresh deterministic evidence,
  // not a new recommendation or an LLM-generated explanation.
  const explainedDecision=(typeof module==='object'&&module.exports?require('./decision-explanation'):globalThis.LoadnoteDecisionExplanation)?.answer(state,understood,{asOf,unit});
  if(explainedDecision)return explainedDecision;
  // Athlete-authored program questions use their exact reviewed rows, not a
  // general training answer or a guessed prescription. Private edit reasons
  // stay private, including when a device model is installed.
  const customProgram=(typeof module==='object'&&module.exports?require('./custom-program-coach'):globalThis.LoadnoteCustomProgramCoach)?.answer(state,q,{asOf,unit});
  if(customProgram)return customProgram;
  // Saved athlete preferences can be recalled without inventing cross-session memories.
  const trainingProfile=(typeof module==='object'&&module.exports?require('./coach-training-profile'):globalThis.LoadnoteCoachTrainingProfile)?.answer(state,understood,{asOf,history});
  if(trainingProfile)return trainingProfile;
  // Recorded performance comparison is not an approved-program-change review.
  if(intent.topic==='history'){
   try{
    const snapshot=Readiness.snapshot(state,{asOf,retrospective:true}),row=snapshot.lifts[intent.lift],mapped=row.relatedExercises.filter(e=>e.role==='competition');
    if(mapped.length!==1)return {text:'Confirm one competition '+intent.lift+' mapping before comparing its recorded workouts.',source:'Recorded workout history',readOnly:true,evidence:[],intent};
    const workouts=Readiness.workoutsAt(state,asOf,null,true).workouts.filter(w=>(w.exercises||[]).some(e=>e.exerciseId===mapped[0].exerciseId&&e.type!=='cardio'&&e.type!=='practice'&&e.trackBy!=='duration')).slice(-3);
    const weight=kg=>Number.isFinite(kg)?Math.round(kg*(unit==='lb'?2.2046226218:1)*100)/100+' '+(unit==='lb'?'lb':'kg'):'unknown load';
    const lines=workouts.map(w=>w.date+': '+w.exercises.filter(e=>e.exerciseId===mapped[0].exerciseId&&e.type!=='cardio'&&e.type!=='practice'&&e.trackBy!=='duration').flatMap(e=>(e.sets||[]).map(s=>(Number.isInteger(s.reps)&&s.reps>0?s.reps+' reps':'unknown reps')+' × '+weight(s.weight)+' · '+(Number.isFinite(s.rpe)&&s.rpe>=1&&s.rpe<=10?'RPE '+s.rpe:'RPE unknown'))).join(' / '));
    return {text:row.competitionExercise+' — '+(lines.length?'Last '+lines.length+' recorded workouts as of '+asOf+'. '+lines.join('; ')+'. ':'No matching recorded workouts through '+asOf+'. ')+'This compares logged work, not a tested max or proof of strength change. Different reps or effort are not equivalent performance; no next-session load change is prescribed.',source:'Recorded workout history',readOnly:true,evidence:workouts,intent};
   }catch{return {text:'I could not validate the recorded lift history. Review exercise mappings and data health before interpreting it; no change is proposed.',source:'Recorded workout history unavailable',readOnly:true,evidence:[],intent};}
  }
  if(intent.topic!=='health'){
   // An explicit prescribed-vs-actual question gets an observational view
   // across logged programs without implying an automatic target change.
   const execution=(typeof module==='object'&&module.exports?require('./workout-feedback'):globalThis.LoadnoteWorkoutFeedback)?.answer(state,q,{asOf,unit,now});
   if(execution)return {...execution,intent};
   const weekly=(typeof module==='object'&&module.exports?require('./weekly-coaching'):globalThis.LoadnoteWeeklyCoaching)?.answer(state,intent.follow?intent.referenceQuestion:q,{asOf,unit,now});if(weekly)return {...weekly,intent};
   const longTerm=(typeof module==='object'&&module.exports?require('./coach-longitudinal'):globalThis.LoadnoteLongitudinalCoach)?.answer(state,q,{asOf,now});if(longTerm)return {...longTerm,intent:{...intent,...longTerm.intent}};
   const recap=(typeof module==='object'&&module.exports?require('./coach-evidence-brief'):globalThis.LoadnoteCoachEvidenceBrief)?.answer(state,q,{asOf});if(recap)return {...recap,intent:{...intent,...recap.intent}};
   const workout=(typeof module==='object'&&module.exports?require('./workout-brief'):globalThis.LoadnoteWorkoutBrief)?.answer(state,q,{asOf,unit,now});if(workout)return {...workout,intent};
   const followup=(typeof module==='object'&&module.exports?require('./accessory-follow-up'):globalThis.LoadnoteAccessoryFollowUp)?.answer(state,q,{asOf,unit,history,now});
   if(followup)return {...followup,intent};
   const accessory=(typeof module==='object'&&module.exports?require('./accessory-review'):globalThis.LoadnoteAccessoryReview)?.answer(state,q,{asOf,unit,history,live});
   if(accessory)return {...accessory,intent};
   const exercise=(typeof module==='object'&&module.exports?require('./exercise-explanation'):globalThis.LoadnoteExerciseExplanation)?.answer(state,q,{history,live,intelligence});
   if(exercise)return {...exercise,intent};
   // Lower-priority read-only history: never supersedes accessory/plan reviews
   // or exercise-specific guidance, which may have approved target context.
   const exerciseHistory=(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answer(state,understood,{asOf,unit,history});
   if(exerciseHistory)return exerciseHistory;
  }
  const support=Support?.answer(q,{history,live});if(support)return support;
  const linked=KnowledgeLinks?.answer(state,q,{history});if(linked)return linked;
  const ranked=(typeof module==='object'&&module.exports?require('./coach-reference-retrieval'):globalThis.LoadnoteCoachReferences);
  const referenced=(typeof module==='object'&&module.exports?require('./coaching-library'):globalThis.LoadnoteCoachingLibrary)?.answer(state,q,{asOf,history});if(referenced){if(!referenced.applicationReview&&/\b(?:sources|references|papers|research|evidence)\b/i.test(q)){const withSaved=ranked?.answer(state,q,{asOf,history,saved:globalThis.LoadnoteCoachResearch?.saved?.()||[]});if(withSaved?.referenceMatches?.some(h=>h.kind==='saved-paper'))return withSaved;}return referenced;}
  // Only unsupported paraphrases reach the statistical router. Every accepted
  // interpretation re-enters the same deterministic tools and safety checks.
  const interpretation=Understanding?.interpret(q);
  if(interpretation?.changed){const interpreted=answerCanonical(state,interpretation.question,{asOf,unit,history,live,intelligence,now,preferences});if(interpreted)return {...interpreted,intent:{...(interpreted.intent||{}),question:clean(question),resolvedQuestion:interpretation.question},languageHint:interpretation.hint};}
  if(intent.topic!=='evidence'&&!/\b(?:my|me|mine|recent|recorded|logged|last)\b/i.test(q)&&/\b(?:research|papers|sources|references|evidence)\b/i.test(q)){const directReference=ranked?.answer(state,q,{asOf,history,saved:globalThis.LoadnoteCoachResearch?.saved?.()||[]});if(directReference)return directReference;}
  const intake=(typeof module==='object'&&module.exports?require('./athlete-intake'):globalThis.LoadnoteAthleteIntake)?.answer(state,q);if(intake)return intake;
  if(intent.topic!=='health'&&Smart){const smart=Smart.answer(state,q,{asOf,history,live,sportLive:live?.sportWorkout||null});if(smart)return smart;}
  if(intent.topic!=='health'&&Unified){try{const unified=Unified.answer(state,q,{asOf,unit,history,live,sportLive:live?.sportWorkout||null});if(unified)return unified;}catch{/* Existing domain-specific evidence handlers remain available. */}}
  const result=(text,source='Built-in explanation',evidence=[])=>({text,source,evidence,intent,readOnly:true});
  if(intent.topic==='health')return result('I cannot diagnose pain or decide that an injured area is safe to load from your log. Describe the location, onset and what aggravates it to a qualified clinician. I can explain recorded training targets, but I will not prescribe injury rehabilitation.','Shared coaching · capability limit');
  if(intent.topic==='hypertrophy'&&Hyp&&/\b(program|plan|progression)\b/i.test(intent.referenceQuestion)){
   try{const programs=Hyp.validate(state.hypertrophyPrograms||[]).filter(r=>!Cancellation.isCancelled(state,r.id,'hypertrophy-program')&&r.scheduledAt&&r.config.startDate<=asOf&&r.weekly.at(-1).through>=asOf);if(programs.length===1){const report=Hyp.progression(state,programs[0].id,{asOf});return result(Hyp.explain(report),'Shared hypertrophy progression review',[report]);}return result(programs.length>1?'More than one hypertrophy plan covers today. Resolve overlapping programs before progression review.':'Build or schedule a reviewed hypertrophy plan in Coach → Your program first; no exercise loads are inferred.','Hypertrophy programming policy');}catch{return result('Hypertrophy evidence could not be validated. Open Coach → Your program to resolve it; no change is proposed.','Hypertrophy evidence unavailable');}
  }
  if(intent.topic==='hypertrophy'&&Workload){
   const source=Knowledge.SOURCES.hypertrophy;
   if(/\b(training volume|weekly sets|weekly volume|how many sets)\b/i.test(q)&&!/\b(my|mine|logged|recorded|last|recent|should i|for me|increase|reduce)\b/i.test(q))return result('Training volume describes how much work you do. For resistance training, it is often discussed as sets per exercise or muscle group over a week; load × reps is another measure, so check which meaning a source uses. Direct sets and indirect work from compound lifts are not interchangeable. More work is not automatically better: effort, exercise choice and your response also matter. If you want to inspect your own recorded workload, open Coach → Your program → Muscle workload. Source: '+source.title+' — '+source.url,'Training volume explained');
   if(/\b(rest|rep range|failure)\b/i.test(q)&&!/\b(my|logged|recent)\b/i.test(q))return result(Knowledge.GUIDANCE.hypertrophy+' Source: '+source.title+' — '+source.url,source.title);
   let review;try{review=Workload.analyze(state,{asOf});}catch{return result('I could not validate the workload review. Open Coach → Your program to resolve the data issue; no adjustment is proposed.','Workload evidence unavailable');}
   return result(Workload.explain(review,intent.muscles)+' '+review.notice+' Indirect exposure is not equivalent to direct sets. Open Coach → Your program → Muscle workload → Individualized workload review to inspect or update the reviewed context. Source: '+source.title+' — '+source.url,'Shared workload review',[review]);
  }
  if(['athlete','weightlifting'].includes(intent.topic)&&Planner&&/\b(program|plan|progression)\b/i.test(intent.referenceQuestion)){
   try{const plans=Planner.validate(state.sportPrograms||[]).filter(p=>!Cancellation.isCancelled(state,p.id,'sport-program')&&p.scheduledAt&&p.config.mode===intent.topic&&p.config.startDate<=asOf&&p.weekly.at(-1).through>=asOf);if(plans.length===1){const report=Planner.review(state,plans[0].id,{asOf});return result(Planner.explain(report),'Shared sport-plan evidence',[report]);}return result(plans.length>1?'Multiple matching sport plans cover today; select and review one in Decisions.':'Build or schedule a dedicated reviewed sport plan in Coach → Your program first. No loading or performance is inferred.','Sport planning policy');}catch{return result('Sport-plan evidence could not be validated. Open Decisions; no change is proposed.','Sport planning evidence unavailable');}
  }
  if(['athlete','weightlifting','training-context'].includes(intent.topic)&&Sport){
   let review;try{const candidates=Sport.select(state).candidates,named=candidates.filter(g=>g.name.length>=3&&intent.referenceQuestion.toLowerCase().includes(g.name.toLowerCase()));review=Sport.review(state,{asOf,goalId:named.length===1?named[0].id:undefined,domain:intent.topic==='training-context'?undefined:intent.topic});}catch{return result('I could not validate sport context. Open Decisions and resolve the data issue; no training change is proposed.','Sport context unavailable');}
   const guidance=['athlete','weightlifting'].includes(intent.topic)?Knowledge.GUIDANCE[intent.topic]:'';
   const source=Knowledge.SOURCES.athlete;return result(Sport.explain(review,{domain:intent.topic})+' '+guidance+' Open Coach → Your program → Sport-aware training review, or Home → This week → Goals to review context. Source: '+source.title+' — '+source.url,'Shared sport-context review',[review]);
  }
  if(intent.topic==='accessories')return result('Accessories support the session beyond the primary and secondary lifts. In either builder, open Accessories, choose movements or use Suggest from my priorities, then confirm equipment and enter starting loads. You can include rep ranges, holds and conditioning. Suggestions reflect your stated priorities, not diagnosed weaknesses. Loads stay fixed until you review them. For rep work, review progression only after all prescribed sets reach the top of the range within the effort cap with complete effort evidence. Deload reduces accessory work; peak, taper and event sessions omit it. Assigned-group totals do not measure all indirect work or recovery. Which movement or session would you like to review?','Accessory programming policy');
  if(intent.topic==='effort')return result('RPE means how hard a set felt. For example, RPE 8 means you estimate you could have done about two more reps; RPE 7 means about three more. It is an estimate, and you can leave it blank if unsure. RPE records how hard the completed work felt; a target RPE is the planned effort cap. Record actual effort rather than copying the target. Missing RPE is unknown, not zero. Low-RPE work can be intentional; Loadnote keeps logged load, training max and estimated capacity separate. Review deviations through Decisions rather than treating every completed set as permission to add weight. Are you asking about a specific set or your recent lift evidence?','Logged versus prescribed effort');
  if(intent.topic==='benchmarks'||intent.topic==='evidence'&&intent.lift){
   if(!intent.lift)return result('Which lift should we inspect: squat, bench or deadlift? Training max is a programming input, known 1RM is a reported/tested result, estimated capacity is performance-derived, and logged load is work performed. They are not interchangeable.');
   let snap;try{snap=Readiness.snapshot(state,{asOf,retrospective:true});}catch{return result('I could not validate the current evidence snapshot. Open Decisions and resolve the data issue before interpreting this lift.','Evidence unavailable');}
   const row=snap.lifts[intent.lift],m=row.metrics;
   const weight=x=>x==null?'not recorded':(Math.round(x*(unit==='lb'?2.2046226218:1)*10)/10)+' '+(unit==='lb'?'lb':'kg');
   let text=row.label+' — '+(row.competitionExercise||'competition exercise not mapped')+'. Current corrected evidence as of '+asOf+': '+m.sessions+' matching training days since '+snap.windowStart+'. ';
   const benchmark=x=>weight(x?.kg)+(x?.observedOn?' · observed '+x.observedOn:'');
   if(intent.topic==='benchmarks')text+='Training max: '+benchmark(row.evidence.trainingMax)+'. Known 1RM: '+benchmark(row.evidence.known1RM)+'. Legacy profile benchmark: '+weight(row.evidence.profileBenchmark?.kg)+' (legacy athlete profile; not a newly verified max). ';
   text+='Latest logged load: '+weight(row.evidence.loggedLoad?.kg)+(row.evidence.loggedLoad?.date?' on '+row.evidence.loggedLoad.date:'')+'. Latest estimated capacity: '+weight(row.evidence.estimatedCapacity?.kg)+(row.evidence.estimatedCapacity?.date?' on '+row.evidence.estimatedCapacity.date:'')+'. ';
   text+='Decision evidence: '+row.status+'. '+row.reasons.slice(0,3).join(' ');
   if(row.interpretation)text+=' '+row.interpretation;
   text+=' This describes evidence, not a tested max, historical as-recorded replay or an instruction to increase load. Review any adjustment in Decisions.';
   return {...result(text,'Current corrected lift evidence',row.reasons),actions:row.competitionExercise?[]:[{kind:'mappings',label:'Confirm lift mappings'}]};
  }
  if(intent.topic==='evidence'&&/\b(increase|add weight|plateau|stronger|ready|readiness)\b/i.test(q))return result('Which lift should we inspect: squat, bench or deadlift? I will check its mapped evidence and limitations before discussing progression. Completing a session alone does not justify an automatic load increase.','Clarification');
  if(intent.topic==='session'&&/last time|previous/i.test(q))return result(live?.liveWorkout?.currentExercise?.set?.previous?'Previous comparison shown in the logger: '+live.liveWorkout.currentExercise.set.previous+'. This is recorded comparison context, not a new target.':'There is no previous-set comparison available in the current logger context. Name the movement and open its history to compare equivalent work.','Logger comparison');
  if(intent.topic==='program'){
   const life=intelligence?.lifecycle;
   if(life?.program){const p=life.progress||{};return result(life.program.name+': '+(p.phaseLabel||'reviewed program')+(p.week?' · week '+p.week+' of '+p.totalWeeks:'')+'. '+(p.purpose||'')+' Next workflow step: '+(life.nextAction?.label||'review the program')+'. '+(life.nextAction?.detail||'')+' This explains the stored program; it does not rewrite its targets.','Reviewed program lifecycle');}
   return result('There is no single active reviewed program in the current context. Open Programs to review and schedule one. Accumulation, strength, deload and meet phases have different purposes; the app keeps their reviewed targets fixed until an approved review changes future work. Which phase are you asking about?','Program context unavailable');
  }
  const existing=(Intelligence||globalThis.LoadnoteCompanionIntelligence)?.answer?.(intelligence,q);if(existing)return result(existing,'Descriptive training evidence');
  if(intent.topic==='evidence')return result('Which lift should we inspect: squat, bench or deadlift? I can describe recorded evidence and its gaps, but cannot infer a load increase from an unspecified movement.','Clarification');
  if(intent.follow)return result('What would you like me to explain: a lift’s evidence, an accessory, or the purpose of a program phase? I do not have a clear prior topic to resolve that follow-up.','Clarification');
  const referenceReply=ranked?.answer(state,q,{asOf,history,saved:globalThis.LoadnoteCoachResearch?.saved?.()||[]});if(referenceReply)return referenceReply;
  const hint=Understanding?.classify(question);
  if(hint?.accepted&&['plateau','progress'].includes(hint.intent)&&!liftOf(q)&&!/\b(?:build|create|change|delete|save|cancel)\b/i.test(q))return {...result('Which exact movement do you mean? Name the exercise so I can check its recorded evidence without treating a variation as a competition lift.','Shared coaching · clarification'),languageHint:hint,followUps:['How is my bench progress?','Review my weekly training']};
  if(/\b(hello|hi|hey|thanks|thank you)\b/i.test(q))return result('I can help explain your lift evidence, accessory choices, effort targets and program phases. What would you like to look at?');
  return null;
 }
 // Follow-ups recompute from the athlete's earlier question and saved data.
 // Never summarize assistant or model prose, and never bypass safety routing.
 function answerBase(state,question,options={}){
  if(Support?.health(String(question||''))||Support?.kind(String(question||''))==='urgent-support')
   return answerCanonical(state,question,options);
  const plan=Dialogue?.request(question,options.history||[]);
  if(!plan)return answerCanonical(state,question,options);
  // Established compound-evidence follow-ups keep their own source and date rules.
  const established=answerCanonical(state,question,options);
  if(established?.source==='Offline Coach · combined validated evidence'||established?.source==='Offline Coach · logged training volume and progress')return established;
  const fresh=answerCanonical(state,plan.anchor,{...options,history:plan.history});
  return fresh?.readOnly===true?Dialogue.present(fresh,plan):established;
 }
 function answer(state,question,options={}){
  const raw=String(question??'');
  // A supported conversational act can be handled without training evidence.
  // Safety and exact training questions retain their authoritative routes.
  if(!Support.health(raw)&&Support.kind(raw)!=='urgent-support'){
   const trainingReport=TrainingConversation?.reportAnswer(state,question,options);
   if(trainingReport)return Communication.present(trainingReport,options.preferences);
   const personal=PersonalNext?.answer(state,question,options);if(personal)return personal;
   const nutrition=Nutrition?.answer(state,question,options);if(nutrition)return Communication.present(nutrition,options.preferences);
   const blocks=BlockReview?.answer(state,question,options);if(blocks)return Communication.present(blocks,options.preferences);
   const returnReview=TrainingConversation?.returnAnswer(state,question,options);
   if(returnReview)return Communication.present(returnReview,options.preferences);
   const compound=(typeof module==='object'&&module.exports?require('./coach-reasoning'):globalThis.LoadnoteCoachReasoning)?.plan(question,options.history||[]);
   const nextBlock=!compound&&(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answerNextBlock(state,question,options);
   if(nextBlock)return Communication.present(nextBlock,options.preferences);
   const current=!compound&&(typeof module==='object'&&module.exports?require('./coach-followthrough'):globalThis.LoadnoteCoachFollowthrough)?.answerContext(state,question,options);
   if(current)return Communication.present(current,options.preferences);
   const weekly=!compound&&(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answerWeekly(state,question,options);
   if(weekly)return Communication.present(weekly,options.preferences);
   const performanceFollow=!compound&&(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answerCoachingFollowthrough(state,question,options);
   if(performanceFollow)return Communication.present(performanceFollow,options.preferences);
   const performance=!compound&&(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answerPerformance(state,question,options);
   if(performance)return Communication.present(performance,options.preferences);
   const scopedHistory=!compound&&(typeof module==='object'&&module.exports?require('./coach-training-history'):globalThis.LoadnoteCoachTrainingHistory)?.answerScope(state,question,options);
   if(scopedHistory)return Communication.present(scopedHistory,options.preferences);
   const trainingConversation=TrainingConversation?.answer(state,question,options);
   if(trainingConversation)return Communication.present(trainingConversation,options.preferences);
   const conversational=Flow?.answer(question,{history:options.history||[]});
   if(conversational)return Communication.present(conversational,options.preferences);
  }
  const established=answerBase(state,question,options);
  if(established?.evidence?.length||established?.planning||established?.applicationReview||established?.liveConversation||String(established?.source||'').startsWith('Offline Coach ·'))return Communication.present(established,options.preferences);
  // Answer two explicit informational questions independently. Never split a
  // command, health report, quoted reflection, or a reviewed planning request.
  if(!Support.health(raw)&&Support.kind(raw)!=='urgent-support'&&!options.singleQuestion&&!/\b(?:build|create|draft|save|delete|cancel|schedule|change|swap|replace|increase|decrease|remember)\b/i.test(raw)){
   const parts=raw.split(/\?\s+(?:and\s+|also[, ]+)?|\s+and\s+(?=(?:how|what|why|explain|can you explain)\b)/i).map(s=>s.trim()).filter(Boolean);
   if(parts.length===2&&parts.every(p=>/^(?:how|what|why|explain|can you explain)\b/i.test(p))){
    const replies=parts.map(p=>answerBase(state,p,{...options,singleQuestion:true}));
    if(replies.every(r=>r?.readOnly&&!r.openDialogue&&!r.planning&&r.text)&&!replies.some(r=>/clarification|unavailable|capability limit/i.test(r.source||''))){
     const unique=rows=>[...new Map(rows.map(v=>[JSON.stringify(v),v])).values()];
     return {text:replies.map((r,i)=>parts[i].replace(/[?!.]+$/,'')+'?\n'+r.text).join('\n\n'),source:'Offline Coach · two grounded questions',readOnly:true,evidence:replies.flatMap(r=>r.evidence||[]),citations:unique(replies.flatMap(r=>r.citations||r.sources||[])),actions:unique(replies.flatMap(r=>r.actions||[])).slice(0,4),intent:{topic:'multi-question'},parts:replies};
    }
   }
  }
  return Communication.present(established,options.preferences);
 }
 return {resolve,answer};
});
