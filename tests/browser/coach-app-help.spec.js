const {test,expect}=require('playwright/test');
const {waitForOfflineReady}=require('./helpers/offline-ready');
const {showCoachOptions}=require('./helpers/coach-options');

async function fullAsk(page,text){
 await page.locator('#chat-input').fill(text);
 await page.locator('#chat-send-btn').click();
 await expect(page.locator('#chat-send-btn')).toBeEnabled();
 return page.locator('#chat-messages .assistant').last();
}

test('cached companion answers app navigation offline and does not write workouts',async({browser,browserName})=>{
 const host=await require('./helpers/offline-origin').start();
 const context=await browser.newContext({serviceWorkers:'allow',viewport:{width:390,height:844}});
 const page=await context.newPage();
 try{
  await page.goto(host.origin);
  await waitForOfflineReady(page);
  await host.stop();
  if(browserName!=='webkit')await context.setOffline(true);
  expect((await page.reload()).fromServiceWorker()).toBe(true);
  await page.locator('#coach-companion-launcher').click();
  await page.locator('#cc-quick').getByRole('button',{name:'App help',exact:true}).click();
  await expect(page.locator('#cc-messages .assistant').last()).toContainText('Home starts or resumes a workout');
  await page.locator('#cc-input').fill('How do I import a spreadsheet screenshot?');
  await page.locator('#cc-form button').click();
  await expect(page.locator('#cc-messages .assistant').last()).toContainText('Spreadsheet screenshot');
  expect(await page.evaluate(()=>data.workouts.length)).toBe(0);
 }finally{await context.close();await host.stop();}
});

test('full Coach keeps app help local even when optional online chat is on',async({page})=>{
 await page.goto('/');
 await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(()=>{
  window.remoteCalls=0;
  LoadnoteCoachClient.availability=async()=>({online:true});
  LoadnoteCoachClient.ensureSignedIn=async()=>true;
  LoadnoteCoachClient.ask=async()=>{window.remoteCalls++;throw Error('App help should not use online chat');};
  showTab('coach');showSubTab('coach','co-chat');
 });
 await showCoachOptions(page,{quick:false});
 await page.locator('#coach-online-conversation').click();
 await expect(page.locator('#coach-online-conversation')).toHaveAttribute('aria-pressed','true');
 const before=await page.evaluate(()=>JSON.stringify(data));
 await expect(await fullAsk(page,'How do I make a backup?')).toContainText('Export JSON backup');
 await expect(await fullAsk(page,'How do I switch from kg to lb?')).toContainText('Weight display');
 const training=await fullAsk(page,'What does RPE mean?');
 await expect(training).toContainText('RPE');
 await expect(training).not.toContainText('Loadnote app help');
 expect(await page.evaluate(()=>window.remoteCalls)).toBe(0);
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
});

test('cached Coach reviews imported progress and accessory tonnage without a model or network',async({browser,browserName})=>{
 const host=await require('./helpers/offline-origin').start();
 const context=await browser.newContext({serviceWorkers:'allow',viewport:{width:390,height:844}});
 const page=await context.newPage();
 try{
  await page.goto(host.origin);
  await waitForOfflineReady(page);
  await host.stop();
  if(browserName!=='webkit')await context.setOffline(true);
  expect((await page.reload()).fromServiceWorker()).toBe(true);
  await page.clock.install({time:new Date('2026-12-20T12:00:00Z')});
  await page.evaluate(()=>{
   LoadnoteWeekStart.set(6);
   const catalog=[['s','Competition Squat'],['b','Competition Bench'],['a','Cable Row']].map(([id,name])=>({id:'volume-'+id,name,aliases:[]}));
   data.exerciseCatalog.push(...catalog);
   data.workouts.push(...['2026-11-22','2026-11-29','2026-12-06','2026-12-13'].map((date,i)=>({
    id:'volume-'+i,date,createdAt:'2026-12-19T18:00:00.000Z',historyImport:{kind:'spreadsheet',source:'screenshot'},
    exercises:catalog.map((e,j)=>({exerciseId:e.id,name:e.name,sets:[{weight:j===0?100+i*2.5:j===1?70:30,reps:5,rpe:j===1?null:7,done:true}]}))
   })));
  });
  const before=await page.evaluate(()=>JSON.stringify(data.workouts));
  await page.locator('#coach-companion-launcher').click();
  async function ask(text){
   await page.locator('#cc-input').fill(text);
   await page.locator('#cc-form button').click();
   return page.locator('#cc-messages .assistant').last();
  }
  await expect(await ask('Did my squat improve in my imported block?')).toContainText('Logged performance improved in this comparison');
  await expect(await ask('What about bench?')).toContainText('effort did not match or was missing');
  const volume=await ask('Review my accessory volume');
  await expect(volume).toContainText('All accessory work');
  await expect(volume).toContainText('2 sets / 10 reps');
  await expect(volume).toContainText('Review before changing volume');
  await expect(volume).toContainText('Recovery is unknown');
  await expect(volume).not.toContainText('Consider increasing');
  expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(before);
 }finally{await context.close();await host.stop();}
});

