const {test,expect}=require('playwright/test');
const {showCoachOptions}=require('./helpers/coach-options');
async function boot(page,{configured=false,authenticated=false,loginAvailable=true}={}){
 await page.route('**/api/auth/session',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({authenticated,account:authenticated?{id:'v69_synthetic_account',displayName:'Test athlete',providers:['test']}:null,authConfigured:true,loginAvailable,expiresAt:'2030-01-01T00:00:00Z',csrf:'synthetic'})}));
 await page.route('**/api/health',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({coach:{configured,authRequired:true}})}));
 await page.goto('/');await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat');});
}
async function ask(page,q){await page.locator('#chat-input').fill(q);await page.locator('#chat-send-btn').click();await expect(page.locator('#chat-send-btn')).toBeEnabled();}
test('only a configured backend with a working sign-in route offers an account action',async({page})=>{
 let posts=0;await page.route('**/api/coach',r=>{posts++;return r.abort();});await boot(page);
 await expect(page.locator('#coach-online-status')).toContainText('not configured or reachable');await expect(page.locator('#coach-account-link')).toBeHidden();
 await page.route('**/api/health',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({coach:{configured:true}})}));
 await page.evaluate(()=>LoadnoteCoachWorkspaceUI.connection({force:true}));await expect(page.locator('#coach-account-link')).toBeVisible();
 await expect(page.locator('#coach-online-status')).toContainText('Sign in from Profile');await ask(page,'Explain RPE');await expect(page.locator('#chat-messages')).toContainText('RPE');expect(posts).toBe(0);
});
test('native and private local conversation states override an online-capable server',async({page})=>{
 await boot(page,{configured:true,authenticated:true});await expect(page.locator('#coach-online-status')).toContainText('Secure online Coach available');
 const before=await page.evaluate(()=>JSON.stringify(data));
 await page.evaluate(async()=>{window.Capacitor={isNativePlatform:()=>true};await LoadnoteCoachWorkspaceUI.connection();});await expect(page.locator('#coach-online-status')).toContainText('local-only');await expect(page.locator('#coach-account-link')).toBeHidden();
 await page.evaluate(async()=>{delete window.Capacitor;window.LoadnoteLocalCoachAI={snapshot:()=>({conversationConsent:true,status:'unsupported'})};await LoadnoteCoachWorkspaceUI.connection();});await expect(page.locator('#coach-online-status')).toContainText('Local conversation selected');await expect(page.locator('#coach-online-status')).toContainText('paused');expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
});
test('late availability replies cannot overwrite newer offline capability state',async({page,context})=>{
 await boot(page,{configured:true,authenticated:true});await expect(page.locator('#coach-online-status')).toContainText('Secure online Coach available');
 await page.evaluate(()=>{window.v69Health=[];LoadnoteCoachClient.availability=()=>new Promise(resolve=>v69Health.push(resolve));window.v69Pending=LoadnoteCoachWorkspaceUI.connection();});
 await expect.poll(()=>page.evaluate(()=>v69Health.length)).toBe(1);await context.setOffline(true);await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
 await expect(page.locator('#coach-online-status')).toContainText('need a connection');await page.evaluate(async()=>{v69Health[0]({online:true});await v69Pending;});
 await expect(page.locator('#coach-online-status')).toContainText('need a connection');await expect(page.locator('#coach-account-link')).toBeHidden();
});
test('return to a past-dated lb draft preserves exact entered work and never creates history',async({page},info)=>{
 await page.setViewportSize({width:320,height:568});await boot(page);await page.evaluate(()=>document.documentElement.style.fontSize='20px');await expect(page.locator('#coach-workout-continuity')).toBeHidden();
 await page.evaluate(()=>{setUnit('lb');fillWorkoutForm([{name:'Competition Bench',type:'strength',sets:[{weight:100,reps:5,rpe:''},{weight:100,reps:5,rpe:''}]}],'',false);document.getElementById('wo-date').value='2026-11-01';document.getElementById('wo-notes').value='Synthetic draft note';openFastStartLogger({compact:true});saveLoggerDraft();});
 await page.locator('.set-weight').first().fill('225');await page.locator('.set-rpe').first().fill('8');await page.locator('.set-done-check').first().check();
 const snapshot=()=>page.evaluate(()=>({data:JSON.stringify(data),date:document.getElementById('wo-date').value,notes:document.getElementById('wo-notes').value,inputs:[...document.querySelectorAll('#exercise-rows input')].map(i=>i.type==='checkbox'?i.checked:i.value),unit:currentUnit(),intent:JSON.stringify(readSessionIntentDraft())}));const before=await snapshot();
 await page.locator('#mobile-nav [data-tab="coach"]').click();await page.locator('#panel-coach .section-tab[data-sub="co-chat"]').click();await expect(page.locator('#coach-workout-continuity')).toBeVisible();
 await expect(page.locator('#coach-context-questions')).toContainText('Why this set?');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.locator('#coach-resume-workout').click();
 await expect(page.locator('#panel-workouts')).toBeVisible();await expect(page.locator('#workout-log-card')).toBeVisible();expect(await snapshot()).toEqual(before);
 await page.screenshot({path:info.outputPath('resume-draft.png')});
});
test('cleared drafts hide the return action and both Coach views share current question choices',async({page})=>{
 await page.setViewportSize({width:390,height:664});await boot(page);await expect.poll(()=>page.locator('#coach-context-questions button').allTextContents()).toEqual(await page.evaluate(()=>LoadnoteCoachCompanionUI.suggestedQuestions()));
 await page.evaluate(()=>{fillWorkoutForm([{name:'Competition Squat',type:'strength',sets:[{weight:100,reps:3,rpe:''}]}],'',false);LoadnoteCoachCompanionUI.refresh();});await expect(page.locator('#coach-workout-continuity')).toBeVisible();
 expect(await page.locator('#chat-messages').evaluate(el=>el.getBoundingClientRect().height)).toBeLessThan(300);
 await expect(page.locator('#coach-context-questions')).toContainText('Why this set?');const same=await page.evaluate(()=>{const first=document.querySelector('#coach-context-questions button');for(let i=0;i<5;i++)LoadnoteCoachCompanionUI.refresh();return first===document.querySelector('#coach-context-questions button');});expect(same).toBe(true);
 await page.evaluate(()=>{clearWorkoutForm(true);LoadnoteCoachCompanionUI.refresh();});await expect(page.locator('#coach-workout-continuity')).toBeHidden();await expect(page.locator('#coach-context-questions')).toContainText('Build a program');
});
test('research library returns to its originating conversation without losing messages or input',async({page})=>{
 await boot(page);await ask(page,'Explain training volume');await page.locator('#chat-input').fill('My unfinished question');await showCoachOptions(page);await page.locator('#coach-research-open').click();
 await page.locator('#research-return-to-coach').click();await expect(page.locator('#panel-coach')).toBeVisible();await expect(page.locator('#chat-input')).toHaveValue('My unfinished question');await expect(page.locator('#chat-messages')).toContainText('Training volume describes');
 await page.evaluate(()=>showTab('dashboard'));await page.locator('#coach-companion-launcher').click();await page.locator('#cc-input').fill('Another unfinished question');await showCoachOptions(page,{quick:true});await page.locator('#cc-research').click();await page.locator('#research-return-to-coach').click();
 await expect(page.locator('#coach-companion-panel')).toBeVisible();await expect(page.locator('#cc-input')).toHaveValue('Another unfinished question');await expect(page.locator('#cc-messages')).toContainText('Training volume describes');
});

