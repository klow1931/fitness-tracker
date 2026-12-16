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
