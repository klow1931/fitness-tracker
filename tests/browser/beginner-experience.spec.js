const {toggleHomeView}=require('./helpers/home-view');
const {test,expect}=require('playwright/test');
test.beforeEach(async({page})=>{
 await page.route(/assets\/chart\.umd\.js$/,r=>r.fulfill({contentType:'text/javascript',body:''}));
 await page.addInitScript(()=>{window.Chart=class{destroy(){}update(){}};});
 await page.goto('/');await expect(page.locator('.ex-name')).toHaveCount(1);
});
test('three paths, beginner-first Simple view and reversible Full view preserve training',async({page})=>{
 const before=await page.evaluate(()=>JSON.stringify({profiles:data.programmingProfiles,workouts:data.workouts,roles:data.exerciseRoles}));
 await expect(page.locator('body')).toHaveClass(/loadnote-simple-view/);
 await page.locator('#welcome-setup > summary').click();
 await expect(page.locator('#beginner-simple-choice')).toBeChecked();
 await expect(page.locator('[data-beginner-entry]')).toHaveCount(3);
 await expect(page.locator('[data-beginner-entry=log]')).toContainText('Log your first workout');
 await page.locator('#beginner-simple-choice').check();await page.locator('[data-beginner-entry=log]').click();
 await expect(page.locator('#workout-log-card')).toBeVisible();await expect(page.locator('#beginner-workout-guide')).toBeVisible();await expect(page.locator('#beginner-workout-guide')).not.toHaveAttribute('open');
 await expect(page.locator('body')).toHaveClass(/loadnote-simple-view/);
 await page.reload();await expect(page.locator('.ex-name')).toHaveCount(1);
 await expect(page.locator('#onboarding-card')).toBeHidden();await expect(page.locator('#home-details')).toBeHidden();
 await toggleHomeView(page);await expect(page.locator('#home-details')).toBeVisible();
 expect(await page.evaluate(()=>JSON.stringify({profiles:data.programmingProfiles,workouts:data.workouts,roles:data.exerciseRoles}))).toBe(before);
 await page.reload();await expect(page.locator('body')).not.toHaveClass(/loadnote-simple-view/);
});
test('existing-program path opens custom import without requiring profile or maxes',async({page})=>{
 await page.locator('[data-beginner-entry=program]').click();await page.locator('#home-import-choice [data-import-choice=program]').click();await expect(page.locator('#custom-program-dialog')).toBeVisible();
 await expect(page.locator('#custom-upload')).toBeVisible();
 await page.locator('#custom-close').click();
 await page.evaluate(()=>{showTab('workouts');showSubTab('workouts','wo-log');});await expect(page.locator('#workout-log-card')).toBeVisible();
 expect(await page.evaluate(()=>data.programmingProfiles.length)).toBe(0);
 await expect(page.locator('.set-rpe').first()).toHaveValue('');
});
test('guided setup keeps unknown experience and opens planning without creating a program',async({page})=>{
 await page.locator('[data-beginner-entry=help]').click();await expect(page.locator('#beginner-program-dialog')).toBeVisible();
 await expect(page.locator('#starter-days [data-starter-day]')).toHaveCount(7);
 await page.locator('#starter-close').click();
 await page.evaluate(()=>openProgrammingProfile({guided:true,onSaved:()=>window.LoadnoteTrainingHubUI?.plan?.()}));await expect(page.locator('#programming-profile-dialog')).toBeVisible();
 await expect(page.locator('#profile-experience')).toHaveValue('unknown');
 for(let step=0;step<3;step++)await page.locator('#programming-profile-dialog [data-wizard-action=next]').click();
 await page.locator('#programming-profile-dialog button[type=submit]').click();
 await expect(page.locator('#programming-workspace')).toBeVisible();
 expect(await page.evaluate(()=>LoadnoteProgrammingProfile.current(data.programmingProfiles).context.experience)).toBe('unknown');
 expect(await page.evaluate(()=>data.scheduledSessions.length+data.workouts.length+data.programs.length)).toBe(0);
});
test('guided first workout follows actual input, review never saves, and tips can be replayed',async({page})=>{
 await page.locator('[data-beginner-entry=log]').click();const guide=page.locator('#beginner-workout-guide');
 await expect(guide).toContainText('1. Choose your exercise');
 await page.locator('#exercise-rows .ex-name').first().fill('Bench Press');
 await expect(guide).toContainText('2. Record what you actually did');
 await page.locator('#exercise-rows .set-weight').first().fill('40');
 await page.locator('#exercise-rows .set-reps').first().fill('5');
 await expect(guide).toContainText('3. Review the work you did');
 await page.evaluate(()=>{reviewWorkout();LoadnoteBeginnerUI.renderGuide();});
 await expect(page.locator('#workout-review')).toBeVisible();
 await expect(page.locator('.review-save-rule')).toBeVisible();
 await expect(page.locator('.review-save-rule')).toContainText('Not saved yet');
 expect(await page.evaluate(()=>data.workouts.length)).toBe(0);
 await page.locator('#back-to-workout').click();
 await guide.locator(':scope > summary').click();await guide.locator('[data-guide=skip]').click();await expect(guide).toBeHidden();
 await page.reload();await expect(page.locator('.ex-name')).toHaveCount(1);
 await page.evaluate(()=>showTab('profile'));await page.locator('#profile-replay-guide').click();
 await expect(guide).toBeVisible();
 await page.setViewportSize({width:320,height:844});expect(await guide.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
});
test('failed preference write keeps view and entry unchanged',async({page})=>{
 await page.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='loadnote.experience.v1')throw Error('quota');return window.originalSet.call(this,k,v);};});
 await page.locator('#welcome-setup > summary').click();await page.locator('#beginner-simple-choice').check();await page.locator('[data-beginner-entry=log]').click();
 await expect(page.locator('#onboarding-card')).toBeVisible();await expect(page.locator('body')).toHaveClass(/loadnote-simple-view/);
 expect(await page.evaluate(()=>LoadnoteBeginnerUI.selected())).toBe(false);
});
test('only a successfully persisted new workout finishes the guide; blank effort stays unknown',async({page})=>{
 await page.locator('[data-beginner-entry=log]').click();
 await page.evaluate(()=>{fillWorkoutForm([{name:'Bench Press',type:'strength',trackBy:'reps',sets:[{weight:40,reps:5,rpe:''}]}],'',false);saveLoggerDraft();reviewWorkout();window.realBeginnerPersist=persistNow;persistNow=async()=>{throw Error('storage unavailable');};});
 await page.locator('[data-workout-action=review-save]').click();await expect(page.locator('#workout-save-status')).toContainText('not saved');
 expect(await page.evaluate(()=>LoadnoteBeginnerExperience.read(localStorage).guide)).toBe('active');expect(await page.evaluate(()=>data.workouts.length)).toBe(0);
 await page.evaluate(()=>{persistNow=window.realBeginnerPersist;});await page.locator('[data-workout-action=review-save]').click();
 await expect.poll(()=>page.evaluate(()=>data.workouts.length)).toBe(1);
 expect(await page.evaluate(()=>LoadnoteBeginnerExperience.read(localStorage).guide)).toBe('complete');
 expect(await page.evaluate(()=>data.workouts[0].exercises[0].sets[0].rpe)).toBeFalsy();
 await expect(page.locator('#beginner-workout-guide')).toBeHidden();
});

