const {test,expect}=require('playwright/test');
test.beforeEach(async({page})=>{
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#exercise-rows .ex-name')).toHaveCount(1);
 await page.evaluate(()=>showTab('profile'));
 await expect(page.locator('#profile-appearance')).toBeVisible();
 await page.locator('#profile-appearance > summary').click();
});
test('preset themes and light/dark mode persist without rewriting workout history',async({page})=>{
 const before=await page.evaluate(()=>JSON.stringify(data.workouts));
 await page.locator('[data-appearance-palette="ocean"]').click();
 await expect(page.locator('[data-appearance-palette="ocean"]')).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--brand').trim())).toBe('#0369a1');
 await page.locator('[data-appearance-mode="dark"]').click();
 await expect(page.locator('body')).toHaveClass(/dark/);
 await expect(page.locator('#dark-toggle')).toContainText('☀️');
 expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(before);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#exercise-rows .ex-name')).toHaveCount(1);
 await expect(page.locator('body')).toHaveClass(/dark/);
 expect(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--brand').trim())).toBe('#0369a1');
 // The legacy header switch is deliberately hidden in the streamlined shell.
 // Use the visible Profile control rather than bypassing the intended navigation.
 await page.evaluate(()=>showTab('profile'));
 await page.locator('#profile-appearance > summary').click();
 await page.locator('[data-appearance-mode="light"]').click();
 await expect(page.locator('body')).not.toHaveClass(/dark/);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadnote-appearance-v1')));
 expect(saved.mode).toBe('light');
 expect(saved.palette).toBe('ocean');
});
test('system appearance follows live OS changes and reset restores original look',async({page})=>{
 await page.locator('[data-appearance-mode="system"]').click();
 await page.emulateMedia({colorScheme:'dark'});
 await expect(page.locator('body')).toHaveClass(/dark/);
 await page.emulateMedia({colorScheme:'light'});
 await expect(page.locator('body')).not.toHaveClass(/dark/);
 await page.locator('#appearance-reset').click();
 await expect(page.locator('[data-appearance-palette="indigo"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('[data-appearance-mode="light"]')).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>localStorage.getItem('loadnote-appearance-v1'))).toBeNull();
});
test('custom color stays legible on a narrow phone without horizontal overflow',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.locator('#appearance-custom-color').evaluate(el=>{el.value='#ffff00';el.dispatchEvent(new Event('change',{bubbles:true}));});
 await expect(page.locator('body')).not.toHaveClass(/dark/);
 const outcome=await page.evaluate(()=>{
  const button=document.querySelector('.appearance-preview-action');
  const styles=getComputedStyle(button),contrast=LoadnoteAppearance.contrast(styles.backgroundColor.startsWith('rgb')?'#'+styles.backgroundColor.match(/\d+/g).slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join(''):getComputedStyle(document.documentElement).getPropertyValue('--brand').trim(),'#ffffff');
  const box=document.querySelector('#profile-appearance').getBoundingClientRect();
  return {ratio:contrast,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,boxOverflow:box.right>innerWidth+1};
 });
 expect(outcome.ratio).toBeGreaterThanOrEqual(4.5);
 expect(outcome.overflow).toBe(false);
 expect(outcome.boxOverflow).toBe(false);
 await expect(page.locator('#appearance-status')).toContainText('saved');
});
test('active bottom navigation keeps outlined icons in every theme and display mode',async({page},info)=>{
 test.setTimeout(90000); // 60 real tab changes across all preset/mode combinations.
 await page.setViewportSize({width:390,height:844});
 const before=await page.evaluate(()=>JSON.stringify(data.workouts));
 for(const mode of ['light','dark'])for(const palette of ['indigo','ocean','emerald','crimson','amber','slate']){
  await page.evaluate(({mode,palette})=>{LoadnoteAppearance.set({mode,palette});applyDark();},{mode,palette});
  for(const tab of ['dashboard','workouts','prs','coach','profile']){
   const button=page.locator('#mobile-nav [data-tab="'+tab+'"]');await button.click();await expect(button).toHaveAttribute('aria-pressed','true');
   const icon=await button.locator('.mobile-nav-icon').evaluate(el=>{const svg=el.querySelector('svg'),s=getComputedStyle(svg);return {background:getComputedStyle(el).backgroundColor,fill:s.fill,stroke:s.stroke,color:getComputedStyle(el.closest('button')).color};});
   expect(icon.background).toBe('rgba(0, 0, 0, 0)');expect(icon.fill).toBe('none');expect(icon.stroke).toBe(icon.color);
  }
 }
 expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(before);
 await page.screenshot({path:info.outputPath('active-navigation-icons.png')});
});
test('Appearance title stays on one line while its description fits enlarged phone text',async({page},info)=>{
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  const summary=page.locator('#profile-appearance > summary');await summary.scrollIntoViewIfNeeded();
  const layout=await summary.evaluate(el=>{const b=el.querySelector('b'),small=el.querySelector('small'),range=document.createRange();range.selectNodeContents(b);const title=b.getBoundingClientRect(),description=small.getBoundingClientRect();return {lines:range.getClientRects().length,stacked:description.top>=title.bottom,overflow:el.scrollWidth>el.clientWidth+1,pageOverflow:document.documentElement.scrollWidth>innerWidth+1};});
  expect(layout.lines).toBe(1);expect(layout.stacked).toBe(true);expect(layout.overflow).toBe(false);expect(layout.pageOverflow).toBe(false);
 }
 await page.screenshot({path:info.outputPath('appearance-enlarged-text.png')});
});

test('welcome uses consistent text roles and emphasizes first workout over Dismiss',async({page},info)=>{
 await page.evaluate(()=>showTab('dashboard'));
 await expect(page.locator('#onboarding-card')).toBeVisible();
 const roles=await page.evaluate(()=>{
  const getSize=s=>getComputedStyle(document.querySelector(s)).fontSize;
  const sizes=[...document.querySelectorAll('#onboarding-card *')].filter(e=>e.getClientRects().length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>getComputedStyle(e).fontSize);
  return {heading:getSize('#onboarding-card h2'),primary:getSize('#first-workout-entry-label'),dismiss:getSize('#onboarding-card button[onclick="dismissOnboarding()"]'),hint:getSize('#first-workout-entry-description'),secondary:getSize('#onboarding-card [data-beginner-entry=help] b'),sizes:[...new Set(sizes)]};
 });
 expect(roles.heading).toBe('20px');expect(roles.primary).toBe('16px');expect(roles.dismiss).toBe('14px');expect(roles.secondary).toBe(roles.primary);expect(roles.hint).toBe('14px');
 expect(roles.sizes.every(s=>['14px','16px','20px'].includes(s))).toBe(true);
 await page.screenshot({path:info.outputPath('welcome-type-scale.png')});
});

test('shared type and control roles across Train, Progress, Coach and Profile are legible on phone',async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 const sizes=selectors=>page.evaluate(selectors=>selectors.map(selector=>{
  const e=document.querySelector(selector),s=getComputedStyle(e);
  return {size:s.fontSize,weight:s.fontWeight,radius:s.borderTopLeftRadius};
 }),selectors);
 await expect(page.locator('#profile-training-setup h2')).toBeVisible();
 const profile=await sizes(['#profile-training-setup h2','#profile-training-setup','#profile-edit-training']);
 await page.evaluate(()=>showTab('prs'));await expect(page.locator('#panel-prs .measure-hero h1')).toBeVisible();
 const progress=await sizes(['#panel-prs .measure-hero h1','#panel-prs .measure-hero']);
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat');});
 await expect(page.locator('.coach-chat-card h2')).toBeVisible();
 const coach=await sizes(['.coach-chat-card h2','.coach-chat-card','#chat-send-btn']);
 await page.evaluate(()=>{showTab('workouts');showSubTab('workouts','wo-log');});
 await expect(page.locator('#workout-mode-title')).toBeVisible();
 const train=await sizes(['#workout-mode-title','#workout-log-card','.set-weight']);
 expect([profile[0].size,coach[0].size,train[0].size]).toEqual(['20px','20px','20px']);
 expect(progress[0].size).toBe('26px');
 expect([profile[1].radius,progress[1].radius,coach[1].radius,train[1].radius]).toEqual(['16px','16px','16px','16px']);
 expect([profile[2].radius,coach[2].radius,train[2].radius]).toEqual(['12px','12px','12px']);
 expect(parseFloat(train[2].size)).toBeGreaterThanOrEqual(16); // Gym-mode number inputs intentionally remain larger.
 expect(await sizes(['#mobile-nav .mobile-nav-btn'])).toEqual([{size:'13px',weight:'600',radius:'12px'}]);
 const icon=await page.locator('#mobile-nav .mobile-nav-btn').first().locator('svg').boundingBox();
 expect(icon.width).toBe(23);expect(icon.height).toBe(23);
 await page.setViewportSize({width:320,height:740});await page.evaluate(()=>document.documentElement.style.fontSize='20px');
 for(const tab of ['dashboard','workouts','prs','coach','profile']){
  await page.locator('#mobile-nav [data-tab="'+tab+'"]').click();
  expect(await page.evaluate(()=>{
   const nav=document.getElementById('mobile-nav'),rect=nav.getBoundingClientRect();
   return document.documentElement.scrollWidth<=innerWidth+1&&[...nav.querySelectorAll('button')].every(b=>{
    const r=b.getBoundingClientRect(),label=b.lastElementChild;
    return r.left>=rect.left&&r.right<=rect.right+1&&r.height>=44&&label.scrollWidth<=label.clientWidth+1;
   });
  })).toBe(true);
 }
 await page.screenshot({path:info.outputPath('visual-scale-enlarged.png')});
});
