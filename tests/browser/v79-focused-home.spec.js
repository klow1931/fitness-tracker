const {toggleHomeView}=require('./helpers/home-view');
const {test,expect}=require('playwright/test');
test.use({hasTouch:true});
async function nav(page,name){await page.locator('#tab-'+name+':visible,#mobile-nav [data-tab="'+name+'"]:visible').click();}
async function ready(page){await expect(page.locator('.ex-name')).toHaveCount(1);}
test.beforeEach(async({page})=>{await page.goto('/');await ready(page);await page.locator('[data-beginner-entry=log]').click();await nav(page,'dashboard');});
test('Profile controls both Simple and Full Home without a duplicated Home settings toggle',async({page})=>{
 await expect(page.locator('#simple-show-all')).toHaveCount(0);await expect(page.locator('#simple-home-summary')).toBeVisible();await expect(page.locator('#simple-home-summary')).toContainText('Your saved workouts will appear here');await expect(page.locator('#today-training [data-today-resume]')).toBeVisible();await expect(page.locator('#home-details')).toBeHidden();
 await nav(page,'profile');const toggle=page.locator('#profile-simple-view');await expect(toggle).toHaveAttribute('aria-pressed','true');await toggle.tap();await expect(toggle).toHaveAttribute('aria-pressed','false');await nav(page,'dashboard');await expect(page.locator('#simple-home-summary')).toBeHidden();await expect(page.locator('#home-details')).toBeVisible();
 await toggleHomeView(page);await expect(page.locator('#simple-home-summary')).toBeVisible();await expect(page.locator('#home-details')).toBeHidden();await page.reload();await ready(page);await expect(page.locator('#simple-home-summary')).toBeVisible();await nav(page,'profile');await expect(toggle).toHaveAttribute('aria-pressed','true');
});
test('recent training is useful, excludes future logs, and routes to saved history/progress/calendar',async({page})=>{
 await page.evaluate(async()=>{const day=today(),move=n=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};data.workouts=[{id:'synthetic-last',date:day,exercises:[{name:'Synthetic press',sets:[{weight:100,reps:5,rpe:8}]}]},{id:'synthetic-prior',date:move(-3),exercises:[{name:'Synthetic squat',sets:[{weight:100,reps:5,rpe:8}]}]},{id:'synthetic-future',date:move(1),exercises:[{name:'Future',sets:[{weight:900,reps:1}]}]}];clearTimeout(saveTimer);await persistNow(data);invalidateViews();renderDashboard();});
 const before=await page.evaluate(()=>JSON.stringify(data.workouts));await expect(page.locator('.simple-home-count strong')).toHaveText('2');await expect(page.locator('.simple-home-latest')).toContainText('Synthetic press');await expect(page.locator('#simple-home-summary')).not.toContainText('Future');await page.locator('[data-simple-history]').click();await expect(page.locator('#workout-history')).toContainText('Synthetic press');await nav(page,'dashboard');await page.locator('[data-simple-progress]').click();await expect(page.locator('#panel-prs')).toBeVisible();await nav(page,'dashboard');await page.locator('[data-simple-calendar]').click();await expect(page.locator('#panel-calendar')).toBeVisible();expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(before);
});
test('an unfinished lb/RPE workout stays first across view switches even with scheduled training',async({page})=>{
 await page.locator('#today-training [data-today-resume]').click();await page.evaluate(()=>setUnit('lb'));await page.locator('.ex-name').fill('Synthetic unfinished press');await page.locator('.set-weight').fill('135');await page.locator('.set-reps').fill('5');await page.locator('.set-rpe').fill('8');await page.locator('.set-rpe').blur();
 await page.evaluate(async()=>{const p=LoadnoteIntent.createPrescription([{name:'Synthetic scheduled squat',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual',label:'Synthetic schedule'});data.scheduledSessions=LoadnoteSchedule.create([],{name:'Synthetic scheduled day',date:today(),role:'volume',goal:'Training',prescription:p},{id:'simple-schedule'});clearTimeout(saveTimer);await persistNow(data);invalidateViews();});const before=await page.evaluate(()=>JSON.stringify({workouts:data.workouts,schedule:data.scheduledSessions,programs:data.programs}));
 await nav(page,'dashboard');await expect(page.locator('#today-training')).toContainText('Workout in progress');await expect(page.locator('#today-training [data-today-train]')).toHaveCount(0);await toggleHomeView(page);await toggleHomeView(page);await page.locator('#today-training [data-today-resume]').click();await expect(page.locator('.ex-name')).toHaveValue('Synthetic unfinished press');await expect(page.locator('.set-weight')).toHaveValue('135');await expect(page.locator('.set-rpe')).toHaveValue('8');await page.reload();await ready(page);await nav(page,'dashboard');await page.locator('#today-training [data-today-resume]').click();await expect(page.locator('.set-weight')).toHaveValue('135');await expect(page.locator('.set-rpe')).toHaveValue('8');expect(await page.evaluate(()=>JSON.stringify({workouts:data.workouts,schedule:data.scheduledSessions,programs:data.programs}))).toBe(before);
});
test('Simple Home starts the existing scheduled prescription without inventing actual effort',async({page})=>{
 await page.evaluate(async()=>{const prescription=LoadnoteIntent.createPrescription([{name:'Synthetic scheduled press',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual',label:'Synthetic plan'});data.scheduledSessions=LoadnoteSchedule.create([],{name:'Simple training day',date:today(),role:'volume',goal:'Training',prescription},{id:'simple-today'});clearTimeout(saveTimer);await persistNow(data);invalidateViews();renderDashboard();});const plan=await page.evaluate(()=>JSON.stringify(data.scheduledSessions));await expect(page.locator('#today-training')).toContainText('Simple training day');await page.locator('#today-training [data-today-train]').click();await expect(page.locator('.ex-name')).toHaveValue('Synthetic scheduled press');await expect(page.locator('.set-weight')).toHaveValue('100');await expect(page.locator('.set-rpe')).toHaveValue('');expect(await page.evaluate(()=>data.workouts.length)).toBe(0);expect(await page.evaluate(()=>JSON.stringify(data.scheduledSessions))).toBe(plan);
});
test('mode changes roll back on storage failure and both Home/Profile stay consistent',async({page})=>{
 await page.evaluate(()=>{window.originalHomeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===LoadnoteBeginnerExperience.KEY)throw Error('quota');return window.originalHomeSet.call(this,k,v);};});await toggleHomeView(page);await expect(page.locator('body')).toHaveClass(/loadnote-simple-view/);await expect(page.locator('#simple-home-summary')).toBeVisible();await expect(page.locator('#toast-host')).toContainText('Could not save your view preference');await page.evaluate(()=>{Storage.prototype.setItem=window.originalHomeSet;});await nav(page,'profile');await page.locator('#profile-simple-view').tap();await nav(page,'dashboard');await expect(page.locator('body')).not.toHaveClass(/loadnote-simple-view/);await expect(page.locator('#simple-home-summary')).toBeHidden();await expect(page.locator('#home-details')).toBeVisible();
});
test('narrow enlarged-text Simple Home has visible training actions and fits the screen',async({page},info)=>{
 await page.setViewportSize({width:320,height:740});await page.evaluate(()=>document.documentElement.style.fontSize='20px');await expect(page.locator('#today-training [data-today-resume]')).toBeVisible();await expect(page.locator('#simple-home-summary')).toBeVisible();
 for(const dark of [false,true]){await page.evaluate(dark=>document.body.classList.toggle('dark',dark),dark);const ratios=await page.locator('.simple-home-count strong').evaluateAll(elements=>{const lum=value=>{const rgb=value.match(/[\d.]+/g).slice(0,3).map(v=>{const c=Number(v)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};return elements.map(el=>{const a=lum(getComputedStyle(el).color),b=lum(getComputedStyle(el.closest('.card')||document.body).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);});});for(const ratio of ratios)expect(ratio).toBeGreaterThanOrEqual(4.5);}
 await page.evaluate(()=>document.body.classList.remove('dark'));const box=await page.locator('#home-bring-program').boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:info.outputPath('simple-home-empty.png'),fullPage:true});await toggleHomeView(page);await expect(page.locator('#home-details')).toBeVisible();await expect(page.locator('#simple-home-summary')).toBeHidden();await expect(page.locator('#home-quick-actions')).toBeVisible();
});

test('Home, Train and first-week Resume all retain yesterday’s linked draft before today’s different session',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.evaluate(async()=>{
  const day=today(),prev=new Date(day+'T12:00:00Z');prev.setUTCDate(prev.getUTCDate()-1);const prior=prev.toISOString().slice(0,10);
  const old=LoadnoteIntent.createPrescription([{name:'Yesterday bench',trackBy:'reps',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual',label:'Yesterday'});
  const next=LoadnoteIntent.createPrescription([{name:'Today squat',trackBy:'reps',sets:[{weight:150,reps:3,targetRpe:8}]}],{type:'manual',label:'Today'});
  data.scheduledSessions=LoadnoteSchedule.create([],{name:'Yesterday bench day',date:prior,role:'volume',goal:'Bench',prescription:old},{id:'older-draft'});
  data.scheduledSessions=LoadnoteSchedule.create(data.scheduledSessions,{name:'Today squat day',date:day,role:'volume',goal:'Squat',prescription:next},{id:'today-ready'});
  const rev=data.scheduledSessions.find(s=>s.id==='older-draft').revisions.at(-1);
  fillWorkoutForm(old.plannedExercises,'Old linked draft',false,{restore:{role:'volume',goal:'Bench',prescription:old,schedule:{id:'older-draft',revisionAt:rev.recordedAt}}});
  document.getElementById('wo-date').value=prior;document.querySelector('.set-rpe').value='8.5';saveLoggerDraft();
  clearTimeout(saveTimer);await persistNow(data);invalidateViews();renderDashboard();
 });
 const read=()=>page.evaluate(()=>{const d=readLoggerDraft();return {rows:d.rows,link:d.sessionIntent.schedule,date:d.date,workouts:data.workouts,scheduled:data.scheduledSessions};});
 const original=await read();
 await expect(page.locator('#today-training [data-today-resume]')).toHaveText('Resume workout');
 await expect(page.locator('#today-training')).toContainText('Yesterday bench');
 await expect(page.locator('#today-training [data-today-train]')).toHaveCount(0);
 await page.locator('#today-training [data-today-resume]').click();await expect(page.locator('.set-rpe')).toHaveValue('8.5');expect(await read()).toEqual(original);
 await nav(page,'dashboard');await nav(page,'workouts');await expect(page.locator('[data-train-primary]')).toHaveText('Resume workout');await expect(page.locator('[data-train-primary=start]')).toHaveCount(0);
 await page.locator('[data-train-primary=resume]').click();expect(await read()).toEqual(original);
 await nav(page,'dashboard');await toggleHomeView(page);
 await expect(page.locator('#beginner-first-week [data-first-week-action]')).toHaveText('Resume your workout');
 // The first-week handoff must not depend on the presence of the Today button.
 await page.locator('#today-training [data-today-resume]').evaluate(el=>el.remove());
 await page.locator('#beginner-first-week [data-first-week-action]').click();await expect(page.locator('.ex-name')).toHaveValue('Yesterday bench');expect(await read()).toEqual(original);
 await page.reload();await ready(page);await nav(page,'dashboard');await page.locator('#today-training [data-today-resume]').click();
 await expect(page.locator('.set-rpe')).toHaveValue('8.5');expect(await read()).toEqual(original);
});

test('onboarding has one workout entry and Dismiss reveals the same Start workout as Train',async({page})=>{
 await page.evaluate(()=>{showTab('profile');});await page.locator('#profile-starting-choices').click();
 await expect(page.locator('[data-beginner-entry=log]')).toBeVisible();await expect(page.locator('#today-training [data-today-resume]')).toHaveCount(0);await expect(page.locator('#home-bring-program')).toBeHidden();
 await page.locator('#onboarding-card button[onclick="dismissOnboarding()"]').click();
 await expect(page.locator('#today-training [data-today-resume]')).toHaveText('Start workout');
 await expect(page.locator('#home-bring-program')).toBeVisible();
 await nav(page,'workouts');await expect(page.locator('[data-train-primary=empty]')).toHaveText('Start workout');
 await page.locator('[data-train-primary=empty]').click();await expect(page.locator('#workout-log-card')).toBeVisible();expect(await page.evaluate(()=>data.workouts.length)).toBe(0);
});

test('first-week scheduled action delegates through lifecycle review and never starts a gated session',async({page})=>{
 await page.evaluate(()=>{
  const plan=LoadnoteIntent.createPrescription([{name:'Synthetic review set',sets:[{weight:100,reps:5,targetRpe:7}]}],{type:'manual',label:'Review'});
  data.scheduledSessions=LoadnoteSchedule.create([],{name:'Review day',date:today(),role:'volume',goal:'Review',prescription:plan},{id:'phase:review-plan:day'});
  window.LoadnoteProgramLifecycleUI.currentReport=()=>({program:{id:'review-plan'},nextAction:{kind:'review-phase',label:'Review phase'}});
  window.lifecycleRouted=0;window.LoadnoteProgramLifecycleUI.route=()=>window.lifecycleRouted++;
  window.startScheduledWorkout=()=>{throw Error('Gated session must not start');};
  renderDashboard();
 });
 await expect(page.locator('#today-training [data-today-lifecycle]')).toHaveText('Review phase');
 await page.locator('#today-training [data-today-lifecycle]').evaluate(el=>el.remove());
 const details=page.locator('details#beginner-first-week');await details.locator('summary').click();
 await page.locator('#beginner-first-week [data-first-week-action]').click();
 expect(await page.evaluate(()=>window.lifecycleRouted)).toBe(1);expect(await page.evaluate(()=>readLoggerDraft())).toBeNull();expect(await page.evaluate(()=>data.workouts.length)).toBe(0);
});
