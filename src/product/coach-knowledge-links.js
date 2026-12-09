/* Reviewed links between existing original coaching summaries. Traversal is
 * bounded and explanatory; it never infers an athlete's cause or prescription. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./coaching-library'),require('./coach-support'));else root.LoadnoteCoachKnowledgeLinks=factory(root.LoadnoteCoachingLibrary,root.LoadnoteCoachSupport);})(typeof globalThis!=='undefined'?globalThis:this,function(Library,Support){
 'use strict';
 const NODES={volume:{match:/\b(?:volume|workload|total work)\b/i,card:'workload'},effort:{match:/\b(?:effort|intensity|failure|rpe)\b/i,card:'workout-quality'},fatigue:{match:/\b(?:fatigue|recovery|tiredness)\b/i,card:'deload-purpose'},frequency:{match:/\b(?:frequency|days per week|how often)\b/i,card:'training-frequency'},specificity:{match:/\b(?:specificity|competition practice|specific practice)\b/i,card:'specificity'},accessories:{match:/\b(?:accessories|assistance|accessory work)\b/i,card:'accessory-priorities'},phase:{match:/\b(?:phase|periodization|taper|deload)\b/i,card:'phase-purpose'},growth:{match:/\b(?:hypertrophy|muscle growth|size)\b/i,card:'hypertrophy'}};
 const EDGES=[
  ['volume','effort','Workload and effort describe different parts of a training dose; more work alone does not establish a better session.'],
  ['volume','frequency','Frequency distributes training opportunities across the week; it should be considered alongside the work assigned to each session.'],
  ['volume','fatigue','Workload and recovery variation belong in the same review; a workload total alone cannot establish recovery or diagnose fatigue.'],
  ['effort','growth','Muscle growth does not require every set to reach failure; effort and workload need to be considered together.'],
  ['fatigue','phase','Deload and taper phases have distinct purposes; feeling tired alone does not select a phase or authorize a dose change.'],
  ['specificity','accessories','Assistance movements support stated priorities, while competition practice retains its own exercise identity. Variation records are not competition-lift records.'],
  ['phase','specificity','The phase purpose helps explain the emphasis of reviewed work; a general template does not automatically prepare every sport or event.'],
  ['volume','growth','Workload is relevant to muscle-growth training, but individual needs vary and indirect exposure is not equivalent to direct work.']
 ];
 const reset=q=>/^(?:new topic|start over|hello|hi|thanks|thank you)[.!?]*$/i.test(q);
 const follow=q=>/^(?:tell me more|explain that|why|show sources|what sources support that|how are (?:they|those) connected)[.!?]*$/i.test(q);
 function nodes(q){return Object.keys(NODES).filter(k=>NODES[k].match.test(q));}
 function match(q){return /\b(?:connect\w*|relat\w*|interact\w*|link\w*|balance|together|trade.?off)\b/i.test(q)&&nodes(q).length===2;}
 function anchor(question,history){if(!follow(question))return question;for(const r of history.slice(-8).reverse()){if(r?.role!=='user')continue;const q=String(r.content||'');if(reset(q)||Support.health(q)||Support.kind(q)==='urgent-support')return '';if(follow(q))continue;return match(q)?q:'';}return '';}
 function path(a,b){const direct=EDGES.find(e=>e.includes(a)&&e.includes(b));if(direct)return [direct];for(const e of EDGES.filter(e=>e[0]===a||e[1]===a)){const mid=e[0]===a?e[1]:e[0],next=EDGES.find(n=>(n[0]===mid&&n[1]===b)||(n[1]===mid&&n[0]===b));if(next)return [e,next];}return [];}
 function answer(_state,question,{history=[]}={}){
  const original=String(question??'');
  if(Support.health(original)||Support.kind(original)==='urgent-support'||/\b(?:my|mine|logged|recorded|increase|decrease|prescribe|build|create|change|save)\b/i.test(original))return null;
  const q=anchor(original,Array.isArray(history)?history:[]);if(!match(q))return null;
  const selected=nodes(q),links=path(...selected),catalog=Library.catalog();
  if(!links.length)return {text:'I do not have a reviewed connection between those topics yet. Which one would you like to explore first?',readOnly:true,evidence:[],source:'Shared coaching · knowledge connections',intent:{topic:'knowledge-connections'}};
  const ids=[...new Set(links.flatMap(e=>e.slice(0,2)).map(k=>NODES[k].card))],cards=ids.map(id=>catalog.cards.find(c=>c.id===id)),sources=[...new Set(cards.flatMap(c=>c.sources))];
  return {text:links.map(e=>e[2]).join('\n\n')+'\n\nThese are connections between curated training principles, not an explanation of your personal performance. Logged evidence and approved plans remain the basis for individual changes.',readOnly:true,evidence:[],knowledgeConnections:true,source:'Shared coaching · knowledge connections',intent:{topic:'knowledge-connections',referenceQuestion:q},knowledgeIds:ids,citations:sources.map(id=>({id,...catalog.sources[id]})),followUps:['What sources support that?','Explain my next workout'],actions:[{kind:'library',label:'Explore coaching references'}]};
 }

 // Treat shorthand as a teaching example, never as an instruction, source of
 // saved athlete evidence, or a row that could be written to an active plan.
 const DESIGNS=[
  ['split',/\b(?:training split|workout split|split|push\s*[/–-]\s*pull|ppl|upper\s*[/–-]\s*lower|full.body)\b/i,'A split says which lifts or muscle groups you train on which days. Upper/lower, push/pull/legs and full-body are organizational choices; they are not progression rules.'],
  ['linear',/\b(?:linear progression|linear periodi[sz]ation|linear)\b/i,'Linear progression usually means a planned or earned step in load or reps between exposures. Linear periodization is a longer trend, often moving from more volume toward heavier loading. A program can use both, but they are not the same thing.'],
  ['dup',/\b(?:dup|daily undulat\w*|undulating)\b/i,'Daily undulating periodization (DUP) varies the emphasis for a lift between sessions in a week, such as heavier, moderate and higher-rep exposures. Daily does not mean training every day, and the longer-term progression rule is separate.'],
  ['wave',/\b(?:wave loading|wave progression|waves?)\b/i,'Wave loading repeats a rise and reset in loading or reps. A wave can repeat within one session or stretch across weeks. Check what one wave covers and what changes between waves; one heavy/light pair does not establish a wave.'],
  ['block',/\b(?:block periodi[sz]ation|block training|block programming|blocks?)\b/i,'Block periodization organizes successive blocks around different primary emphases, for example building work capacity, emphasizing strength, then preparing for an event. A calendar labeled Week 1 to Week 4 does not by itself establish block periodization.'],
  ['conjugate',/\b(?:conjugate|westside)\b/i,'Conjugate programming develops multiple qualities over the same period, often rotating exercise variations. Westside is a particular implementation commonly associated with max, dynamic and repeated-effort work; not every conjugate program has identical days, equipment or percentages.'],
  ['periodization',/\bperiodi[sz]ation\b/i,'Periodization organizes how training emphasis and loading change over time. Progression is the rule for advancing workload; the split is how work is distributed across training days.']
 ];
 const NOTATION=/(?:^|[^\w.])(\d{1,2})\s*[x×]\s*(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?(?![\w.])/gi;
 const educative=/\b(?:what (?:is|are|does|do|makes)|meaning|means|explain|interpret|decode|read|translate|compare|difference|distinguish|same as|versus|vs\.?|counts as|qualifies as|how (?:to read|does|do i tell|can i tell)|is\b.{0,130}\b(?:linear|dup|undulating|conjugate|block periodi[sz]ation|wave loading|a split))\b/i;
 function programmingLanguage(question){
  const q=String(question??'').trim();
  if(!q||q.length>500||Support.health(q)||Support.kind(q)==='urgent-support'||/\b(?:matrix|matrices|multiplication|pixel dimensions|resolution)\b/i.test(q))return null;
  // Exact live or saved-data, explicit source, and write requests remain with
  // their canonical handlers. Interpreting quoted spreadsheet notation is okay.
  if(/\b(?:my|our)\s+(?:(?:current|last|saved|next|recent|actual|verified)\s+)*(?:(?:bench|squat|deadlift)\s+)?(?:max|training max|1rm|set|workout|schedule|history|progress|numbers|program|programming|plan|results)\b/i.test(q)||
     /\b(?:find|show|check|review)\s+(?:(?:my|the)\s+)?(?:current|today|next|actual|saved|recent|last|log(?:ged)?|history)\b/i.test(q)||
     /\b(?:what sources|cite|papers|research|publications|how much should|which weight should|should i (?:add|increase|decrease|change)|(?:build|create|draft|save|apply|edit|replace|rewrite|delete|cancel|schedule|import) (?:my|the|this|a|an|that)\b)\b/i.test(q))return null;
  const bare=/^(?:(?:\d{1,2}\s*[x×]\s*\d{1,2}(?:\s*[-–—]\s*\d{1,2})?\s*(?:\s*@\s*(?:rpe\s*)?\d{1,2}(?:\.\d+)?(?:\s*%\s*(?:tm|1rm)?)?)?\s*(?:(?:top\s+set|back[ -]?offs?|amrap)\s*)?)(?:\+\s*(?=\d|[?.]?$)|(?=[?.]?$))){1,3}[?.]?$/i;
  if(!educative.test(q)&&!bare.test(q)&&!/^(?:amrap|rpe vs rir|%tm vs %1rm|dup vs linear)\??$/i.test(q))return null;
  const out=[],sets=[...q.matchAll(NOTATION)].filter(([,a,b,c])=>+a>0&&+b>0&&(!c||+c>=+b)).slice(0,4);
  if(sets.length)out.push(sets.map(([,a,b,c])=>a+' × '+b+(c?'–'+c:'')+' usually means '+a+' set'+(+a===1?'':'s')+' of '+b+(c?' to '+c:'')+' rep'+(+b===1&&!c?'':'s')+'.').join(' ')+' Confirm the column headings if the sheet uses reps before sets.');
  if(/\b(?:top\s+(?:sets?|singles?)|back[ -]?offs?)\b/i.test(q))out.push('A top set is the highlighted working effort. Back-off sets follow it, usually lighter. A back-off load is not specified unless the sheet gives a weight, percentage base, reduction from the top set, or separate effort target.');
  const atEffort=q.match(/@\s*(?:rpe\s*)?(10(?:\.0+)?|[1-9](?:\.\d+)?)(?![\d.]|\s*(?:%|kg\b|lbs?\b))/i);
  const rpe=q.match(/\brpe\s*(10(?:\.0+)?|[1-9](?:\.\d+)?)(?![\d.])/i);
  const rir=q.match(/(?:\brir\s*([0-9](?:\.\d+)?)(?![\d.])|\b([0-9](?:\.\d+)?)\s*rir\b)/i);
  const effortCompare=/\brpe\b.*\brir\b|\brir\b.*\brpe\b/i.test(q)||!!(rpe||rir)||sets.length>0&&/\b(?:rpe|rir)\b/i.test(q);
  if(atEffort||effortCompare){
   const rate=Number(atEffort?.[1]||rpe?.[1]), reserve=Number(rir?.[1]||rir?.[2]);
   const example=Number.isFinite(rate)?(atEffort?'In an effort column, @'+rate+' normally denotes target RPE '+rate+'. ':'RPE '+rate+' is an effort rating. ')+(rate>=6?'That is roughly '+Math.round((10-rate)*10)/10+' reps in reserve. ':'Avoid reading low effort ratings as exact reps left. ')
    :Number.isFinite(reserve)?reserve+' RIR means about '+reserve+' reps in reserve.'+(reserve<=4?' That is roughly RPE '+Math.round((10-reserve)*10)/10+'.':'')+' '
    :'For example, target RPE 8 is roughly 2 reps in reserve. ';
   out.push(example+'RIR estimates how many clean reps remained; RPE rates how hard the set felt. The conversion is approximate, and a planned target is not the actual effort you log.');
  }
  if(/%\s*(?:of\s+)?(?:tm\b|1\s*rm\b|training max\b|one.rep max\b)|\b(?:%?training max|tm)\b.{0,40}\b(?:1\s*rm|one.rep max)\b|\b1\s*rm\b.{0,40}\b(?:training max|tm)\b/i.test(q))
   out.push('%TM multiplies a training max chosen for programming; %1RM multiplies a one-rep max on the basis specified by the sheet (tested or estimated). The same percentage can give different loads. Confirm which max, which lift and how rounding works.');
  else if(/\d\s*%/i.test(q)&&!/%\s*(?:rpe|rir)/i.test(q))out.push('A number followed by % needs a reference value. It might use a training max, a one-rep max, or the top set. Without the sheet’s heading or legend, I cannot tell which base applies.');
  if(/\b(?:amrap|as many reps as possible)\b/i.test(q))out.push('AMRAP means as many reps as possible under the program’s stopping rule. That may be a technique limit or an effort cap, not necessarily failure; check the instructions. A “+” beside a rep count may mark an AMRAP, but “+” between two set prescriptions usually separates them.');
  else if(/\d\s*\+\s*(?=$|[?.\x22\x27]|mean\b|stand\b)/i.test(q))out.push('A trailing + might mean extra reps are allowed or an AMRAP, depending on the legend. It does not establish a stopping rule by itself.');
  const designContext=/\b(?:training|workouts?|program\w*|periodi[sz]ation|split vs|linear progression|wave loading|dup|undulating|conjugate|westside|upper\s*[/–-]\s*lower|push\s*[/–-]\s*pull|ppl|full.body)\b/i.test(q);
  const designs=(designContext?DESIGNS.filter(([,re])=>re.test(q)):[]).filter(([id],_,all)=>id!=='periodization'||!all.some(([k])=>k!=='split'&&k!=='periodization'));
  for(const [,,lesson] of designs.slice(0,4))out.push(lesson);
  if(designs.length){
   if(!designs.some(([id])=>id==='split'||id==='periodization'))out.push('A split, a progression rule and a periodization pattern describe different things and can coexist.');
   out.push('To identify a design from a sheet, compare the same lift across sessions for two or more weeks and check its stated progression rules. A single row or weekday layout is not enough.');
  }
  if(!out.length)return null;
  return {text:out.join('\n\n'),readOnly:true,evidence:[],source:'Offline Coach · program literacy',intent:{topic:'program-literacy'},actions:[]};
 }
 return {nodes,path,answer,programmingLanguage};
});
