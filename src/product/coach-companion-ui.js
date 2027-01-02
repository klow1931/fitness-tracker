/* v2.82.1 — persistent Coach Companion surface.
 * Text-first foundation for realtime voice. The companion reads live workout
 * state, controls rest timers, and previews explicit draft-only exercise swaps.
 */
(function(){
 'use strict';
 const Core=()=>window.LoadnoteCoachCompanion;
 const Client=()=>window.LoadnoteCoachClient;
  // One session-only conversation, presented in the full Coach and quick panel.
  const history=[],onlineHistory=[];
 let refreshTimer=null,queued=false,asking=false,onlineConversation=false,modeRequest=0;
 let memoryScope=null,memoryScopeInitialized=false,conversationGeneration=0;
 const memoryShown=new Set();
 let pendingDraftSwap=null;
 function ensureMemoryScope(){
  const next=window.LoadnoteCoachMemoryUI?.scope?.()??null;
  if(!memoryScopeInitialized){memoryScopeInitialized=true;memoryScope=next;return;}
  if(next!==memoryScope){
   // Account transitions cannot leave a previous account's remembered replies visible.
   memoryScope=next;memoryShown.clear();
   // A review left open from the previous profile must not display its notes
   // after the authenticated identity changes.
   document.getElementById('coach-memory-dialog')?.close();
   resetConversation();
  }
 }
 function showNextVisitMemory(){
  ensureMemoryScope();
  const items=window.LoadnoteCoachMemoryUI?.nextVisit?.()||[];
  const first=items.find(r=>!memoryShown.has(r.id));
  if(!first)return;
  memoryShown.add(first.id);
  append('You asked me to follow up next time: '+first.text+'. You can edit or remove this in Things Coach remembers.','assistant','Approved note on this device');
 }
 function updateConversationMode(){for(const id of ['coach-online-conversation','cc-online-conversation']){const b=document.getElementById(id);if(b){b.textContent='Online chat: '+(onlineConversation?'on':'off');b.setAttribute('aria-pressed',String(onlineConversation));}}}
 async function toggleOnlineConversation(){
  ensure();if(asking)return;const ticket=++modeRequest;
  if(onlineConversation){onlineConversation=false;onlineHistory.length=0;updateConversationMode();append('Online chat is off. You can keep talking things through with the built-in Coach.');return;}
  const ai=window.LoadnoteLocalCoachAI?.snapshot();
  if(ai?.conversationConsent){append('Local AI conversation is selected. Turn it off in Local AI settings before selecting online chat.');return;}
  if(window.Capacitor?.isNativePlatform?.()){append('Broader online chat is unavailable in this native beta. Offline reflection and training guidance remain available.');return;}
  const client=Client();let available=false;
  try{available=!!client&&!!(await client.availability({force:true})).online&&await client.ensureSignedIn();}catch{}
  if(ticket!==modeRequest||asking)return;
  if(!available){append('Broader online chat needs a configured Loadnote server and a signed-in web account. It is unavailable here; offline reflection and training guidance remain available.');return;}
  onlineConversation=true;onlineHistory.length=0;updateConversationMode();
  append('Online chat is on for this session. Your next message and subsequent conversation turns will be sent to the configured AI provider through the Loadnote server. Earlier offline messages and your training records are excluded from this mode. Exact training questions still use local evidence. You can turn it off or clear the conversation at any time.');
 }
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function displayUnit(){try{return typeof unitLabel==='function'?unitLabel():'kg';}catch{return 'kg';}}
 function toKg(value){
  const n=Number(value);if(!Number.isFinite(n))return null;
  try{if(typeof toStorage==='function')return Number(toStorage(n));}catch{}
  return displayUnit()==='lb'?Math.round((n/2.2046226218)*100)/100:n;
 }
 function surface(){
  const rows=[['dashboard','home'],['workouts','train'],['prs','progress'],['coach','coach'],['profile','profile']];
  for(const [id,label] of rows){const el=document.getElementById('panel-'+id);if(el&&!el.classList.contains('hidden'))return label;}
  return 'other';
 }
 function strengthRows(){return [...document.querySelectorAll('#exercise-rows > div')].filter(row=>row.dataset.type!=='cardio');}
 function setRows(row){return row?[...row.querySelectorAll('.sets-container > div')]:[];}
 function setComplete(set){return !!set?.querySelector('.set-done-check')?.checked;}
 function currentWorkout(){
  const rows=strengthRows().filter(row=>row.querySelector('.ex-name')?.value.trim()||setRows(row).some(set=>set.querySelector('.set-weight,.set-reps,.set-duration,.set-rpe')?.value!==''));
  if(!rows.length)return null;
  let currentRow=null,currentSet=null,currentIndex=-1,setIndex=-1;
  const active=document.querySelector('#exercise-rows .logger-active-set');
  if(active&&!setComplete(active)){currentRow=active.closest('#exercise-rows > div');currentIndex=rows.indexOf(currentRow);currentSet=active;setIndex=setRows(currentRow).indexOf(active);}
  if(!currentRow){
   for(let i=0;i<rows.length;i++){
    const sets=setRows(rows[i]);const j=sets.findIndex(set=>!setComplete(set));
    if(j>=0){currentRow=rows[i];currentSet=sets[j];currentIndex=i;setIndex=j;break;}
   }
  }
  const cockpit=document.getElementById('training-cockpit');
  const currentComparison=cockpit&&!cockpit.hidden?cockpit.querySelector('.training-cockpit-comparison'):null;
  const comparisonRows=currentComparison?[...currentComparison.children]:[];
  const target=comparisonRows[0]?.querySelector('b')?.textContent?.trim()||null;
  const previous=comparisonRows[1]?.querySelector('b')?.textContent?.trim()||null;
  const count=currentRow?setRows(currentRow).length:0;
  const weightInput=currentSet?.querySelector('.set-weight');
  const repsInput=currentSet?.querySelector('.set-reps');
  const durationInput=currentSet?.querySelector('.set-duration');
  const rpeInput=currentSet?.querySelector('.set-rpe');
  const displayWeight=weightInput?.value===''?null:Number(weightInput?.value);
  const exerciseSummaries=rows.slice(0,12).map(row=>{
   const sets=setRows(row);return {name:row.querySelector('.ex-name')?.value.trim()||'Exercise',completedSets:sets.filter(setComplete).length,totalSets:sets.length};
  });
  // Checked boxes are unsaved draft indicators, not performance confirmation.
  // Read entered display units only; storage conversion belongs to the logger.
  const entered=(set,selector)=>{
   const value=set.querySelector(selector)?.value;
   if(value==null||value.trim()==='')return null;
   const n=Number(value);return Number.isFinite(n)?n:null;
  };
  const checkedSets=[];
  for(const row of rows){
   const name=row.querySelector('.ex-name')?.value.trim()||'Exercise',sets=setRows(row);
   for(let i=0;i<sets.length;i++){
    if(!setComplete(sets[i]))continue;
    checkedSets.push({
     exerciseName:name,index:i,count:sets.length,displayWeight:entered(sets[i],'.set-weight'),
     displayUnit:displayUnit(),reps:entered(sets[i],'.set-reps'),
     durationSeconds:entered(sets[i],'.set-duration'),rpe:entered(sets[i],'.set-rpe')
    });
   }
  }
  const meta=cockpit&&!cockpit.hidden?cockpit.querySelector('.training-cockpit-title'):null;
  return {
   active:true,
   date:document.getElementById('wo-date')?.value||null,
   name:meta?.querySelector('b')?.textContent?.trim()||document.getElementById('session-goal')?.value.trim()||'Workout',
   position:meta?.querySelector('small')?.textContent?.trim()||null,
   currentExercise:currentRow?{
    name:currentRow.querySelector('.ex-name')?.value.trim()||'Exercise',index:currentIndex,count:rows.length,
    set:currentSet?{index:setIndex,count,reps:repsInput?.value===''?null:Number(repsInput?.value),durationSeconds:durationInput?.value===''?null:Number(durationInput?.value),weightKg:displayWeight==null?null:toKg(displayWeight),displayWeight,displayUnit:displayUnit(),rpe:rpeInput?.value===''?null:Number(rpeInput?.value),completed:setComplete(currentSet),target,previous}:null
   }:null,
   exercises:exerciseSummaries,
   lastCheckedSet:checkedSets.length?checkedSets[checkedSets.length-1]:null,
   checkedStrengthSets:checkedSets.length,
   missingRpeSets:checkedSets.filter(set=>set.rpe==null||set.rpe<1||set.rpe>10).length
  };
 }
 function companionContext(){
  const live=Core()?.buildContext({surface:surface(),workout:currentWorkout(),rest:window.LoadnoteRestTimer?.snapshot?.()||null});
  return {...(live||{version:1,surface:surface(),liveWorkout:null,restTimer:{active:false}}),starterPlanId:window.LoadnoteBeginnerProgramUI?.selectedId?.()||null,starterDateOffsetMinutes:window.LoadnoteBeginnerProgramUI?.dateOptions?.().timezoneOffsetMinutes||0};
 }
 function coachContext(){
  let base={version:'0.6',unit:displayUnit(),units:{storageWeight:'kg',displayWeight:displayUnit()}};
  try{if(typeof buildCoachContext==='function')base=buildCoachContext()||base;}catch{}
  return {...base,companion:companionContext()};
 }
 function style(){
  if(document.getElementById('coach-companion-style'))return;
  const el=document.createElement('style');el.id='coach-companion-style';el.textContent=`
  #coach-companion-launcher{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:calc(76px + env(safe-area-inset-bottom));z-index:58;border:0;border-radius:999px;padding:11px 15px;background:#312e81;color:#fff;font:700 14px/1 system-ui;box-shadow:0 10px 28px rgba(15,23,42,.22);cursor:pointer}
  #coach-companion-launcher[data-live="true"]::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:#34d399;margin-right:7px}
  #coach-companion-backdrop{position:fixed;inset:0;z-index:59;border:0;padding:0;background:rgba(15,23,42,.14);cursor:default}
  #coach-companion-panel{position:fixed;z-index:60;right:max(12px,env(safe-area-inset-right));bottom:calc(72px + env(safe-area-inset-bottom));width:min(390px,calc(100vw - 24px));max-height:min(680px,calc(100vh - 100px));max-height:min(680px,calc(100dvh - 100px));background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:18px;box-shadow:0 24px 60px rgba(15,23,42,.28);overflow:hidden}
  #coach-companion-panel:not([hidden]){display:flex;flex-direction:column}
  #coach-companion-panel[hidden],#coach-companion-panel [hidden]{display:none!important}
  body.dark #coach-companion-panel{background:#0f172a;color:#e2e8f0;border-color:#334155}
  .cc-head{display:flex;flex:0 0 auto;justify-content:space-between;align-items:flex-start;gap:12px;padding:10px 10px 8px 14px;border-bottom:1px solid #e2e8f0;background:#fff}.cc-head b{display:block}.cc-head small{display:block;color:#64748b;margin-top:3px}.cc-close{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;border:0;border-radius:999px;background:transparent;font-size:24px;line-height:1;cursor:pointer;color:inherit}
  .cc-context{display:flex;flex:0 0 auto;gap:6px;flex-wrap:wrap;padding:9px 14px;border-bottom:1px solid #e2e8f0}.cc-chip{font-size:11px;padding:4px 7px;border-radius:999px;background:#eef2ff;color:#3730a3}.cc-chip.live{background:#ecfdf5;color:#047857}
  .cc-messages{height:auto;min-height:120px;flex:1 1 300px;overflow:auto;overscroll-behavior:contain;padding:12px 14px;display:flex;flex-direction:column;gap:9px}.cc-msg{max-width:88%;padding:9px 11px;border-radius:13px;background:#f1f5f9;color:#0f172a;font-size:13px;line-height:1.4}.cc-msg.user{align-self:flex-end;background:#312e81;color:#fff}.cc-msg small{display:block;margin-top:5px;color:#64748b}.cc-msg.user small{color:#c7d2fe}
  .cc-msg:has(.cc-clarity){max-width:96%}.cc-clarity p{margin:3px 0 9px}.cc-clarity b{font-size:12px}.cc-clarity details{border-top:1px solid #cbd5e1;padding-top:7px}.cc-clarity details p{white-space:pre-wrap;overflow-wrap:anywhere}.cc-clarity summary{cursor:pointer;font-weight:700}
  .cc-quick{display:flex;flex:0 0 auto;gap:6px;overflow:auto;padding:0 14px 10px}.cc-quick button{white-space:nowrap;border:1px solid #cbd5e1;background:transparent;border-radius:999px;padding:6px 9px;font-size:11px;color:inherit}
  .cc-form{display:flex;flex:0 0 auto;gap:7px;padding:10px 14px 12px;border-top:1px solid #e2e8f0}.cc-form input{min-width:0;flex:1;border:1px solid #cbd5e1;border-radius:10px;padding:9px 10px;background:transparent;color:inherit}.cc-form button{border:0;border-radius:10px;background:#312e81;color:white;padding:9px 12px;font-weight:700}.cc-foot{display:flex;flex-wrap:wrap;gap:6px;flex:0 0 auto;justify-content:space-between;align-items:center;padding:0 14px 12px;font-size:11px;color:#64748b}.cc-foot button{border:0;background:transparent;color:#4f46e5;font-weight:700;cursor:pointer}
  .cc-evidence{margin-top:9px;border-top:1px solid #cbd5e1;padding-top:7px;font-size:12px}.cc-evidence summary{cursor:pointer;font-weight:700}.cc-evidence article{margin-top:8px;padding:8px;border:1px solid #cbd5e1;border-radius:9px;overflow-wrap:anywhere}.cc-evidence article b{display:block}.cc-evidence article p{margin:4px 0;white-space:pre-wrap}.cc-evidence article small{display:block;margin-top:4px}.cc-evidence-status{display:inline-block;font-size:11px;margin-top:3px;opacity:.85}
  body.dark .cc-evidence,body.dark .cc-evidence article{border-color:#475569}
  body.dark .cc-head{background:#0f172a;border-color:#334155}body.dark .cc-head small{color:#94a3b8}body.dark .cc-close:hover{background:#1e293b}
  body.dark .cc-context,body.dark .cc-form{border-color:#334155}body.dark .cc-chip{background:#312e81;color:#e0e7ff}body.dark .cc-chip.live{background:#064e3b;color:#d1fae5}
  body.dark .cc-msg{background:#1e293b;color:#e2e8f0}body.dark .cc-msg small{color:#94a3b8}body.dark .cc-msg.user{background:#3730a3;color:#fff}body.dark .cc-msg.user small{color:#c7d2fe}
  body.dark .cc-quick button{border-color:#475569}body.dark .cc-form input{border-color:#475569;background:#0b1220;color:#f8fafc}body.dark .cc-form input::placeholder{color:#94a3b8}body.dark .cc-foot{color:#94a3b8}body.dark .cc-foot button{color:#818cf8}
  @media(max-width:640px){#coach-companion-launcher{bottom:calc(78px + env(safe-area-inset-bottom))}body.gym-floor-dock-visible #coach-companion-launcher{bottom:calc(166px + env(safe-area-inset-bottom))}#coach-companion-panel{left:8px;right:8px;bottom:calc(72px + env(safe-area-inset-bottom));width:auto;max-height:calc(100vh - 88px);max-height:calc(100dvh - 88px);border-radius:16px}.cc-messages{height:auto;min-height:96px;flex:1 1 auto}body.gym-floor-dock-visible #coach-companion-panel{bottom:calc(152px + env(safe-area-inset-bottom));max-height:calc(100vh - 168px);max-height:calc(100dvh - 168px)}}`;
  document.head.appendChild(el);
 }
 function ensure(){
  if(document.getElementById('coach-companion-launcher'))return;
  style();
  const launcher=document.createElement('button');launcher.id='coach-companion-launcher';launcher.type='button';launcher.textContent='Coach';launcher.setAttribute('aria-controls','coach-companion-panel');launcher.setAttribute('aria-expanded','false');launcher.addEventListener('click',toggle);document.body.appendChild(launcher);
  const backdrop=document.createElement('button');backdrop.id='coach-companion-backdrop';backdrop.type='button';backdrop.hidden=true;backdrop.tabIndex=-1;backdrop.setAttribute('aria-label','Close Coach Companion');backdrop.addEventListener('click',close);document.body.appendChild(backdrop);
  const panel=document.createElement('aside');panel.id='coach-companion-panel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Coach Companion');panel.setAttribute('aria-modal','true');panel.innerHTML=`<div class="cc-head"><div><b>Coach Companion</b><small id="cc-status">Available anywhere in Loadnote</small></div><button class="cc-close" type="button" aria-label="Close Coach Companion">×</button></div><div class="cc-context" id="cc-context"></div><div class="cc-messages" id="cc-messages" aria-live="polite"></div><div class="cc-quick" id="cc-quick"></div><form class="cc-form" id="cc-form"><input id="cc-input" autocomplete="off" placeholder="Ask about training or app help…" aria-label="Message Coach Companion"><button type="submit">Send</button></form><div class="cc-foot"><button type="button" id="cc-full">Open Coach</button><details id="cc-options" class="coach-options"><summary>Coach options</summary><div id="cc-options-body"></div></details></div>`;
  panel.querySelector('.cc-close').addEventListener('click',close);
  // Keep keyboard geometry stable through a press. Sending or closing must
  // not move the button out from under the finger between down and click.
  panel.addEventListener('pointerdown',event=>{
   if(event.target.closest?.('.cc-close,#cc-form button')&&document.activeElement===panel.querySelector('#cc-input')&&document.body.classList.contains('coach-keyboard-open'))event.preventDefault();
  });
  panel.querySelector('#cc-form').addEventListener('submit',event=>{event.preventDefault();const input=panel.querySelector('#cc-input');const text=input.value.trim();if(!text||asking)return;input.value='';void serialAsk(text);});
  panel.querySelector('#cc-full').addEventListener('click',()=>{close();document.querySelector('#sp-record-dialog[open]')?.close();try{showTab('coach');showSubTab('coach','co-chat');}catch{}});
  const aiButton=document.createElement('button');aiButton.type='button';aiButton.id='cc-local-ai';aiButton.textContent='Local AI · developer';aiButton.hidden=new URLSearchParams(location.search).get('developer')!=='1';aiButton.onclick=()=>{close();window.LoadnoteCoachingLibraryUI?.open({localAI:true});};panel.querySelector('#cc-options-body').append(aiButton);
  const researchButton=document.createElement('button');researchButton.type='button';researchButton.id='cc-research';researchButton.textContent='Research & saved sources';researchButton.onclick=()=>{close();window.LoadnoteCoachResearchUI?.open({returnToCoach:'quick'});};panel.querySelector('#cc-options-body').append(researchButton);
  const memoryButton=document.createElement('button');memoryButton.type='button';memoryButton.id='cc-memory';memoryButton.textContent='Things Coach remembers';memoryButton.style.minHeight='44px';memoryButton.onclick=()=>{close();window.LoadnoteCoachMemoryUI?.open();};panel.querySelector('#cc-options-body').append(memoryButton);
  const communicationButton=document.createElement('button');communicationButton.type='button';communicationButton.id='cc-communication';communicationButton.textContent='Reply preferences';communicationButton.style.minHeight='44px';communicationButton.onclick=()=>{close();window.LoadnoteCoachConversationPreferencesUI?.open();};panel.querySelector('#cc-options-body').append(communicationButton);
  const talkButton=document.createElement('button');talkButton.type='button';talkButton.textContent='Talk it through';talkButton.style.minHeight='44px';talkButton.onclick=()=>serialAsk('Let’s talk it through');panel.querySelector('#cc-options-body').append(talkButton);
  const onlineButton=document.createElement('button');onlineButton.type='button';onlineButton.id='cc-online-conversation';onlineButton.style.minHeight='44px';onlineButton.onclick=toggleOnlineConversation;panel.querySelector('#cc-options-body').append(onlineButton);
  document.body.appendChild(panel);
  updateConversationMode();
  append('What would help today? Ask about your training, research a topic, or talk something through. Training changes need your review.','assistant');
  refresh();
  document.addEventListener('input',queueRefresh,true);document.addEventListener('change',queueRefresh,true);document.addEventListener('click',queueRefresh,true);
  document.addEventListener('keydown',event=>{
   if(panel.hidden)return;
   if(event.key==='Escape'){event.preventDefault();close();return;}
   if(event.key!=='Tab')return;
   const nativeDialog=event.target.closest?.('dialog[open]');
   if(nativeDialog&&!nativeDialog.contains(panel))return;
   const stops=[...panel.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],summary,[tabindex]')].filter(el=>{
    if(el.tabIndex<0||!el.getClientRects().length||getComputedStyle(el).visibility==='hidden'||el.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
    // Closed details descendants can still report layout rectangles in some
    // browsers. Only the summary is an eligible focus target there.
    for(let p=el.parentElement;p&&p!==panel;p=p.parentElement){
     if(p.tagName==='DETAILS'&&!p.open&&!p.querySelector(':scope > summary')?.contains(el))return false;
    }
    return true;
   });
   if(!stops.length)return;
   const index=stops.indexOf(document.activeElement),next=index<0?(event.shiftKey?stops.length-1:0):(index+(event.shiftKey?-1:1)+stops.length)%stops.length;
   event.preventDefault();stops[next].focus();
  });
 }
  function append(text,role='assistant',meta=''){
  const host=document.getElementById('cc-messages');if(!host)return;
  const row=document.createElement('div');row.className='cc-msg '+(role==='user'?'user':'assistant');row.textContent=String(text||'');
  if(meta){const small=document.createElement('small');small.textContent=meta;row.appendChild(small);}
  host.appendChild(row);host.scrollTop=host.scrollHeight;
  const full=document.getElementById('chat-messages');if(full){row.fullView=row.cloneNode(true);full.append(row.fullView);full.scrollTop=full.scrollHeight;}
  return row;
 }
 function attachReply(message,reply,question){
  for(const host of [message,message?.fullView]){
   if(host&&(reply?.exactLoggedVolume||reply?.intent?.topic==='training-conversation'))host.style.whiteSpace='pre-line';
   if(host&&reply?.clarity&&reply?.readOnly!==false){
    const c=reply.clarity;if(['happened','meaning','next'].every(key=>typeof c[key]==='string'&&c[key].trim())){
     host.replaceChildren();const box=document.createElement('div');box.className='cc-clarity';
     for(const [label,key] of [['What happened','happened'],['What it means','meaning'],['Your next action','next']]){const heading=document.createElement('b');heading.textContent=label;const p=document.createElement('p');p.textContent=c[key];box.append(heading,p);}
     const detail=document.createElement('details'),summary=document.createElement('summary'),explanation=document.createElement('p');summary.textContent='Evidence and limitations';explanation.textContent=String(reply.text||'');detail.append(summary,explanation);box.append(detail);host.append(box);
     const source=document.createElement('small');source.textContent=reply.source||'Built-in Coach';host.append(source);
    }
   }
   // Read-only, bounded evidence cards stay collapsed on a gym floor.
   // All content is inserted as text, never parsed from model output or HTML.
   if(host&&reply?.readOnly!==false&&Array.isArray(reply?.evidenceCards)&&reply.evidenceCards.length){
    const details=document.createElement('details');details.className='cc-evidence';
    const summary=document.createElement('summary');summary.textContent='Evidence at a glance';details.append(summary);
    for(const card of reply.evidenceCards.slice(0,3)){
     if(!card||!card.title||!['observed','limited','unavailable'].includes(card.status))continue;
     const article=document.createElement('article'),heading=document.createElement('b'),status=document.createElement('span'),observed=document.createElement('p'),limitation=document.createElement('p'),source=document.createElement('small');
     heading.textContent=String(card.title).slice(0,100);status.className='cc-evidence-status';status.textContent=card.status==='observed'?'Recorded evidence':card.status==='limited'?'Limited evidence':'Unavailable';
     observed.textContent=String(card.observed||'').slice(0,280);limitation.textContent=String(card.limitation||'').slice(0,280);
     source.textContent=String(card.source||'').slice(0,150);
     article.append(heading,status,observed,limitation,source);details.append(article);
    }
    if(details.querySelector('article'))host.append(details);
   }
   window.LoadnoteSmartCoachUI?.attach?.(host,reply,q=>void serialAsk(q));window.LoadnoteCoachingLibraryUI?.attach?.(host,reply);
   // Include appended actions in the final scroll. Otherwise WebKit can move
   // a clipped button while focusing it between the press and release.
   if(host?.parentElement)host.parentElement.scrollTop=host.parentElement.scrollHeight;
  }
  window.LoadnoteCoachResearchUI?.attach(message,question);
 }
 function quickButtons(context){
  const items=context.sportWorkout?['Why this drill?','What is the stop protocol?','Weekly coaching review']:context.liveWorkout?.active?['What’s next?','Why this set?','Review my last checked set',...(context.liveWorkout.checkedStrengthSets>0?['Compare my checked set to last time']:[]),'Any RPE missing?','How did I do last time?']:(window.LoadnoteBeginnerTrainingUI?.questions?.()||['Build a program','Create a workout for today','How did this week go?','App help']);
  if(!context.sportWorkout&&!context.liveWorkout?.active&&!window.LoadnoteBeginnerTrainingUI?.questions?.()){
   const focus=window.LoadnoteTodayTrainingUI?.personalFocus?.();
   if(focus&&focus.kind!=='start')items.splice(1,1,focus.question);
  }
  if(context.restTimer?.active)items.unshift('How much rest is left?');
  return items;
 }
 function syncLauncherPosition(){
  const launcher=document.getElementById('coach-companion-launcher'),dock=document.getElementById('gym-floor-dock');
  if(!launcher)return;
  launcher.style.bottom='';
  const homeBar=surface()==='home'?document.getElementById('home-quick-actions'):null;
  const training=surface()==='train'&&!document.body.classList.contains('train-launch-mode');
  let slot=document.getElementById('workout-coach-access');
  if(homeBar){if(launcher.parentElement!==homeBar)homeBar.prepend(launcher);}
  else if(training){
   const rows=document.getElementById('exercise-rows');
   if(!slot&&rows){slot=document.createElement('div');slot.id='workout-coach-access';rows.before(slot);}
   const inDock=window.matchMedia('(max-width: 640px)').matches&&document.body.classList.contains('gym-floor-dock-visible')&&dock;
   const destination=inDock?dock:slot;
   if(destination&&launcher.parentElement!==destination)destination.append(launcher);
  }else if(launcher.parentElement!==document.body)document.body.append(launcher);
  launcher.classList.toggle('coach-workout-access',training);
  launcher.classList.toggle('coach-home-access',!!homeBar);
  if(slot)slot.hidden=!training||launcher.parentElement!==slot;
  if(homeBar||training||!dock||!window.matchMedia('(max-width: 640px)').matches)return;
  const button=launcher.getBoundingClientRect(),controls=dock.getBoundingClientRect();
  if(controls.height&&controls.top<button.bottom&&controls.bottom>button.top&&controls.left<button.right&&controls.right>button.left){
   launcher.style.bottom=(window.innerHeight-controls.top+12)+'px';
  }
 }
 function refresh(){ensureMemoryScope();
  const context=companionContext(),launcher=document.getElementById('coach-companion-launcher'),host=document.getElementById('cc-context'),status=document.getElementById('cc-status'),quick=document.getElementById('cc-quick');
  if(!launcher||!host)return;
  launcher.hidden=['coach','profile'].includes(context.surface);
  launcher.dataset.live=context.liveWorkout?.active||context.sportWorkout?'true':'false';
  syncLauncherPosition();
  const current=Core()?.currentSetSummary(context);
  status.textContent=context.coaching?.currentTask?.name||current||('Viewing '+context.surface);
  const chips=[`<span class="cc-chip">${esc(context.surface)}</span>`];
  const ai=window.LoadnoteLocalCoachAI?.snapshot();if(ai?.conversationConsent)chips.push('<span class="cc-chip">Local AI '+esc(ai.status)+'</span>');
  if(context.sportWorkout)chips.push('<span class="cc-chip live">Sport session active</span>');
  if(context.liveWorkout?.active)chips.push('<span class="cc-chip live">Workout active</span>');
  if(context.restTimer?.active)chips.push(`<span class="cc-chip">Rest ${esc(context.restTimer.remainingSeconds)}s${context.restTimer.paused?' paused':''}</span>`);
  const chipHtml=chips.join('');
  if(host.innerHTML!==chipHtml)host.innerHTML=chipHtml;
  // Live rest/context polling must not detach a focused or pressed question.
  // Replace controls only when the available questions actually change.
  const questions=[...quickButtons(context),'Give me encouragement'],key=JSON.stringify(questions);
  const starter=questions.includes('How do I get started?');
  const emptyChat=starter&&!document.getElementById('chat-messages')?.querySelector('.cc-msg.user');
  document.getElementById('chat-messages')?.closest('.coach-chat-card')?.classList.toggle('coach-starting-conversation',emptyChat);
  document.getElementById('coach-question-hint')?.toggleAttribute('hidden',!starter);
  if(quick.dataset.questions!==key){
   quick.dataset.questions=key;
   quick.innerHTML=questions.map(text=>`<button type="button" data-cc-q="${esc(text)}">${esc(text)}</button>`).join('');
   quick.querySelectorAll('[data-cc-q]').forEach(button=>button.addEventListener('click',()=>void serialAsk(button.dataset.ccQ)));
  }
  window.LoadnoteCoachWorkspaceUI?.refresh(questions);
 }
 function queueRefresh(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refresh();});}
 function execute(command){
  const timer=window.LoadnoteRestTimer;if(!timer)return 'Rest timer controls are unavailable on this screen.';
  const snap=timer.snapshot?.()||{active:false,paused:false};
  if(command.kind==='rest_start'){timer.start?.(command.args.seconds);return 'Rest timer started for '+command.args.seconds+' seconds.';}
  if(command.kind==='rest_pause'){if(!snap.active)return 'No rest timer is running.';if(snap.paused)return 'Rest timer is already paused.';timer.pause?.();return 'Rest timer paused.';}
  if(command.kind==='rest_resume'){if(!snap.active)return 'No rest timer is running.';if(!snap.paused)return 'Rest timer is already running.';timer.pause?.();return 'Rest timer resumed.';}
  if(command.kind==='rest_add_30'){if(!snap.active)return 'No rest timer is running.';timer.add?.();return 'Added 30 seconds to your rest.';}
  if(command.kind==='rest_stop'){if(!snap.active)return 'No rest timer is running.';timer.stop?.();return 'Rest timer stopped.';}
  return 'That action is not available yet.';
 }
 const draftName=row=>row.querySelector('.ex-name')?.value.trim()||'';
 const nameKey=value=>String(value||'').trim().toLowerCase().replace(/\s+/g,' ');
 function workoutMode(){
  if(typeof workoutEdit!=='undefined'&&workoutEdit)return 'saved-edit';
  if((typeof pendingPrescription!=='undefined'&&pendingPrescription)||(typeof pendingScheduledSession!=='undefined'&&pendingScheduledSession)||(typeof pendingProgramSession!=='undefined'&&pendingProgramSession))return 'linked-plan';
  return 'free-draft';
 }
 const workoutDate=()=>document.getElementById('wo-date')?.value||'';
 const draftFields='.set-weight,.set-reps,.set-duration,.set-rpe';
 function populated(row){
  return setRows(row).some(s=>setComplete(s)||[...s.querySelectorAll(draftFields)].some(i=>i.value!==''||i.validity?.badInput));
 }
 function draftMatches(rows,name){
  if(!name||/^(?:the )?current (?:exercise|lift)$|^(?:this exercise|this lift)$/i.test(name)){
   const current=document.querySelector('#exercise-rows .logger-active-set')?.closest('#exercise-rows > div');
   return current&&rows.includes(current)?[current]:rows.length===1?rows:[];
  }
  const key=nameKey(name),exact=rows.filter(r=>nameKey(draftName(r))===key);
  if(exact.length)return exact;
  const matches=(data.exerciseCatalog||[]).filter(e=>[e.name,...(e.aliases||[])].some(n=>nameKey(n)===key));
  if(matches.length!==1)return [];
  return rows.filter(r=>nameKey(draftName(r))===nameKey(matches[0].name));
 }
 function clearDraftSwap(){
  if(!pendingDraftSwap)return;
  for(const b of pendingDraftSwap.buttons)b.disabled=true;
  pendingDraftSwap=null;
 }
 function confirmDraftSwap(ticket){
  ensureMemoryScope();
  if(pendingDraftSwap!==ticket)return;
  clearDraftSwap();
  const {row,from,to,date}=ticket,rows=strengthRows();
  if(window.loggerSaving||date!==workoutDate()||!rows.includes(row)||draftName(row)!==from||populated(row)||workoutMode()!=='free-draft'){
   append('The draft changed or now contains entered sets. I didn’t swap anything.','assistant','Coach · on-device');return;
  }
  const dest=(data.exerciseCatalog||[]).filter(e=>nameKey(e.name)===nameKey(to));
  if(dest.length!==1||rows.some(r=>r!==row&&nameKey(draftName(r))===nameKey(to))){
   append('The replacement no longer matches one available exercise. I didn’t swap anything.','assistant','Coach · on-device');return;
  }
  // Do not dispatch the exercise input's change event: it would auto-fill
  // historical weights, which is not authorized by an exercise-only swap.
  row.querySelector('.ex-name').value=to;
  const note=row.querySelector('.ex-note');if(note)note.value=data.exerciseNotes?.[to]||'';
  if(typeof saveLoggerDraft==='function')saveLoggerDraft();
  const unsaved=window.LoadnoteDraftSaveHealth==='failed';
  append('Swapped '+from+' for '+to+' in this draft. No weights were copied, and no saved workout or program changed.'+(unsaved?' The draft could not be saved on this device; keep Train open and retry.':''),'assistant','Coach · on-device');
  refresh();
 }
 function handleDraftRequest(request){
  const rows=strengthRows().filter(row=>draftName(row));
  const say=text=>{const m=append(text,'assistant','Coach · on-device workout draft');for(const host of [m,m?.fullView])if(host)host.style.whiteSpace='pre-line';return text;};
  if(!rows.length)return say('Open or resume a strength workout in Train first. I can only read the open draft here.');
  if(request.kind==='audit'){
   let chosen=request.exercise?draftMatches(rows,request.exercise):rows;
   if(chosen.length!==1&&request.exercise)return say('I couldn’t identify one open row for '+request.exercise+'. Use the exact name shown in Train. No entries were changed.');
   const read=(set,selector)=>{
    const input=set.querySelector(selector);
    return input?.validity?.badInput?NaN:!input||input.value===''?null:Number(input.value);
   };
   const output=[];let count=0,omitted=0;
   for(const row of chosen)for(const [i,set] of setRows(row).entries()){
    if(count>=14){omitted++;continue;}
    const duration=row.dataset.trackBy==='duration';
    output.push(draftName(row)+' · set '+(i+1)+': '+window.LoadnoteCoachSetReview.describeDraftSet({
     duration,amount:read(set,duration?'.set-duration':'.set-reps'),weight:read(set,'.set-weight'),
     rpe:read(set,'.set-rpe'),done:setComplete(set)
    },displayUnit()));
    count++;
   }
   return say('Entered numbers in the open draft ('+workoutDate()+'):\n'+(output.join('\n')||'No set rows.')+
    (omitted?'\n'+omitted+' more rows; ask for one exercise at a time.':'')+
    '\nThis checks what’s entered, not whether you performed it or whether the load is right. A blank RPE is okay if you don’t know it. Nothing changed.');
  }
  if(workoutMode()!=='free-draft')return say('I can’t swap a row while editing saved history or a linked workout. Use Train’s exercise controls to review the change; nothing was changed here.');
  const found=draftMatches(rows,request.exercise);
  if(found.length!==1)return say('Name one exercise row exactly as it appears in Train. I won’t guess which one to swap.');
  const row=found[0],from=draftName(row);
  if(populated(row))return say(from+' already has entered or checked sets. I won’t relabel that work. Add the replacement as a separate exercise in Train.');
  const key=nameKey(request.replacement);
  const dest=(data.exerciseCatalog||[]).filter(e=>[e.name,...(e.aliases||[])].some(n=>nameKey(n)===key));
  if(dest.length!==1)return say('I couldn’t match '+request.replacement+' to one exercise in your catalog. Use its exact name or add it in Train first.');
  if(rows.some(r=>nameKey(draftName(r))===nameKey(dest[0].name)))return say(dest[0].name+' is already in this draft. No exercise was swapped.');
  const to=dest[0].name,text='Swap '+from+' for '+to+' in this draft? The set rows will stay blank; no saved workout or program will change.';
  const message=append(text,'assistant','Coach · swap preview');
  const ticket={row,from,to,date:workoutDate(),buttons:[]};pendingDraftSwap=ticket;
  for(const host of [message,message?.fullView]){
   if(!host)continue;
   const actions=document.createElement('div');actions.className='cc-quick';
   for(const [label,fn] of [['Confirm swap',()=>confirmDraftSwap(ticket)],['Cancel',()=>{if(pendingDraftSwap!==ticket)return;clearDraftSwap();append('Swap canceled. Nothing changed.');}]]){
    const button=document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',fn);actions.append(button);ticket.buttons.push(button);
   }
   host.append(actions);host.parentElement.scrollTop=host.parentElement.scrollHeight;
  }
  return text;
 }
 function stripHtml(value){const tmp=document.createElement('div');tmp.innerHTML=String(value||'');return tmp.textContent||tmp.innerText||'';}
 function formatOnline(snapshot){
  if(!snapshot)return 'I could not build a coaching response.';
  let text=String(snapshot.summary||'Coach response ready.').trim();
  const rec=snapshot.recommendation||{};
  if(rec.action&&rec.action!=='none'&&rec.reason)text+=' '+String(rec.reason).trim();
  return text;
 }
 async function ask(text){
  ensure();ensureMemoryScope();const generation=conversationGeneration;
  const stillCurrent=()=>{ensureMemoryScope();return generation===conversationGeneration;};
  clearDraftSwap();
  append(text,'user');
  const safety=window.LoadnoteCoachSupport?.kind(text);
  let userTurnDate=null;
  const draftRequest=!['health','urgent-support'].includes(safety)?window.LoadnoteCoachSetReview?.draftRequest(text):null;
  const rememberLocalAction=reply=>{history.push({role:'user',content:text.slice(0,500)},{role:'assistant',content:String(reply||'').slice(0,2000)});if(history.length>24)history.splice(0,history.length-24);return reply;};
  if(draftRequest)return rememberLocalAction(handleDraftRequest(draftRequest));
  // App navigation is local and read-only, even if optional AI chat is on.
  const appHelp=['health','urgent-support'].includes(safety)?null:window.LoadnoteCoachAppHelp?.answer(text);
  if(appHelp){
   append(appHelp,'assistant','Loadnote app help · offline');
   history.push({role:'user',content:text},{role:'assistant',content:appHelp});
   if(history.length>24)history.splice(0,history.length-24);
   refresh();return appHelp;
  }
  const live=companionContext(),command=['health','urgent-support'].includes(safety)?null:Core()?.classifyCommand(text);
  if(command){const reply=execute(command);append(reply,'assistant','Local companion action');refresh();return rememberLocalAction(reply);}
  let local=null;try{
   const clock=new Date(),dayEnd=new Date(clock.getFullYear(),clock.getMonth(),clock.getDate()+1);dayEnd.setMilliseconds(-1);
   userTurnDate=localDateKey(clock);
   local=window.LoadnoteCoachConversation?.answer(data,text,{asOf:userTurnDate,now:clock.toISOString(),dayEnd:dayEnd.toISOString(),unit:currentUnit(),history,live,intelligence:live.intelligence,hasDraft:window.LoadnoteTodayTrainingUI?.hasDraft?.(),preferences:window.LoadnoteCoachConversationPreferencesUI?.current(),memory:window.LoadnoteCoachMemoryUI?.current()});}catch{}
  const ai=window.LoadnoteLocalCoachAI,localMode=ai?.snapshot().conversationConsent===true;
  let toolReply=false;
  if(!local&&localMode&&ai?.snapshot().status==='ready'&&!safety){
   try{const selected=await ai.route?.(text);if(!stillCurrent())return null;
    const reply=window.LoadnoteLocalCoachTools?.execute(selected,data,text,{asOf:today(),unit:currentUnit(),history,live,intelligence:live.intelligence});if(reply){local=reply;toolReply=true;}}catch{}
  }
  let modelUnavailable=false;
  // An optional on-device model must never prevent a deterministic reply.
  // Keep local conversation consent selected during a model failure.
  if(localMode&&!toolReply&&!local?.exactLoggedVolume&&!local?.personalNextStep&&!local?.planning&&!local?.applicationReview&&local?.source!=='Shared coaching · approved memories'&&!local?.liveDraftReview&&!local?.liveSavedHistoryBridge&&ai.eligible?.(text,local,history)!==false){
   try{
    const resolved=window.LoadnoteCoachingLibrary?.query(text,history)||text,cards=window.LoadnoteCoachingLibrary?.retrieve(resolved)||[];
    const context=window.LoadnoteLocalCoachContext?.build(data,{asOf:today(),live,unit:currentUnit()});
    const generated=await ai.respond(text,{context,history,cards,canonical:local});
    if(!stillCurrent())return null;
    if(generated)local={...(local||{}),readOnly:true,text:'Local AI conversation (experimental): '+generated+(local?.text?'\n\nReviewed guidance: '+local.text:''),source:'Local AI · on-device conversation'};
    else modelUnavailable=true;
   }catch{modelUnavailable=true;}
  }else if(!localMode&&!local?.referenceMatches&&!local?.applicationReview&&local?.knowledgeIds?.length&&ai?.snapshot().status==='ready'){
   try{
    const cards=window.LoadnoteCoachingLibrary.retrieve(local.intent.referenceQuestion),generated=await ai.explain(local.intent.referenceQuestion,cards);
    if(!stillCurrent())return null;
    if(generated)local={...local,text:'Local AI explanation (experimental; check the references): '+generated+'\n\nReviewed guidance: '+local.text};
    else modelUnavailable=true;
   }catch{modelUnavailable=true;}
  }
  const offline=local?.text||Core()?.offlineReply(live,text);
  // Exact logged and corrected-lift evidence must not be replaced by an online
  // model answer, even when an authenticated session is available.
  const authoritative=local?.readOnly===true&&!(onlineConversation&&local?.openDialogue);
  const client=authoritative||localMode||!onlineConversation?null:Client();
  let signedIn=false;try{signedIn=!!client&&await client.ensureSignedIn();}catch{}
  if(!stillCurrent())return null;
  if(!signedIn){
   let reply=offline;
   if(!reply)try{if(typeof getChatResponse==='function')reply=stripHtml(getChatResponse(text,history));}catch{}
   reply=reply||(localMode?'The local model could not provide a validated reply. I can still help with recorded training evidence and reviewed programming. Which movement or goal should we discuss?':window.Capacitor?.isNativePlatform?.()?'I can answer live workout questions offline. Online Coach is unavailable in this native beta.':'I can explain training or help you talk something through offline. For broader conversation, select Online chat if it is available.');
   const message=append(reply,'assistant',modelUnavailable?'Built-in coaching · local AI unavailable':(local?.source||(localMode?'Built-in coaching · local AI fallback':'Built-in companion')));attachReply(message,local,text);history.push({role:'user',content:text.slice(0,500),localDate:userTurnDate},{role:'assistant',content:reply.slice(0,2000),...(local?.planning?{planning:local.planning}:{})});if(history.length>24)history.splice(0,history.length-24);refresh();return reply;
  }
  try{
   const snapshot=await client.ask({question:text,context:onlineConversation?{version:'5.6.0',unit:currentUnit()}:coachContext(),history:onlineConversation?onlineHistory.slice(-8):history.slice(-8)});
   if(!stillCurrent())return null;
   const reply=formatOnline(snapshot);if(onlineConversation){onlineHistory.push({role:'user',content:text.slice(0,500)},{role:'assistant',content:reply.slice(0,2000)});if(onlineHistory.length>8)onlineHistory.splice(0,onlineHistory.length-8);}append(reply,'assistant',onlineConversation?'Online conversation':live.liveWorkout?.active?'Live workout context':'Loadnote training context');
   if(typeof renderCoachSnapshot==='function')renderCoachSnapshot(snapshot);
   history.push({role:'user',content:text},{role:'assistant',content:reply});if(history.length>24)history.splice(0,history.length-24);refresh();return reply;
  }catch(error){
   if(!stillCurrent())return null;
   let reply=offline;try{if(!reply&&typeof getChatResponse==='function')reply=stripHtml(getChatResponse(text,history));}catch{}
   reply='Online Coach unavailable. '+(reply||'Your workout logger and deterministic Decisions remain available.');const message=append(reply,'assistant','Local fallback · '+(local?.source||'Built-in Coach'));
   // An online error must not discard reviewed actions, evidence, or sources.
   attachReply(message,local,text);
   for(const host of [message,message?.fullView])if(host){
    const status=document.createElement('small');
    status.textContent='Online request failed · showing available local guidance';host.append(status);
   }
   history.push({role:'user',content:text.slice(0,500),localDate:userTurnDate},{role:'assistant',content:reply.slice(0,2000),...(local?.planning?{planning:local.planning}:{})});if(history.length>24)history.splice(0,history.length-24);refresh();return reply;
  }
 }
 function open(){ensure();showNextVisitMemory();const panel=document.getElementById('coach-companion-panel'),launcher=document.getElementById('coach-companion-launcher'),backdrop=document.getElementById('coach-companion-backdrop');const modal=document.querySelector('#sp-record-dialog[open]');if(modal){modal.append(panel);if(backdrop)modal.append(backdrop);}panel.hidden=false;if(backdrop)backdrop.hidden=false;launcher.setAttribute('aria-expanded','true');refresh();clearInterval(refreshTimer);refreshTimer=setInterval(refresh,1000);
  // Focus the dialog without triggering the touch keyboard on phones.
  panel.querySelector('.cc-close')?.focus({preventScroll:true});
  if(window.matchMedia?.('(min-width: 769px)').matches)setTimeout(()=>{if(!panel.hidden)document.getElementById('cc-input')?.focus({preventScroll:true});},0);
 }
 function close(){const panel=document.getElementById('coach-companion-panel'),launcher=document.getElementById('coach-companion-launcher'),backdrop=document.getElementById('coach-companion-backdrop');const restore=panel&&!panel.hidden&&panel.contains(document.activeElement);if(panel){panel.hidden=true;document.body.append(panel);}if(backdrop){backdrop.hidden=true;document.body.append(backdrop);}if(launcher)launcher.setAttribute('aria-expanded','false');window.LoadnoteGymFloorUI?.viewportState();if(restore&&launcher?.getClientRects().length)launcher.focus({preventScroll:true});clearInterval(refreshTimer);refreshTimer=null;}
 function toggle(){const panel=document.getElementById('coach-companion-panel');if(!panel||panel.hidden)open();else close();}
 function init(){ensure();window.addEventListener('scroll',syncLauncherPosition,{passive:true});window.addEventListener('resize',syncLauncherPosition,{passive:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
 async function serialAsk(text){if(asking||!String(text??'').trim())return null;asking=true;const buttons=[document.querySelector('#cc-form button'),document.getElementById('chat-send-btn')];for(const b of buttons)if(b)b.disabled=true;try{return await ask(String(text).trim().slice(0,500));}finally{asking=false;for(const b of buttons)if(b)b.disabled=false;refresh();}}
 function resetConversation(){clearDraftSwap();window.LoadnoteCoachResearch?.cancel();conversationGeneration++;modeRequest++;history.length=0;onlineConversation=false;onlineHistory.length=0;updateConversationMode();document.getElementById('cc-messages')?.replaceChildren();document.getElementById('chat-messages')?.replaceChildren();append('Conversation cleared. Ask about training or choose Talk it through.');refresh();}
 function clearConversation(){if(asking)return;resetConversation();}
 function appendTranscript(text,role='assistant',meta='Voice Companion'){if(['user','assistant'].includes(role)){history.push({role,content:String(text??'').slice(0,role==='user'?500:2000)});if(history.length>24)history.splice(0,history.length-24);}return append(text,role,meta);}
 window.LoadnoteCoachCompanionUI={open,close,toggle,refresh,syncLauncherPosition,ask:serialAsk,toggleOnlineConversation,append:appendTranscript,clearConversation,history:()=>history.map(r=>({...r})),context:coachContext,liveContext:companionContext,suggestedQuestions:()=>[...quickButtons(companionContext()),'Give me encouragement']};
 window.LoadnoteCoachWorkspaceUI?.refresh();
})();
