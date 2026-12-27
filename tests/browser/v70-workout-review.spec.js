const {test,expect}=require('playwright/test');
for (const width of [320,375,390,430,600,601,768]) {
for (const unit of ['kg', 'lb']) {
 for (const gymMode of [false, true]) {
  test(`enlarged ${width}px ${unit} entry stays legible and saves exact work with gym mode ${gymMode}`, async ({page}, info) => {
   await page.setViewportSize({width,height:width===320?568:844});
   await page.goto('/');
   await expect(page.locator('#coach-companion-launcher')).toBeVisible();
   await page.evaluate(({unit,gymMode}) => {
    document.documentElement.style.fontSize='20px';
    setUnit(unit);
    fillWorkoutForm([{name:'Synthetic narrow press',type:'strength',sets:[{weight:100,reps:5,rpe:''},{weight:100,reps:3,rpe:''}]}],'Synthetic readability',false);
    openFastStartLogger({compact:true});
    document.body.classList.toggle('gym-mode',gymMode);
   },{unit,gymMode});
   const rows=page.locator('#exercise-rows .logger-set');
   for (let index=0;index<2;index++) {
    await rows.nth(index).locator('.set-weight').fill(index===0?'225.5':'100.25');
    await rows.nth(index).locator('.set-rpe').fill(index===0?'8.5':'7');
   }
   await rows.first().locator('.set-done-check').check();
   // Exact input values alone missed the clipped digits in the weekly demo.
   // Reserve native spin-control space as well as padding and rendered text.
   for (const input of await rows.locator('.set-weight,.set-reps,.set-rpe').all()) {
    const dimensions=await input.evaluate(element => {
     const style=getComputedStyle(element);
     const context=document.createElement('canvas').getContext('2d');
     context.font=style.font;
     return {available:element.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-24,
      required:context.measureText(element.value).width,height:element.getBoundingClientRect().height};
    });
    expect(dimensions.available).toBeGreaterThanOrEqual(dimensions.required);
    expect(dimensions.height).toBeGreaterThanOrEqual(44);
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await page.screenshot({path:info.outputPath(`numeric-${unit}-${gymMode}.png`),fullPage:true});
   await page.evaluate(()=>reviewWorkout());
   await expect(page.locator('.review-set-list li')).toHaveCount(2);
   await page.locator('#confirm-workout-save').click();
   await expect(page.locator('#workout-review')).toBeHidden();
   await page.reload();
   const saved=await page.evaluate(()=>({unit:currentUnit(),workouts:data.workouts}));
   expect(saved.unit).toBe(unit);
   expect(saved.workouts).toHaveLength(1);
   const sets=saved.workouts[0].exercises[0].sets;
   expect(sets).toHaveLength(2);
   expect(sets.map(set=>set.reps)).toEqual([5,3]);
   expect(sets.map(set=>set.rpe)).toEqual([8.5,7]);
   for (let index=0;index<2;index++) {
    const displayed=index===0?225.5:100.25;
    expect(sets[index].weight).toBeCloseTo(unit==='kg'?displayed:displayed/2.2046226218,2);
   }
  });
 }
}
}
async function boot(page){await page.goto('/');await expect(page.locator('#coach-companion-launcher')).toBeVisible();await page.evaluate(()=>{fillWorkoutForm([{name:'Competition Bench',type:'strength',sets:[{weight:100,reps:5,rpe:8},{weight:100,reps:4,rpe:''}]},{name:'Competition Squat',type:'strength',sets:[{weight:120,reps:3,rpe:9}]}],'Synthetic review',false);openFastStartLogger({compact:true});document.querySelectorAll('.set-rpe')[0].value='8';document.querySelectorAll('.set-rpe')[2].value='9';});}
test('review lists actual sets, missing effort and returns to the exact existing exercise without saving',async({page})=>{
 await boot(page);await page.setViewportSize({width:320,height:568});await page.evaluate(()=>document.documentElement.style.fontSize='20px');
 const snapshot=()=>page.evaluate(()=>({data:JSON.stringify(data),draft:captureLoggerDraft()}));const before=await snapshot();
 await page.evaluate(()=>reviewWorkout());await expect(page.locator('#workout-review')).toBeVisible();await expect(page.locator('#workout-review-title')).toBeInViewport();await expect(page.locator('.review-exercise')).toHaveCount(2);await expect(page.locator('.review-set-list li')).toHaveCount(3);await expect(page.locator('.review-recording-notice')).toContainText('1 included strength set has no recorded RPE');
 expect(await page.locator('#workout-review').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);expect(await page.locator('#workout-review>.session-review-actions').evaluate(e=>e.getBoundingClientRect().height)).toBeLessThan(120);
 await page.getByRole('button',{name:'Edit Competition Squat exercise 2',exact:true}).click();await expect(page.locator('#workout-review')).toBeHidden();await expect(page.locator('#exercise-rows > div').nth(1).locator('.set-weight')).toBeFocused();
 const after=await snapshot();delete before.draft.updatedAt;delete after.draft.updatedAt;expect(after).toEqual(before);
 await page.locator('#exercise-rows > div').nth(1).locator('.set-reps').fill('4');await page.evaluate(()=>reviewWorkout());await expect(page.locator('.review-exercise').nth(1)).toContainText('4');await page.locator('#confirm-workout-save').click();await expect(page.locator('#workout-review')).toBeHidden();expect(await page.evaluate(()=>data.workouts[0].exercises[1].sets[0].reps)).toBe(4);
});
test('lb review stays read-only and a failed save keeps the review and entered work available',async({page})=>{
 await boot(page);await page.evaluate(()=>setUnit('lb'));await page.evaluate(()=>reviewWorkout());await expect(page.locator('.review-set-list')).toContainText(['lb','lb']);
 const before=await page.evaluate(()=>JSON.stringify(data));await page.evaluate(()=>{window.persistNow=async()=>{throw Error('synthetic storage failure');};});await page.locator('#confirm-workout-save').click();await expect(page.locator('#workout-save-status')).toContainText('Workout not saved');await expect(page.locator('#confirm-workout-save')).toBeEnabled();await expect(page.locator('#workout-recap')).toBeHidden();expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);await page.locator('#back-to-workout').click();await expect(page.locator('.set-weight').first()).not.toHaveValue('');
});
test('prescription review excludes unchecked targets and preserves original set numbering',async({page})=>{
 await boot(page);await page.evaluate(()=>{
  pendingPrescription=LoadnoteIntent.createPrescription([{name:'Competition Bench',type:'strength',sets:[{weight:100,reps:5,targetRpe:8},{weight:100,reps:4,targetRpe:8}]},{name:'Competition Squat',type:'strength',sets:[{weight:120,reps:3,targetRpe:9}]}]);
  const sets=document.querySelectorAll('.set-done-check');sets[0].checked=false;sets[1].checked=true;sets[2].checked=false;saveLoggerDraft();reviewWorkout();
 });
 await expect(page.locator('.review-exercise')).toHaveCount(1);await expect(page.locator('.review-set-list li')).toHaveCount(1);await expect(page.locator('.review-set-list li')).toContainText('Set 2');await expect(page.locator('.review-recording-notice')).toContainText('2 unchecked targets are excluded');await expect(page.locator('.review-save-rule')).toHaveCount(1);
 await page.locator('#confirm-workout-save').click();await expect(page.locator('#workout-review')).toBeHidden();expect(await page.evaluate(()=>data.workouts[0].exercises.map(e=>({name:e.name,sets:e.sets.length})))).toEqual([{name:'Competition Bench',sets:1}]);expect(await page.evaluate(()=>data.workouts[0].exercises[0].sets[0].done)).toBe(true);
});
test('editing a saved session retains unchecked actuals and makes one revision',async({page})=>{
 await boot(page);await page.evaluate(()=>{data.workouts=[{id:'v70-saved',date:today(),notes:'Original',exercises:[{name:'Competition Bench',type:'strength',sets:[{weight:100,reps:5,rpe:8}]}]}];clearWorkoutForm(true);editWorkout('v70-saved');reviewWorkout();});
 await expect(page.locator('.review-set-list li')).toHaveCount(1);await expect(page.locator('#confirm-workout-save')).toHaveText('Save changes');await expect(page.locator('.review-save-rule')).toContainText('Changes not saved yet.');await page.getByRole('button',{name:'Edit Competition Bench exercise 1',exact:true}).click();await page.locator('.set-reps').fill('6');await page.evaluate(()=>reviewWorkout());await page.locator('#confirm-workout-save').click();
 await expect(page.locator('#workout-review')).toBeHidden();expect(await page.evaluate(()=>data.workouts.length)).toBe(1);expect(await page.evaluate(()=>data.workouts[0].id)).toBe('v70-saved');expect(await page.evaluate(()=>data.workouts[0].exercises[0].sets[0].reps)).toBe(6);expect(await page.evaluate(()=>data.workoutRevisions.length)).toBeGreaterThan(0);
});

