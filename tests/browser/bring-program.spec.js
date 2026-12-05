const {test,expect}=require('playwright/test');

test.beforeEach(async({page})=>{
 await page.clock.install({time:new Date('2026-12-05T15:00:00Z')});
 await page.goto('/');
 await expect(page.locator('.ex-name')).toHaveCount(1);
});

test('Home imports pasted spreadsheet cells, previews exact first week and saves without scheduling',async({page})=>{
 await expect(page.getByRole('button',{name:'Log your first workout'})).toBeVisible();
 await page.evaluate(()=>{data.exerciseCatalog.push({id:'pilot-bench',name:'Competition Bench Press',aliases:['Competition Bench']});});
 await page.getByRole('button',{name:/Bring my program/}).click();
 const d=page.locator('#custom-program-dialog');
 await expect(d.getByRole('heading',{name:'Bring my program'})).toBeVisible();
 await expect(d.locator('#custom-paste')).toBeFocused();
 await d.getByLabel(/Paste CSV/).fill([
  'Day\tExercise\tWeek\tSets\tReps\tLoad\tUnit\tRPE',
  'Fri\tCompetition Bench\t1\t3\t5\t185\tlbs\t8',
  '2\tPaused Safety Bar Squat\t2\t2\t4\t100\tkg\t7',
 ].join('\n'));
 await d.getByRole('button',{name:'Read pasted plan'}).click();
 await expect(d.locator('#custom-import-info')).toContainText('2 rows extracted locally');
 await d.locator('#custom-unit').selectOption('lb');
 await d.getByRole('button',{name:/Preview week one/}).click();
 const preview=d.locator('#custom-preview-result');
 await expect(preview).toContainText('Week 1 preview and full plan');
 const weeks=preview.locator('.custom-program-week-review > details');
 await expect(weeks.nth(0)).toHaveAttribute('open','');
 await expect(weeks.nth(0)).toContainText('Week 1 · Friday');
 await expect(weeks.nth(0)).toContainText('185');
 await expect(weeks.nth(1)).not.toHaveAttribute('open','');
 await expect(preview).toContainText('1 explicit lb · 1 explicit kg');
 await preview.getByText('Review movement matches (2)',{exact:true}).click();
 await expect(preview).toContainText('Paused Safety Bar Squat — Keep as a custom exercise');
 await expect(preview).toContainText('Competition Bench — Matches Competition Bench Press');
 await expect(d.getByRole('button',{name:'Save reviewed program'})).toBeDisabled();
 expect(await page.evaluate(()=>[data.customPrograms.length,data.scheduledSessions.length])).toEqual([0,0]);
 await d.locator('#custom-confirm').check();
 await d.locator('#custom-unit').selectOption('kg');
 await expect(d.locator('#custom-confirm')).toHaveCount(0);
 await d.getByRole('button',{name:/Preview week one/}).click();
 await expect(d.getByRole('button',{name:'Save reviewed program'})).toBeDisabled();
 await d.locator('#custom-confirm').check();
 await d.getByRole('button',{name:'Save reviewed program'}).click();
 await expect(d).not.toBeVisible();
 await expect.poll(()=>page.evaluate(()=>({plans:data.customPrograms.length,scheduled:data.scheduledSessions.length,
  order:data.customPrograms[0]?.sessions.map(x=>[x.week,x.weekday,x.exercises[0].name,x.exercises[0].sets[0].weight])})))
  .toEqual({plans:1,scheduled:0,order:[[1,4,'Competition Bench',83.91],[2,1,'Paused Safety Bar Squat',100]]});
});

test('Home CSV review rejects an invalid unit without silently using the default',async({page})=>{
 await page.getByRole('button',{name:/Bring my program/}).click();
 const d=page.locator('#custom-program-dialog');
 await d.locator('#custom-upload').setInputFiles({name:'powerlifting-plan.csv',mimeType:'text/csv',buffer:Buffer.from('Week,Day,Exercise,Sets,Reps,Weight,Unit\n1,Thu,Squat,2,3,95,stone')});
 await expect(d.locator('#custom-import-info')).toContainText('1 rows extracted locally');
 await d.getByRole('button',{name:/Preview week one/}).click();
 await expect(d.locator('#custom-error')).toContainText('Load unit must be explicitly reviewed as kg or lb');
 await expect(d.locator('[data-field="unit"]')).toHaveValue('stone');
 await d.locator('[data-field="unit"]').selectOption('kg');
 await expect(d.locator('[data-field="day"]')).toHaveValue('Thursday');
 await d.getByRole('button',{name:/Preview week one/}).click();
 await expect(d.locator('#custom-preview-result')).toContainText('1 explicit kg');
 expect(await page.evaluate(()=>[data.customPrograms.length,data.scheduledSessions.length])).toEqual([0,0]);
});

test('after starting a workout, Home still offers the local program shortcut and dismissing leaves no blank draft',async({page})=>{
 const d=page.locator('#custom-program-dialog');
 await page.getByRole('button',{name:/Bring my program/}).click();
 await d.getByRole('button',{name:'Close',exact:true}).click();
 await expect(d).not.toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('loadnote:custom-program-studio-draft:v1'))).toBeNull();
 await page.getByRole('button',{name:'Log your first workout'}).click();
 await page.locator('#tab-dashboard:visible,#mobile-nav [data-tab="dashboard"]:visible').click();
 await page.getByRole('button',{name:'Bring my program',exact:true}).click();
 await expect(d).toBeVisible();
});

test('import pagination preserves literal exercise text across page and week controls',async({page})=>{
 await page.getByRole('button',{name:/Bring my program/}).click();
 const d=page.locator('#custom-program-dialog');
 const name='Bench <review> & notes';
 const rows=['Week,Day,Exercise,Sets,Reps,Weight,Unit'];
 for(let week=1;week<=16;week++) rows.push(week+',Monday,'+(week===16?name:'Squat')+',3,5,100,kg');
 await d.locator('#custom-paste').fill(rows.join('\n'));
 await d.getByRole('button',{name:'Read pasted plan'}).click();
 const editor=d.locator('#custom-quick-editor');
 await editor.locator('summary').first().click();
 const pages=d.locator('#custom-pages');
 const jump=d.locator('#custom-jump-week');
 await expect(pages).toContainText('Page 1 of 2');
 await expect(pages.getByRole('button',{name:'Previous'})).toBeDisabled();
 await pages.getByRole('button',{name:'Next'}).click();
 await expect(pages).toContainText('Page 2 of 2');
 await expect(pages.getByRole('button',{name:'Next'})).toBeDisabled();
 await expect(d.locator('[data-custom-row="15"] [data-field="exercise"]')).toHaveValue(name);
 await expect(d.locator('[data-custom-row="15"] .custom-program-row-head')).toContainText(name);
 await expect(d.locator('[data-custom-row="15"] review')).toHaveCount(0);
 await jump.selectOption('1');
 await expect(pages).toContainText('Page 1 of 2');
 await jump.selectOption('16');
 await expect(d.locator('[data-custom-row="15"] [data-field="exercise"]')).toHaveValue(name);
 expect(await page.evaluate(()=>[data.customPrograms.length,data.scheduledSessions.length])).toEqual([0,0]);
});