test('a contextual shortcut sends once and keeps an unfinished typed question',async({page},info)=>{
 await boot(page);await page.locator('#chat-input').fill('My unfinished question');const encouragement=page.locator('#coach-context-questions').getByRole('button',{name:'Give me encouragement',exact:true});
 if(info.project.use.hasTouch)await encouragement.tap();else await encouragement.click();
 await expect(page.locator('#chat-send-btn')).toBeEnabled();await expect(page.locator('#chat-messages .user')).toHaveCount(1);
 await expect(page.locator('#chat-messages .user')).toContainText('Give me encouragement');await expect(page.locator('#chat-input')).toHaveValue('My unfinished question');
});

test('optional welcome choices stay on Home and do not obstruct other destinations',async({page})=>{
 await boot(page);await expect(page.locator('#onboarding-card')).toBeHidden();const before=await page.evaluate(()=>JSON.stringify(data));
 await page.evaluate(()=>showTab('dashboard'));await expect(page.locator('#onboarding-card')).toBeVisible();
 for(const panel of ['workouts','prs','coach','profile']){await page.evaluate(panel=>showTab(panel),panel);await expect(page.locator('#onboarding-card')).toBeHidden();}
 await page.evaluate(()=>showTab('dashboard'));await expect(page.locator('#onboarding-card')).toBeVisible();expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
});

test('saved-training conversation handles compound questions and offline load follow-ups across Coach views',async({page,context})=>{
 let posts=0;await page.route('**/api/coach',r=>{posts++;return r.abort();});
 await boot(page);await page.evaluate(()=>{
  setUnit('lb');
  const bench=data.exerciseCatalog.find(e=>e.name==='Bench Press')||{id:'v719-bench',name:'Bench Press'};
  if(!data.exerciseCatalog.some(e=>e.id===bench.id))data.exerciseCatalog.push(bench);
  const date=today(),prior=new Date(Date.parse(date+'T12:00:00Z')-4*86400000).toISOString().slice(0,10);
  const make=(id,date,weight)=>({id,date,exercises:[{name:bench.name,exerciseId:bench.id,sets:[{weight:weight/2.2046226218,reps:5,rpe:7,done:true}]}]});
  data.workouts.push(make('v719-prior',prior,130),make('v719-latest',date,135));invalidateViews();
 });
 const before=await page.evaluate(()=>JSON.stringify(data));
 await ask(page,'What did I bench today, and what should I do next time?');
 let last=page.locator('#chat-messages .assistant').last();await expect(last).toContainText('135 lb');await expect(last).toContainText('Next time:');await expect(last).toContainText('No workout or program changed.');
 await context.setOffline(true);await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
 await ask(page,'Should I add five pounds next time?');
 last=page.locator('#chat-messages .assistant').last();await expect(last).toContainText('proposed 5 lb increase');await expect(last).toContainText('Bench Press');expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 await ask(page,'What if I only got 4 reps?');
 last=page.locator('#chat-messages .assistant').last();await expect(last).toContainText('Hypothetical only');await expect(last).toContainText('not be a same-rep comparison');await expect(last).toContainText('Bench Press');await expect(last).toContainText('not saved performance');
 await ask(page,'Why?');await expect(page.locator('#chat-messages .assistant').last()).toContainText('Why this matters');
 await ask(page,'Should I add five pounds next time?');last=page.locator('#chat-messages .assistant').last();await expect(last).toContainText('proposed 5 lb increase');await expect(last).toContainText('Bench Press');await expect(last).not.toContainText('4 reps');expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 await context.setOffline(false);
 await page.evaluate(()=>{data.workouts.find(w=>w.id==='v719-latest').exercises[0].sets[0].weight=137/2.2046226218;showTab('dashboard');});
 const corrected=await page.evaluate(()=>JSON.stringify(data));
 await page.locator('#coach-companion-launcher').click();await page.locator('#cc-input').fill('Why?');await page.locator('#cc-form button').click();await expect(page.locator('#cc-form button')).toBeEnabled();
 last=page.locator('#cc-messages .assistant').last();await expect(last).toContainText('137 lb');await expect(last).not.toContainText('135 lb');expect(await page.evaluate(()=>JSON.stringify(data))).toBe(corrected);
 await page.evaluate(()=>LoadnoteCoachCompanionUI.clearConversation());
 await page.locator('#cc-input').fill('Should I add five pounds next time?');await page.locator('#cc-form button').click();await expect(page.locator('#cc-form button')).toBeEnabled();
 last=page.locator('#cc-messages .assistant').last();await expect(last).toContainText('Which exercise');await expect(last).not.toContainText('137 lb');expect(posts).toBe(0);
});