test('checked sets survive save and reload and Coach distinguishes checked from unmarked actuals',async({page})=>{
 await page.goto('/');await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(()=>{
  setUnit('lb');fillWorkoutForm([{name:'Bench Press',type:'strength',sets:[{weight:61.23,reps:5},{weight:61.23,reps:4}]}],'Synthetic completion audit',false);
  openFastStartLogger({compact:true});document.querySelectorAll('.set-rpe')[0].value='7';
  saveLoggerDraft();
 });
 const rows=page.locator('#exercise-rows .logger-set');
 await rows.first().locator('.set-done-check').check();
 // Checklist preference changes cannot discard a completion mark.
 await page.evaluate(()=>{document.getElementById('gym-checklist-toggle').checked=false;toggleChecklistMode();saveLoggerDraft();});
 await expect(rows.first().locator('.set-done-check')).toBeChecked();
 await page.evaluate(()=>reviewWorkout());await expect(page.locator('.review-set-list li')).toHaveCount(2);
 await expect(page.locator('.review-set-list li').first()).toContainText('Marked complete');
 await expect(page.locator('.review-set-list li').nth(1)).not.toContainText('Marked complete');
 await page.locator('#confirm-workout-save').click();await expect(page.locator('#workout-review')).toBeHidden();
 await page.reload();await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 const sets=await page.evaluate(()=>data.workouts[0].exercises[0].sets);
 expect(sets.map(s=>s.done)).toEqual([true,undefined]);expect(sets.map(s=>s.reps)).toEqual([5,4]);
 expect(sets[0].rpe).toBe(7);
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat');});
 await page.locator('#chat-input').fill('What was my last bench press session?');
 await page.locator('#chat-send-btn').click();
 await expect(page.locator('#chat-messages')).toContainText('1 explicitly completed, 1 completion not marked');
 await expect(page.locator('#chat-messages')).toContainText('135 lb · RPE 7');
});