test('existing on-device user without view preference retains Full view',async({page})=>{
 await page.evaluate(async()=>{
  data.onboardingDismissed=true;
  await persistNow(data);
  localStorage.removeItem(LoadnoteBeginnerExperience.KEY);
 });
 await page.reload();await expect(page.locator('.ex-name')).toHaveCount(1);
 await expect(page.locator('body')).not.toHaveClass(/loadnote-simple-view/);
 await expect(page.locator('#onboarding-card')).toBeHidden();
});


test('fresh welcome shows only the most useful Home surfaces and optional exploration',async({page})=>{
 await expect(page.locator('body')).toHaveClass(/loadnote-simple-view/);
 await expect(page.locator('body')).not.toHaveClass(/loadnote-first-workout/);
 await expect(page.locator('[data-training-hub="full"]')).toBeHidden();
 await expect(page.locator('#athlete-home-command')).toBeHidden();
 await page.locator('#welcome-explore').click();
 await expect(page.locator('[data-training-hub="full"]')).toBeVisible();
 await expect(page.locator('#athlete-home-command')).toBeVisible();
 await expect(page.locator('#home-details')).toBeVisible();
 // The start action intentionally removes Home clutter only after selection.
 await page.locator('[data-beginner-entry="log"]').click();
 await expect(page.locator('body')).toHaveClass(/loadnote-first-workout/);
 await page.evaluate(()=>showTab('dashboard'));
 await expect(page.locator('#home-details')).toBeHidden();
 await toggleHomeView(page);
 await expect(page.locator('#home-details')).toBeVisible();
 await expect(page.locator('body')).not.toHaveClass(/loadnote-simple-view/);
 await page.evaluate(()=>showTab('profile'));
 await page.locator('#profile-simple-view').click();
 await expect(page.locator('body')).toHaveClass(/loadnote-simple-view/);
 await expect(page.locator('body')).toHaveClass(/loadnote-first-workout/);
});