test('offline Coach reviews a missed Calendar session, suggests safe options and never changes the plan',async({page,context})=>{
 test.setTimeout(90000);
 let posts=0;await page.route('**/api/coach',r=>{posts++;return r.abort();});
 await boot(page);
 const dates=await page.evaluate(()=>{
  const asOf=today(),move=n=>new Date(Date.parse(asOf+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
  const earlier=move(-1),next=move(1),now=move(-3)+'T12:00:00.000Z';
  const plan=LoadnoteIntent.createPrescription([{name:'Competition Squat',type:'strength',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual'},now);
  data.scheduledSessions=LoadnoteSchedule.create([],{date:earlier,name:'Missed squat day',role:'heavy-exposure',prescription:plan},{id:'v728-missed',now});
  data.scheduledSessions=LoadnoteSchedule.create(data.scheduledSessions,{date:next,name:'Next heavy day',role:'heavy-exposure',prescription:plan},{id:'v728-next',now});
  LoadnoteWeekStart.set(6);invalidateViews();return {earlier,next,asOf};
 });
 const before=await page.evaluate(()=>JSON.stringify(data));
 await context.setOffline(true);await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
 await ask(page,'I missed yesterday’s workout, what should I do?');
 let last=page.locator('#chat-messages .assistant').last();
 await expect(last).toContainText('Missed squat day');
 await expect(last).toContainText(dates.earlier);
 await expect(last).toContainText('outcome unconfirmed');
 await expect(last).toContainText('Your message is not a saved outcome');
 await ask(page,'Can I move it to tomorrow?');
 last=page.locator('#chat-messages .assistant').last();
 await expect(last).toContainText(dates.next+' already has');
 await expect(last).toContainText('Do not stack');
 await expect(last).toContainText('No workout or program changed.');
 await ask(page,'Why?');
 await expect(page.locator('#chat-messages .assistant').last()).toContainText('recovering between demanding sessions');
 await ask(page,'Should I repeat this week?');
 await expect(page.locator('#chat-messages .assistant').last()).toContainText('do not repeat automatically');
 await page.evaluate(()=>showTab('dashboard'));await page.locator('#coach-companion-launcher').click();
 await page.locator('#cc-input').fill('What if I miss tomorrow’s workout?');await page.locator('#cc-form button').click();
 await expect(page.locator('#cc-form button')).toBeEnabled();
 last=page.locator('#cc-messages .assistant').last();
 await expect(last).toContainText('Hypothetical only');
 await expect(last).toContainText('Next heavy day');
 await expect(last).toContainText('I have not assumed this happened');
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 expect(posts).toBe(0);
});

test('offline Coach follows natural missed-session wording and last-set hypotheticals across both views',async({page,context})=>{
 test.setTimeout(120000);
 let posts=0;await page.route('**/api/coach',r=>{posts++;return r.abort();});
 await page.clock.setSystemTime(new Date('2026-10-01T12:00:00Z'));
 await boot(page);
 await page.evaluate(()=>{
  const now='2026-09-27T12:00:00.000Z';
  const plan=LoadnoteIntent.createPrescription([{name:'Competition Squat',type:'strength',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual'},now);
  const add=(id,date,name)=>{data.scheduledSessions=LoadnoteSchedule.create(data.scheduledSessions,{date,name,role:'heavy-exposure',prescription:plan},{id,now});};
  add('v731-missed','2026-09-30','Wednesday squat');
  add('v731-sat','2026-10-03','Saturday heavy');
  setUnit('lb');LoadnoteWeekStart.set(0);
  const b=data.exerciseCatalog.find(e=>e.name==='Bench Press')||{id:'v731-bench',name:'Bench Press'};
  if(!data.exerciseCatalog.some(e=>e.id===b.id))data.exerciseCatalog.push(b);
  data.workouts.push({id:'v731-latest',date:'2026-10-01',exercises:[{exerciseId:b.id,name:b.name,sets:[{weight:135/2.2046226218,reps:5,rpe:7,done:true}]}]});
  invalidateViews();
 });
 const before=await page.evaluate(()=>JSON.stringify(data));
 await context.setOffline(true);await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
 const last=()=>page.locator('#chat-messages .assistant').last();
 await ask(page,'I missed my squat session yesterday. Can I do it today instead?');
 await expect(last()).toContainText('Wednesday squat');
 await expect(last()).toContainText('2026-10-01 has no matching Calendar entry');
 await ask(page,'What about Saturday instead?');
 await expect(last()).toContainText('2026-10-03 already has');
 await expect(last()).toContainText('Saturday heavy');
 await ask(page,'Which workouts should I prioritize?');
 await expect(last()).toContainText('Remaining planned sessions');
 await expect(last()).toContainText('cannot rank your readiness');
 await ask(page,'How did my bench go today?');
 await expect(last()).toContainText('135 lb');
 await ask(page,'What if the last set is RPE 9?');
 await expect(last()).toContainText('Hypothetical only');
 await expect(last()).toContainText('last set was at RPE 9');
 await expect(last()).toContainText('not saved performance');
 await page.evaluate(()=>showTab('dashboard'));await page.locator('#coach-companion-launcher').click();
 const quick=async q=>{await page.locator('#cc-input').fill(q);await page.locator('#cc-form button').click();await expect(page.locator('#cc-form button')).toBeEnabled();return page.locator('#cc-messages .assistant').last();};
 await expect(await quick('I missed my squat session yesterday')).toContainText('Wednesday squat');
 await expect(await quick('How about Saturday instead?')).toContainText('2026-10-03 already has');
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 expect(posts).toBe(0);
});

test('v7.32 offline Coach links to the exact Calendar session and a separate change review',async({page,context})=>{
 test.setTimeout(120000);
 let posts=0;await page.route('**/api/coach',r=>{posts++;return r.abort();});
 await page.clock.setSystemTime(new Date('2026-10-01T12:00:00Z'));await boot(page);
 await page.evaluate(()=>{
  const now='2026-09-27T12:00:00.000Z';
  const plan=LoadnoteIntent.createPrescription([{name:'Competition Squat',type:'strength',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual'},now);
  const add=(id,date,name)=>{data.scheduledSessions=LoadnoteSchedule.create(data.scheduledSessions,{date,name,role:'heavy-exposure',prescription:plan},{id,now});};
  add('v732-squat','2026-09-30','Wednesday squat');
  add('v732-other','2026-09-30','Wednesday accessory');
  add('v732-next','2026-10-03','Saturday heavy');
  invalidateViews();
 });
 const snapshot=()=>page.evaluate(()=>({data:JSON.stringify(data),draft:JSON.stringify(readLoggerDraft())}));
 const before=await snapshot();await context.setOffline(true);
 await ask(page,'I missed yesterday');
 let message=page.locator('#chat-messages .assistant').last();
 await expect(message.getByRole('button',{name:'Open Calendar',exact:true})).toBeVisible();
 await expect(message.getByRole('button',{name:/Review Wednesday/})).toHaveCount(0);
 await ask(page,'I meant Wednesday squat');
 message=page.locator('#chat-messages .assistant').last();
 await message.getByRole('button',{name:'Review Wednesday squat · 2026-09-30',exact:true}).click();
 const card=page.locator('#cal-day-detail [data-program-session="v732-squat"]');
 await expect(page.locator('#panel-calendar')).toBeVisible();
 await expect(page.locator('#cal-month-label')).toContainText('September');
 await expect(card).toHaveAttribute('open','');
 await expect(card.locator(':scope > summary')).toBeFocused();
 await expect(card.locator(':scope > summary')).toBeInViewport();
 expect(await snapshot()).toEqual(before);
 await card.getByRole('button',{name:'Change / reschedule'}).click();
 await expect(page.locator('#schedule-dialog')).toBeVisible();
 await expect(page.locator('#schedule-name')).toHaveValue('Wednesday squat');
 await expect(page.locator('#schedule-date')).toHaveValue('2026-09-30');
 await page.locator('#schedule-date').fill('2026-10-02');
 await page.locator('#schedule-cancel').click();
 expect(await snapshot()).toEqual(before);
 // A stale reply cannot redirect to a different date or resurrect a record.
 await page.evaluate(()=>{data.scheduledSessions=data.scheduledSessions.filter(s=>s.id!=='v732-squat');invalidateViews();showTab('coach');showSubTab('coach','co-chat');});
 const changed=await snapshot();
 await message.getByRole('button',{name:'Review Wednesday squat · 2026-09-30',exact:true}).click();
 await expect(page.locator('#panel-coach')).toBeVisible();
 await expect(page.getByText('That Calendar entry changed. Ask Coach again or open Calendar to review it.',{exact:true})).toBeVisible();
 expect(await snapshot()).toEqual(changed);expect(posts).toBe(0);
});

test('v7.32 Companion opens exact saved history across same-date records and preserves the logger draft',async({page,context})=>{
 test.setTimeout(120000);
 let posts=0;await page.route('**/api/coach',r=>{posts++;return r.abort();});
 await page.clock.setSystemTime(new Date('2026-10-01T12:00:00Z'));await boot(page);
 await page.evaluate(()=>{
  const b=data.exerciseCatalog.find(e=>e.name==='Bench Press')||{id:'v732-bench',name:'Bench Press'};
  if(!data.exerciseCatalog.some(e=>e.id===b.id))data.exerciseCatalog.push(b);
  data.workouts.push({id:'a-v732-reference',date:'2026-10-01',exercises:[{exerciseId:b.id,name:b.name,sets:[{weight:100,reps:5,rpe:7,done:true}]}]});
  // Put the target on a second page of a same-date list.
  for(let i=0;i<22;i++)data.workouts.push({id:'z-v732-'+i,date:'2026-10-01',exercises:[{name:'Other movement',sets:[{weight:10,reps:5,done:true}]}]});
  fillWorkoutForm([{name:'Competition Squat',type:'strength',sets:[{weight:125,reps:3,rpe:7}]}],'Unfinished draft',false);saveLoggerDraft();
  invalidateViews();showTab('workouts');showSubTab('workouts','wo-history');
  document.getElementById('history-from').value='2026-09-01';document.getElementById('history-to').value='2026-09-01';renderWorkoutHistory();
  showTab('dashboard');
 });
 const snapshot=()=>page.evaluate(()=>({data:JSON.stringify(data),draft:JSON.stringify(readLoggerDraft()),inputs:[...document.querySelectorAll('#exercise-rows input')].map(i=>i.type==='checkbox'?i.checked:i.value)}));
 const before=await snapshot();await context.setOffline(true);
 await page.locator('#coach-companion-launcher').click();
 await page.locator('#cc-input').fill('How did my bench go today?');await page.locator('#cc-form button').click();await expect(page.locator('#cc-form button')).toBeEnabled();
 const reply=page.locator('#cc-messages .assistant').last();
 await reply.getByRole('button',{name:'Review saved workout · 2026-10-01',exact:true}).click();
 await expect(page.locator('#coach-companion-panel')).not.toBeVisible();
 const card=page.locator('#workout-history [data-hist-id="a-v732-reference"]');
 await expect(card).toBeVisible();
 await expect(card.locator(':scope > details:last-child')).toHaveAttribute('open','');
 await expect(card.locator(':scope > details:last-child > summary')).toBeFocused();
 await expect(page.locator('#history-from')).toHaveValue('2026-10-01');
 await expect(page.locator('#history-to')).toHaveValue('2026-10-01');
 await expect(card.locator('.history-exercise')).toContainText('Bench Press');
 expect(await snapshot()).toEqual(before);expect(posts).toBe(0);
});

test('v7.33 offline Coach reviews independent logged work, planned overlap and short-week priorities without edits',async({page,context})=>{
 test.setTimeout(120000);
 let posts=0;await page.route('**/api/coach',r=>{posts++;return r.abort();});
 await page.clock.setSystemTime(new Date('2026-10-01T12:00:00Z'));await boot(page);
 await page.evaluate(()=>{
  LoadnoteWeekStart.set(0);
  const now='2026-09-27T12:00:00.000Z';
  const add=(id,date,name,lift)=>{
   const plan=LoadnoteIntent.createPrescription([{name:lift,type:'strength',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual'},now);
   data.scheduledSessions=LoadnoteSchedule.create(data.scheduledSessions,{date,name,role:'heavy-exposure',prescription:plan},{id,now});
  };
  add('v733-missed','2026-09-30','Wednesday squat','Competition Squat');
  add('v733-bench','2026-10-02','Friday bench','Bench Press');
  add('v733-squat','2026-10-03','Saturday squat','Competition Squat');
  data.workouts.push({id:'v733-independent',date:'2026-09-30',exercises:[{name:'Competition Squat',sets:[{weight:100,reps:5,rpe:9,done:true},{weight:100,reps:5,done:true},{weight:999,reps:1,rpe:10,skipped:true}]}]});
  invalidateViews();
 });
 const before=await page.evaluate(()=>JSON.stringify(data));await context.setOffline(true);
 await ask(page,'I missed my Wednesday squat session yesterday');
 let last=page.locator('#chat-messages .assistant').last();
 await expect(last).toContainText('Independent same-date logs');
 await expect(last).toContainText('2 explicitly completed');
 await expect(last).toContainText('outcome unconfirmed');
 await expect(last).toContainText('1 at RPE 9 or higher');
 await expect(last).toContainText('Saturday squat');
 await expect(last.getByRole('button',{name:'Review saved workout · 2026-09-30',exact:true})).toBeVisible();
 await ask(page,'I only have 1 day left this week');
 last=page.locator('#chat-messages .assistant').last();
 await expect(last).toContainText('Review first');
 await expect(last).toContainText('Friday bench');
 await expect(last).toContainText('Review for possible overlap');
 await expect(last).toContainText('Saturday squat');
 await expect(last).toContainText('not a readiness ranking');
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 await page.evaluate(()=>{
  data.coachingReviews.push({version:1,id:'v733-report',kind:'weekly',asOf:'2026-10-01',from:'2026-09-25',createdAt:'2026-10-01T11:00:00.000Z',evidenceSignature:'synthetic',checkIn:{sleep:'poor',soreness:'usual',fatigue:'elevated',notes:''}});
  invalidateViews();showTab('dashboard');
 });
 const checked=await page.evaluate(()=>JSON.stringify(data));
 await page.locator('#coach-companion-launcher').click();
 await page.locator('#cc-input').fill('Which workouts should I prioritize?');await page.locator('#cc-form button').click();await expect(page.locator('#cc-form button')).toBeEnabled();
 last=page.locator('#cc-messages .assistant').last();
 await expect(last).toContainText('sleep poor, soreness usual, fatigue elevated');
 await expect(last).toContainText('No ranked replacement');
 await expect(last).not.toContainText('Review first (');
 await expect(last.getByRole('button',{name:'Review recovery check-in',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(checked);expect(posts).toBe(0);
});

test('v7.34 one Home insight and both offline Coach views reconcile completed-week volume with recovery',async({page,context})=>{
 test.setTimeout(120000);
 let posts=0;await page.route('**/api/coach',r=>{posts++;return r.abort();});
 await page.clock.setSystemTime(new Date('2026-12-27T12:00:00Z'));await boot(page);
 await page.evaluate(()=>{
  const name='Synthetic Close Grip Bench',id='v734-close';
  data.exerciseCatalog.push({id,name,aliases:[]});
  data.workouts.push(...['2026-11-30','2026-12-07','2026-12-14','2026-12-21'].map((date,i)=>({id:'v734-workout-'+i,date,exercises:[{exerciseId:id,name,sets:[{weight:70,reps:5,rpe:7}]}]})));
  data.coachingReviews.push({version:1,id:'v734-check-in',kind:'weekly',asOf:'2026-12-27',from:'2026-12-21',createdAt:'2026-12-27T11:00:00.000Z',evidenceSignature:'synthetic',checkIn:{sleep:'poor',soreness:'elevated',fatigue:'elevated',notes:''}});
  LoadnoteWeekStart.set(6);invalidateViews();showTab('dashboard');
 });
 const before=await page.evaluate(()=>JSON.stringify(data));await context.setOffline(true);
 const card=page.locator('#home-training-insight');
 await expect(card).toBeVisible();
 await expect(card).toContainText('Review recovery before changing training');
 await expect(card).toContainText('2 → 2 recorded sets');
 await expect(card).toContainText('2026-11-29–2026-12-12');
 await expect(card).toContainText('4 set entries lack completion');
 await expect(card.getByRole('button')).toHaveCount(1);
 await expect(card).not.toContainText('Consider increasing');
 await page.evaluate(()=>LoadnoteWeekStart.set(0));
 await expect(card).toContainText('2026-11-23–2026-12-06');
 await expect(card).toContainText('1 → 2 recorded sets');
 await page.evaluate(()=>LoadnoteWeekStart.set(6));
 await card.getByRole('button',{name:'Review recovery check-in',exact:true}).click();
 await expect(page.locator('#coaching-week-form')).toBeVisible();
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat');});
 await ask(page,'Review my Synthetic Close Grip Bench volume');
 const last=()=>page.locator('#chat-messages .assistant').last();
 await expect(last()).toContainText('Review before changing volume');
 await expect(last()).not.toContainText('Consider increasing');
 await expect(last()).toContainText('4 saved set(s) did not retain a completion flag');
 await expect(last()).toContainText('sleep poor, soreness elevated, fatigue elevated');
 await ask(page,'Show my training insight');
 await expect(last()).toContainText('Review recovery before changing training');
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 await page.evaluate(()=>showTab('dashboard'));await page.locator('#coach-companion-launcher').click();
 await page.locator('#cc-input').fill('Show my training insight');await page.locator('#cc-form button').click();
 await expect(page.locator('#cc-form button')).toBeEnabled();
 await expect(page.locator('#cc-messages .assistant').last()).toContainText('Review recovery before changing training');
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);expect(posts).toBe(0);
});

test('v7.34 Home insight links a comparable recorded improvement to the actual saved workout',async({page,context})=>{
 test.setTimeout(120000);
 await page.clock.setSystemTime(new Date('2026-12-27T12:00:00Z'));await boot(page);
 await page.evaluate(()=>{
  const name='Synthetic Seated Row',id='v734-row';
  data.exerciseCatalog.push({id,name,aliases:[]});
  data.workouts.push(...['2026-11-30','2026-12-07','2026-12-14','2026-12-21'].map((date,i)=>({id:'v734-progress-'+i,date,exercises:[{exerciseId:id,name,sets:[{weight:i<2?70:75,reps:5,rpe:7,done:true}]}]})));
  LoadnoteWeekStart.set(6);setUnit('kg');invalidateViews();showTab('dashboard');
 });
 const before=await page.evaluate(()=>JSON.stringify(data));await context.setOffline(true);
 const card=page.locator('#home-training-insight');
 await expect(card).toContainText('Comparable logged progress');
 await expect(card).toContainText('not proof of readiness');
 await card.getByRole('button',{name:'Review saved workout · 2026-12-21',exact:true}).click();
 const record=page.locator('#workout-history [data-hist-id="v734-progress-3"]');
 await expect(record).toBeVisible();
 await expect(record.locator(':scope > details:last-child')).toHaveAttribute('open','');
 await expect(record).toContainText('Synthetic Seated Row');
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
});

test('return after a saved training gap aligns Home and offline Coach without changing a plan',async({page,context})=>{
 const fixture=require('../fixtures/coach-training-context');
 const s=fixture.finalBlock();s.workouts=s.workouts.filter(w=>w.date<'2026-12-06');
 await page.clock.setFixedTime(new Date('2026-12-17T18:00:00.000Z'));
 await page.goto('/');await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(async state=>{Object.assign(data,state);await persistNow(data);},s);
 await page.reload();await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(()=>{showTab('dashboard');renderTodayTraining()});
 const home=page.locator('#today-training');
 await expect(home).toContainText('Review your return to training');
 await expect(home).toContainText('Return block · Week 3 · Day 2');
 await expect(home).toContainText('unconfirmed');
 const snapshot=()=>page.evaluate(()=>JSON.stringify({workouts:data.workouts,scheduledSessions:data.scheduledSessions,reviewedPrograms:data.reviewedPrograms}));
 const before=await snapshot();
 await context.setOffline(true);
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat')});
 await ask(page,'I missed two weeks of workouts. What should I do today?');
 const reply=page.locator('#chat-messages .assistant').last();
 await expect(reply).toContainText('two-week return');
 await expect(reply).toContainText('Return block · Week 3 · Day 2');
 await expect(reply).toContainText('Unconfirmed is not skipped');
 await expect(reply).toContainText('No workout or program changed');
 expect(await snapshot()).toBe(before);
 await expect(reply).not.toContainText('Keep the planned load');
});

test('offline nutrition Coach uses complete nutrient-specific days, bounded follow-up and read-only history navigation',async({page,context},info)=>{
 const today='2026-12-13';
 await page.clock.setFixedTime(new Date(today+'T18:00:00Z'));await page.goto('/');await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(async()=>{
  data.nutrition=[{date:'2026-12-07',complete:true,protein:100,calories:2000},{date:'2026-12-08',complete:true,protein:null,calories:2200},{date:'2026-12-09',complete:false,protein:999,calories:9999},{date:'2026-11-20',complete:true,protein:180,calories:2600}];
  data.nutritionTargets={protein:150,calories:2500};await persistNow(data);
 });
 await page.reload();await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 const snapshot=()=>page.evaluate(()=>JSON.stringify({nutrition:data.nutrition,targets:data.nutritionTargets,workouts:data.workouts,scheduled:data.scheduledSessions}));
 const before=await snapshot();
 await context.setOffline(true);await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat')});
 await ask(page,'How much protein did I average over the last 7 days?');
 const reply=page.locator('#chat-messages .assistant').last();
 await expect(reply).toContainText('100 g/day average across 1 complete day');
 await expect(reply).toContainText('1 complete day(s) lack a reliable protein value');
 await expect(reply).toContainText('2 complete, 1 partial/unconfirmed, 4 blank/unlogged');
 await ask(page,'What about the last 28 days?');await expect(reply).toContainText('140 g/day average across 2 complete day');
 await ask(page,'What about calories?');await expect(reply).toContainText('2266.7 kcal/day average across 3 complete day');
 await ask(page,'How many calories did I eat this week?');await expect(reply).toContainText('4200 kcal total across 2 complete day');
 expect(await snapshot()).toBe(before);
 const action=reply.getByRole('button',{name:'Review nutrition history',exact:true});
 if(info.project.use.hasTouch)await action.tap();else await action.click();
 await expect(page.locator('#panel-nutrition')).toBeVisible();await expect(page.locator('[data-panel=nutrition][data-sub=nu-history]')).toBeVisible();
 expect(await snapshot()).toBe(before);
});

test('offline multi-block review keeps old unresolved sessions separate and opens the exact reviewed plan',async({page,context},info)=>{
 const fixture=require('../fixtures/coach-training-context'),s=fixture.transition();
 await page.clock.setFixedTime(new Date('2026-10-18T18:00:00.000Z'));await page.goto('/');await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(async state=>{Object.assign(data,state);await persistNow(data);},s);
 await page.reload();await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 const snapshot=()=>page.evaluate(()=>JSON.stringify({workouts:data.workouts,scheduled:data.scheduledSessions,reviewed:data.reviewedPrograms,custom:data.customPrograms}));
 const before=await snapshot();await context.setOffline(true);
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat')});
 await ask(page,'Review my training across my last 12 weeks');
 const reply=page.locator('#chat-messages .assistant').last();
 await expect(reply).toContainText('2 reviewed plans');
 await expect(reply).toContainText('4 verified linked workout records');
 await expect(reply).toContainText('Old personal program');
 await expect(reply).toContainText('Current strength block');
 await expect(reply).toContainText('unconfirmed is not missed');
 await expect(reply).toContainText('No workout or program changed');
 const action=reply.getByRole('button',{name:'Review Current strength block',exact:true});
 if(info.project.use.hasTouch)await action.tap();else await action.click();
 await expect(page.locator('#coach-followthrough-dialog')).toBeVisible();
 await expect(page.locator('#coach-followthrough-dialog')).toContainText('Current strength block');
 expect(await snapshot()).toBe(before);
});

test('v7.68 Home and Coach share one dated return focus offline, without changing records',async({page,context})=>{
 await page.clock.setFixedTime(new Date('2026-12-10T18:00:00Z'));await page.setViewportSize({width:320,height:700});await boot(page);
 await page.evaluate(async()=>{
  const stamp=d=>d+'T12:00:00.000Z';
  data.workouts=['2026-11-24','2026-11-25','2026-11-28','2026-12-01'].map((date,i)=>({id:'personal-'+i,date,createdAt:stamp(date),exercises:[{name:'Competition Squat',type:'strength',sets:[{weight:100,reps:5,rpe:7,done:true}]}]}));
  const prescription=LoadnoteIntent.createPrescription([{name:'Competition Squat',type:'strength',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual'},stamp('2026-12-01'));
  data.scheduledSessions=[];for(const [id,date] of [['prior','2026-12-03'],['unknown','2026-12-06'],['current','2026-12-10']])data.scheduledSessions=LoadnoteSchedule.create(data.scheduledSessions,{name:'Squat '+id,date,prescription,role:'volume'},{id,now:stamp('2026-12-01')});
  data.scheduledSessions=LoadnoteSchedule.change(data.scheduledSessions,'prior',{status:'skipped',reason:'Skipped by athlete'},stamp('2026-12-04'));
  await persistNow(data);document.documentElement.style.fontSize='20px';showTab('dashboard');renderTodayTraining();
 });
 const snap=()=>page.evaluate(()=>JSON.stringify({workouts:data.workouts,schedule:data.scheduledSessions,programs:data.reviewedPrograms,food:data.nutrition}));
 const before=await snap();await context.setOffline(true);
 const focus=page.locator('#today-training .today-personal-focus');await expect(focus).toHaveCount(1);await expect(focus).toHaveAttribute('data-personal-focus','returning');await expect(focus).toContainText('9 days ago');
 await expect(page.locator('#today-training [data-today-train]')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 const question=focus.getByRole('button',{name:'Review my return to training'});await question.click();
 await expect(page.locator('#panel-coach')).toBeVisible();await expect(page.locator('#chat-messages .assistant').last()).toContainText('1 explicitly skipped; 1 unconfirmed');
 await expect(page.locator('#coach-context-questions')).toContainText('Review my return to training');
 expect(await snap()).toBe(before);
 // Quick and full Coach preserve identical question choices without polling replacement.
 expect(await page.locator('#coach-context-questions button').allTextContents()).toEqual(await page.evaluate(()=>LoadnoteCoachCompanionUI.suggestedQuestions()));
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.evaluate(()=>showTab('dashboard'));await page.locator('#coach-companion-launcher').click();
 await expect(page.locator('#cc-quick')).toContainText('Review my return to training');
 await page.locator('#cc-quick').getByRole('button',{name:'Review my return to training',exact:true}).click();
 await expect(page.locator('#cc-form button')).toBeEnabled();
 await expect(page.locator('#cc-messages .assistant').last()).toContainText('1 explicitly skipped; 1 unconfirmed');
 expect(await snap()).toBe(before);
});

test('v7.68 celebrates a recorded milestone and keeps an unfinished draft first',async({page,context})=>{
 await page.clock.setFixedTime(new Date('2026-12-10T18:00:00Z'));await boot(page);
 await page.evaluate(async()=>{
  data.scheduledSessions=[];data.workouts=['2026-12-04','2026-12-05','2026-12-05','2026-12-08','2026-12-10'].map((date,i)=>({id:'mile-'+i,date,createdAt:date+'T12:00:00.000Z',exercises:[{name:'Competition Bench',type:'strength',sets:[{weight:100,reps:5,done:true}]}]}));
  await persistNow(data);showTab('dashboard');renderTodayTraining();
 });
 const focus=page.locator('#today-training .today-personal-focus');
 await expect(focus).toHaveAttribute('data-personal-focus','logged');await expect(focus).toContainText('5 saved workouts with recorded work');await expect(focus).toContainText('4 training days recorded');
 await context.setOffline(true);await focus.getByRole('button').click();await expect(page.locator('#chat-messages .assistant').last()).toContainText('does not prove all planned sets were performed or strength increased');
 await page.evaluate(()=>{fillWorkoutForm([{name:'Competition Bench',type:'strength',sets:[{weight:100,reps:5,rpe:''}]}],'',false);saveLoggerDraft();showTab('dashboard');renderTodayTraining();});
 await expect(page.locator('#today-training [data-today-action="resume"]')).toBeVisible();await expect(focus).toHaveCount(0);
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat');LoadnoteCoachCompanionUI.refresh();});
 await expect(page.locator('#coach-workout-continuity')).toBeVisible();await expect(page.locator('#coach-context-questions')).toContainText('Why this set?');
});

test('v7.69 annual Coach reports unlinked cardio and timed holds separately from strength offline',async({page,context})=>{
 await page.clock.setFixedTime(new Date('2026-12-28T22:00:00Z'));await boot(page);
 await page.evaluate(async()=>{
  data.scheduledSessions=[];data.reviewedPrograms=[];data.customPrograms=[];
  data.workouts=[
   {id:'annual-mixed-a',date:'2026-09-04',createdAt:'2026-09-04T18:00:00.000Z',exercises:[{name:'Bike',type:'cardio',duration:25,distance:4,distanceUnit:'mi',sets:[]},{name:'Plank',type:'strength',trackBy:'duration',sets:[{duration:30,weight:0,done:true},{duration:45,weight:0,done:false}]}]},
   {id:'annual-mixed-b',date:'2026-11-12',createdAt:'2026-11-12T18:00:00.000Z',exercises:[{name:'Bike',type:'cardio',duration:20,distance:5,distanceUnit:'km',sets:[]},{name:'Goblet Squat',type:'strength',sets:[{weight:20,reps:10,done:true,rpe:7}]}]}
  ];
  await persistNow(data);
 });
 const before=await page.evaluate(()=>JSON.stringify(data));await context.setOffline(true);
 await ask(page,'Review my training over the past year');
 const last=page.locator('#chat-messages .assistant').last();
 await expect(last).toContainText('2 independently saved workout records, 1 confirmed working set');
 await expect(last).toContainText('2 logged cardio activities; 45 min across 2 with recorded duration');
 await expect(last).toContainText('5 km · 4 mi');
 await expect(last).toContainText('1 confirmed timed set / 30 s');
 await expect(last).toContainText('not evidence of program adherence');
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
});

test.describe('v7.69 local evening boundary',()=>{
 test.use({timezoneId:'America/New_York'});
 test('annual Coach and Calendar count linked and independent evening rides before local midnight',async({page,context})=>{
  await page.clock.setFixedTime(new Date('2027-01-01T01:45:00Z'));await boot(page);
  await page.evaluate(async()=>{
   const d='2026-12-31',raw={name:'Synthetic evening program',startDate:'2026-12-28',weeks:1,unit:'kg',rows:[{week:1,day:'Thursday',exercise:'Bike',type:'cardio',minutes:30}]};
   data.workouts=[];data.scheduledSessions=[];data.customPrograms=[];data.reviewedPrograms=[];
   let s=LoadnoteCustomProgram.save(data,LoadnoteCustomProgram.build(data,raw),{confirmed:true,id:'evening-program',now:'2026-12-28T12:00:00.000Z'});
   s=LoadnoteCustomProgram.schedule(s,'evening-program',{now:'2026-12-28T13:00:00.000Z'});Object.assign(data,s);
   const row=LoadnoteSchedule.list(data.scheduledSessions)[0],ride=(id,createdAt,duration,date=d)=>({id,date,createdAt,exercises:[{name:'Bike',type:'cardio',duration,sets:[]}]});
   data.workouts=[ride('early','2026-12-31T22:30:00.000Z',10),ride('late','2027-01-01T01:30:00.000Z',25),{...ride('linked','2027-01-01T01:35:00.000Z',30),sessionIntent:{role:row.role,prescription:row.prescription,schedule:{id:row.id,revisionAt:row.revisionAt}}},ride('later','2027-01-01T02:30:00.000Z',99),ride('next-date','2027-01-01T05:00:00.000Z',60,'2027-01-01')];
   await persistNow(data);
  });
  const before=await page.evaluate(()=>JSON.stringify(data));await context.setOffline(true);
  await page.evaluate(()=>{showTab('calendar');renderSchedule();});
  await expect(page.locator('#calendar-plan .schedule-row').filter({hasText:'Synthetic evening program'})).toContainText('completed');
  await page.evaluate(()=>{showTab('dashboard');renderTodayTraining()});
  expect(await page.evaluate(()=>LoadnoteTodayTrainingUI.personalFocus({fresh:true}).stats.savedWorkouts)).toBe(3);
  await expect(page.locator('#today-training .today-personal-focus')).toHaveAttribute('data-personal-focus','logged');

  await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat')});await ask(page,'Review my training over the past year');
  let last=page.locator('#chat-messages .assistant').last();
  await expect(last).toContainText('1 verified linked workout records');await expect(last).toContainText('Separate linked activity: 1 logged cardio activity; 30 min');
  await expect(last).toContainText('Unlinked workout records: 2; 0 confirmed working sets; 2 logged cardio activities; 35 min');await expect(last).not.toContainText('99 min');
  await page.clock.setFixedTime(new Date('2027-01-01T05:10:00Z'));await ask(page,'Review my training last year');last=page.locator('#chat-messages .assistant').last();
  await expect(last).toContainText('1 verified linked workout records');await expect(last).toContainText('Unlinked workout records: 3; 0 confirmed working sets; 3 logged cardio activities; 134 min');
  expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 });
});

test.describe('v7.70 reported training experience',()=>{
 test.use({timezoneId:'America/New_York'});
 test('offline Coach distinguishes a reported RPE from saved performance across midnight and views',async({page,context})=>{
  await page.clock.setFixedTime(new Date('2027-01-01T04:45:00Z'));await boot(page);
  await page.evaluate(async()=>{
   const id='report-test-bench',name='Competition Bench';data.exerciseCatalog.push({id,name,aliases:[]});data.exerciseRoles=LoadnoteReadiness.upsert([],{exerciseId:id,role:'competition',competitionLift:'bench'},{now:'2026-12-25T18:00:00.000Z'});
   data.workouts=[{id:'report-old',date:'2026-12-31',createdAt:'2027-01-01T04:00:00.000Z',exercises:[{exerciseId:id,name,sets:[{weight:62.5,reps:5,rpe:8,prescribedRpe:7,done:true},{weight:999,reps:5,done:false}]}]},{id:'report-next',date:'2027-01-01',createdAt:'2027-01-01T05:01:00.000Z',exercises:[{exerciseId:id,name,sets:[{weight:100,reps:5,rpe:9,done:true}]}]}];await persistNow(data);
  });
  const snapshot=()=>page.evaluate(()=>JSON.stringify({workouts:data.workouts,scheduled:data.scheduledSessions,programs:data.reviewedPrograms,nutrition:data.nutrition}));const before=await snapshot();await context.setOffline(true);
  await ask(page,'My bench felt heavier than expected today.');let last=page.locator('#chat-messages .assistant').last();await expect(last).toContainText('Competition Bench felt heavier than expected on 2026-12-31');await expect(last).toContainText('actual RPE higher or lower');await expect(last).toContainText('62.5 kg · RPE 8');await expect(last).not.toContainText('999');
  await page.clock.setFixedTime(new Date('2027-01-01T05:10:00Z'));
  await page.evaluate(()=>showTab('dashboard'));await page.locator('#coach-companion-launcher').click();await page.locator('#cc-input').fill('RPE 9 instead of 7.');await page.locator('#cc-form button').click();await expect(page.locator('#cc-form button')).toBeEnabled();
  last=page.locator('#cc-messages .assistant').last();await expect(last).toContainText('Competition Bench at RPE 9 on 2026-12-31');await expect(last).toContainText('2 RPE points above your reported reference');await expect(last).toContainText('not a verified prescription');await expect(last).toContainText('62.5 kg · RPE 8');await expect(last).not.toContainText('100 kg');await expect(last).toContainText('No workout or program changed');expect(await snapshot()).toBe(before);
  await page.evaluate(()=>{LoadnoteCoachCompanionUI.close();showTab('coach');showSubTab('coach','co-chat')});await expect(page.locator('#chat-messages .assistant').last()).toContainText('2 RPE points above');
  await ask(page,'What is RPE?');await ask(page,'RPE 9 instead of 7.');last=page.locator('#chat-messages .assistant').last();await expect(last).not.toContainText('2 RPE points above');expect(await snapshot()).toBe(before);
 });
 test('reported reps keep exact variation, unconfirmed records and health routes separate',async({page,context})=>{
  await page.clock.setFixedTime(new Date('2026-12-28T21:00:00Z'));await boot(page);await page.evaluate(async()=>{
   data.exerciseCatalog.push({id:'incline-probe',name:'Incline Bench Press',aliases:[]},{id:'flat-probe',name:'Flat Bench Press',aliases:[]});
   // Use the exact existing name rather than allowing duplicate identities.
   data.exerciseCatalog=data.exerciseCatalog.filter(e=>e.name!=='Incline Bench Press'||e.id==='incline-probe');
   data.workouts=[{id:'incline-probe-fake',date:'2026-12-28',createdAt:'2026-12-28T18:00:00.000Z',exercises:[{exerciseId:'incline-probe',name:'Incline Bench Press',sets:[{weight:40,reps:5,rpe:8,done:true},{weight:999,reps:5,done:false}]},{exerciseId:'flat-probe',name:'Flat Bench Press',sets:[{weight:90,reps:5,rpe:7,done:true}]}]}];await persistNow(data);
  });const before=await page.evaluate(()=>JSON.stringify(data.workouts));await context.setOffline(true);
  await ask(page,'I got 4 reps instead of 5 on my Incline Bench Press today.');let last=page.locator('#chat-messages .assistant').last();await expect(last).toContainText('4 reps on Incline Bench Press');await expect(last).toContainText('rather than 5');await expect(last).toContainText('40 kg');await expect(last).not.toContainText('90 kg');await expect(last).not.toContainText('999');
  await ask(page,'My bench felt heavier today and my shoulder hurts');last=page.locator('#chat-messages .assistant').last();await expect(last).toContainText('cannot diagnose pain');expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(before);
 });
});