test('editing legacy history never confirms unmarked sets and preserves explicit negative evidence across draft recovery',async({page})=>{
 await page.goto('/');await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(async()=>{
  data.workouts=[{id:'completion-edit',date:today(),notes:'Synthetic legacy',exercises:[{name:'Bench Press',type:'strength',sets:[
    {weight:60,reps:5,rpe:7,completed:true},{weight:60,reps:4,rpe:8},{weight:60,reps:3,rpe:9,done:false}
  ]}]}];
  await persistNow(data);clearWorkoutForm(true);editWorkout('completion-edit');
 });
 const checks=page.locator('#exercise-rows .set-done-check');
 await expect(checks).toHaveCount(3);
 expect(await checks.evaluateAll(nodes=>nodes.map(n=>n.checked))).toEqual([true,false,false]);
 await page.evaluate(()=>saveLoggerDraft());await page.reload();
 await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 expect(await checks.evaluateAll(nodes=>nodes.map(n=>n.checked))).toEqual([true,false,false]);
 await page.evaluate(()=>reviewWorkout());await expect(page.locator('.review-set-list li')).toHaveCount(3);
 await expect(page.locator('.review-set-list li').nth(2)).toContainText('Previously marked incomplete');
 await page.locator('#confirm-workout-save').click();await expect(page.locator('#workout-review')).toBeHidden();
 expect(await page.evaluate(()=>data.workouts[0].exercises[0].sets.map(s=>s.done))).toEqual([true,undefined,false]);
});
