const {test,expect}=require('playwright/test');
const {toggleHomeView}=require('./helpers/home-view');
async function nav(page,id){await page.locator('#tab-'+id+':visible,#mobile-nav [data-tab="'+id+'"]:visible').click();}
test.beforeEach(async({page})=>{
 await page.goto('/');await expect(page.locator('.ex-name')).toHaveCount(1);
});
test('first Coach question leads to useful offline guidance before planning',async({page,context})=>{
 let remote=0;await page.route('**/api/coach',r=>{remote++;return r.abort();});
 await context.setOffline(true);await nav(page,'coach');
 const intro=page.locator('#beginner-coach-today');
 await expect(intro.getByRole('heading',{name:'Not sure where to start?'})).toBeVisible();
 const before=await page.evaluate(()=>JSON.stringify(data));
 await intro.getByRole('button',{name:'How do I get started?'}).click();
 await expect(page.locator('#chat-messages .assistant').last()).toContainText('Start with one manageable session');
 await expect(page.locator('#coach-context-questions')).toContainText('What does RPE mean?');
 await page.locator('#coach-context-questions').getByRole('button',{name:'What does RPE mean?'}).click();
 await expect(page.locator('#chat-messages .assistant').last()).toContainText('two more reps');
 expect(remote).toBe(0);expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
 await nav(page,'dashboard');await page.locator('#coach-companion-launcher').click();
 const quick=page.locator('#cc-quick');
 await expect(quick).toContainText('How do I log my workout?');
 await quick.getByRole('button',{name:'How do I log my workout?'}).click();
 await expect(page.locator('#cc-messages .assistant').last()).toContainText('Review workout');
 expect(remote).toBe(0);expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
});
test('empty Progress puts actionable guidance first and opens completed import without creating records',async({page})=>{
 await nav(page,'prs');const intro=page.locator('#progress-analytics');
 await expect(intro).toContainText('Your first saved workout will appear here');
 expect(await intro.evaluate(el=>el.nextElementSibling.id)).toBe('exercise-explorer');
 await expect(page.locator('#progress-explore')).toBeVisible();
 const before=await page.evaluate(()=>JSON.stringify(data));
 await intro.getByRole('button',{name:'Import completed workouts'}).click();
 await expect(page.locator('#panel-workouts')).toBeVisible();
 await expect(page.locator('#workout-history-import-dialog')).toBeVisible();
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
});
test('early Progress opens exact saved session and protects an unfinished workout',async({page})=>{
 await page.locator('[data-beginner-entry=log]').click();
 await page.evaluate(async()=>{
  data.workouts=[{id:'first-one',date:today(),exercises:[{name:'Goblet Squat',type:'strength',trackBy:'reps',sets:[{weight:20,reps:8}]}]},
   {id:'second-one',date:today(),exercises:[{name:'Dumbbell Press',type:'strength',trackBy:'reps',sets:[{weight:15,reps:8,rpe:7}]}]}];
  await persistNow(data);invalidateViews();
  fillWorkoutForm([{name:'Unfinished Row',type:'strength',sets:[{weight:30,reps:10,rpe:8}]}],'',false);saveLoggerDraft();
 });
 const before=await page.evaluate(()=>({workouts:JSON.stringify(data.workouts),inputs:[...document.querySelectorAll('#exercise-rows input')].map(x=>x.value)}));
 await nav(page,'prs');const intro=page.locator('#progress-analytics');
 await expect(intro).toContainText('2 workouts saved in the last 7 days');
 await expect(intro).toContainText('Too early to call a strength trend');
 await intro.locator('[data-beginner-progress-workout="second-one"]').click();
 await expect(page.locator('[data-hist-id="second-one"] > details:last-child')).toHaveAttribute('open','');
 await expect(page.locator('[data-hist-id="first-one"] > details:last-child')).not.toHaveAttribute('open','');
 await nav(page,'prs');await intro.getByRole('button',{name:'Go to Train'}).click();
 await expect(page.locator('#train-launcher [data-train-primary]')).toHaveText('Resume workout');
 await page.locator('#train-launcher [data-train-primary]').click();
 expect(await page.evaluate(()=>({workouts:JSON.stringify(data.workouts),inputs:[...document.querySelectorAll('#exercise-rows input')].map(x=>x.value)}))).toEqual(before);
});
test('first-use narrow text and dark mode keep controls reachable, Full view keeps detailed tools',async({page},info)=>{
 await page.setViewportSize({width:320,height:740});
 await page.evaluate(()=>{document.documentElement.style.fontSize='20px';LoadnoteAppearance.set({mode:'dark'});applyDark();});
 await expect(page.locator('body')).toHaveClass(/dark/);
 await nav(page,'coach');await page.locator('#beginner-coach-today [data-beginner-coach-ask]').click();
 const prompts=page.locator('#coach-context-questions');
 await expect(prompts.getByRole('button',{name:'How do I get started?'})).toBeVisible();
 expect(await prompts.locator('button').evaluateAll(buttons=>buttons.every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().right<=innerWidth+1))).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await nav(page,'prs');await expect(page.locator('#progress-analytics')).toContainText('Your first saved workout');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.locator('#progress-analytics').scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath('beginner-progress-320-dark.png')});
 await toggleHomeView(page);await nav(page,'prs');
 await expect(page.locator('[data-progress-window]')).toBeVisible();
 await page.locator('#progress-explore > summary').click();await expect(page.locator('#pr-search')).toBeVisible();
 await nav(page,'coach');await page.locator('[data-sub="co-programs"].section-tab').click();await expect(page.locator('#decision-readiness-card')).toBeVisible();
});