test('offline Coach checks draft numbers and only changes an empty exercise after confirmation',async({browser,browserName})=>{
 const host=await require('./helpers/offline-origin').start();
 const context=await browser.newContext({serviceWorkers:'allow',viewport:{width:390,height:844}});
 const page=await context.newPage();
 try{
  await page.goto(host.origin);await waitForOfflineReady(page);
  await host.stop();if(browserName!=='webkit')await context.setOffline(true);
  expect((await page.reload()).fromServiceWorker()).toBe(true);
  await page.evaluate(()=>{
   showTab('workouts');showSubTab('workouts','wo-log');setUnit('kg');
   const row=document.querySelector('#exercise-rows .ex-name');row.value='Competition Bench Test';
   data.exerciseCatalog.push({id:'test-swap',name:'Dumbbell Bench Test',aliases:[]});
   document.querySelector('#exercise-rows .set-weight').value='100';
   document.querySelector('#exercise-rows .set-reps').value='5';
  });
  const prior=await page.evaluate(()=>JSON.stringify(data.workouts));
  await page.locator('#logger-unit-lb').click();
  await expect(page.locator('#logger-unit-lb')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#exercise-rows .set-weight').first()).toHaveValue('220.46');
  await page.locator('#coach-companion-launcher').click();
  const bot=page.locator('#cc-messages .assistant');
  async function ask(text){await page.locator('#cc-input').fill(text);await page.locator('#cc-form button').click();return bot.last();}
  await expect(await ask('Check my entered numbers for Competition Bench Test')).toContainText('5 reps · 220.46 lb · RPE blank');
  const command='Swap Competition Bench Test for Dumbbell Bench Test';
  await expect(await ask(command)).toContainText('already has entered');
  await page.evaluate(()=>{for(const i of document.querySelectorAll('#exercise-rows input[type=number]'))i.value='';});
  await expect(await ask(command)).toContainText('The set rows will stay blank');
  await expect(page.locator('#exercise-rows .ex-name').first()).toHaveValue('Competition Bench Test');
  await bot.last().getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(bot.last()).toContainText('Nothing changed');
  await expect(await ask(command)).toContainText('The set rows will stay blank');
  await page.evaluate(()=>{document.querySelector('#exercise-rows .set-reps').value='3';});
  await bot.last().getByRole('button',{name:'Confirm swap'}).click();
  await expect(bot.last()).toContainText('I didn’t swap anything');
  await page.evaluate(()=>{document.querySelector('#exercise-rows .set-reps').value='';});
  await ask(command);
  await bot.last().getByRole('button',{name:'Confirm swap'}).click();
  await expect(page.locator('#exercise-rows .ex-name').first()).toHaveValue('Dumbbell Bench Test');
  await expect(page.locator('#exercise-rows .set-weight').first()).toHaveValue('');
  expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(prior);
 }finally{await context.close();await host.stop();}
});