test('v7.40 welcome gives one first workout path, collapsed setup and discoverable optional Home on a phone',async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 const welcome=page.locator('#onboarding-card'),setup=page.locator('#welcome-setup'),explore=page.locator('#welcome-explore');
 await expect(welcome).toBeVisible();
 await expect(welcome).toContainText('Every workout counts');
 await expect(setup).not.toHaveAttribute('open','');
 await expect(page.locator('#onboarding-unit-choice')).toBeHidden();
 await expect(page.locator('#home-empty')).toBeHidden();
 await expect(page.locator('#simple-home-summary')).toBeHidden();
 await expect(page.locator('#today-training [data-today-action="empty"]')).toHaveCount(0);
 await expect(page.locator('#today-training [data-today-calendar]')).toBeVisible();
 await expect(page.locator('#mobile-nav .mobile-nav-btn')).toHaveCount(5);
 if(info.project.name.startsWith('mobile-')){
  const button=await welcome.locator('[data-beginner-entry=log]').boundingBox(),nav=await page.locator('#mobile-nav').boundingBox();
  expect(button.y+button.height).toBeLessThanOrEqual(nav.y);
 }
 await page.screenshot({path:info.outputPath('welcome-390.png')});
 const before=await page.evaluate(()=>JSON.stringify(data));
 await explore.click();await expect(explore).toHaveAttribute('aria-expanded','true');await expect(page.locator('#simple-home-summary')).toBeVisible();
 await explore.click();await expect(explore).toHaveAttribute('aria-expanded','false');await expect(page.locator('#simple-home-summary')).toBeHidden();
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 await page.setViewportSize({width:320,height:740});
 await page.evaluate(()=>document.documentElement.style.fontSize='20px');
 for(const dark of [false,true]){
  await page.evaluate(dark=>document.body.classList.toggle('dark',dark),dark);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  for(const action of await welcome.locator('[data-beginner-entry],#welcome-explore,#welcome-setup > summary').all())expect((await action.boundingBox()).height).toBeGreaterThanOrEqual(44);
 }
 await setup.locator(':scope>summary').click();await page.locator('[data-start-unit=lb]').click();
 await welcome.locator('[data-beginner-entry=log]').click();
 await expect(page.locator('#workout-log-card')).toBeVisible();await expect(page.locator('[data-first-workout-unit=lb]')).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>data.workouts.length+data.scheduledSessions.length)).toBe(0);
});

test('v7.40 a returning draft takes priority, and choices can be explicitly reopened',async({page})=>{
 // Starting from Train rather than the welcome is also supported.
 await page.evaluate(()=>{showTab('workouts');showSubTab('workouts','wo-log');});
 await page.locator('.ex-name').fill('Returning draft');await page.locator('.set-reps').fill('5');await page.locator('.set-weight').fill('100');
 await page.evaluate(()=>{saveLoggerDraft();showTab('dashboard');renderDashboard();});
 await expect(page.locator('#onboarding-card')).toBeHidden();await expect(page.locator('#today-training [data-today-resume]')).toHaveText('Resume workout');
 await expect(page.locator('#home-bring-program')).toBeVisible();
 const snapshot=await page.evaluate(()=>JSON.stringify(readLoggerDraft().rows));
 await page.reload();await expect(page.locator('#today-training [data-today-resume]')).toHaveText('Resume workout');await expect(page.locator('#onboarding-card')).toBeHidden();
 expect(await page.evaluate(()=>JSON.stringify(readLoggerDraft().rows))).toBe(snapshot);
 await page.evaluate(()=>showTab('profile'));await page.locator('#profile-starting-choices').click();
 await expect(page.locator('#onboarding-card')).toBeVisible();await expect(page.locator('#welcome-explore')).toBeHidden();
 await expect(page.locator('#today-training [data-today-resume]')).toBeVisible();
 await expect(page.locator('#first-workout-entry-label')).toHaveText('Resume workout');
 await page.locator('[data-beginner-entry=log]').click();
 await expect(page.locator('.ex-name')).toHaveValue('Returning draft');
 expect(await page.evaluate(()=>JSON.stringify(readLoggerDraft().rows))).toBe(snapshot);
});

test('v7.40 saved history without prior setup foregrounds Today and keeps import access',async({page})=>{
 await page.evaluate(async()=>{
  data=normalizeDataShape({...data,workouts:[{id:'returning-history',date:today(),notes:'Earlier workout',exercises:[{name:'Saved Squat',type:'strength',sets:[{weight:100,reps:5,rpe:8}]}]}]});
  await persistNow(data);invalidateViews();renderDashboard();
 });
 const before=await page.evaluate(()=>JSON.stringify(data.workouts));
 await expect(page.locator('#onboarding-card')).toBeHidden();
 await expect(page.locator('#today-training')).toContainText('Training logged');
 await expect(page.locator('#home-bring-program')).toBeVisible();
 await page.reload();await expect(page.locator('#onboarding-card')).toBeHidden();
 await expect(page.locator('#today-training')).toContainText('Training logged');
 await page.locator('#home-bring-program').click();await expect(page.locator('#home-import-choice')).toBeVisible();
 await expect(page.locator('[data-import-choice=history]')).toBeVisible();await expect(page.locator('[data-import-choice=program]')).toBeVisible();
 await page.locator('[data-import-choice=cancel]').click();
 await page.evaluate(()=>showTab('profile'));await page.locator('#profile-starting-choices').click();
 await expect(page.locator('#first-workout-entry-label')).toHaveText('Open Train');
 await page.locator('[data-beginner-entry=log]').click();
 await expect(page.locator('#train-launcher')).toBeVisible();
 expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(before);
});
