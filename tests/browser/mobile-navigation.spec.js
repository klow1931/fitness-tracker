const {test,expect}=require('playwright/test');
test.beforeEach(async({page},info)=>{
 test.skip(info.project.name==='desktop-chromium','Bottom navigation is mobile-only');
 await page.addInitScript(()=>{
  const viewport=new EventTarget();Object.assign(viewport,{width:390,height:844,scale:1,offsetTop:0,offsetLeft:0});
  Object.defineProperty(window,'visualViewport',{configurable:true,value:viewport});
  window.resizeVisualViewport=values=>{Object.assign(viewport,values);viewport.dispatchEvent(new Event('resize'));};
 });
 await page.goto('/');await expect(page.locator('.ex-name')).toHaveCount(1);
});
test('browser chrome, zoom and repeated navigation cannot strand the bottom menu',async({page})=>{
 const nav=page.locator('#mobile-nav');
 await page.evaluate(()=>resizeVisualViewport({height:550}));await expect(nav).toBeVisible();
 for(let n=0;n<3;n++)for(const name of ['Train','Coach','Profile','Home','Progress']){
  await nav.getByRole('button',{name,exact:true}).click();await expect(nav).toBeVisible();
 }
 await page.evaluate(()=>{resizeVisualViewport({width:844,height:390});window.dispatchEvent(new Event('resize'));window.dispatchEvent(new Event('pageshow'));});await expect(nav).toBeVisible();
 await nav.getByRole('button',{name:'Train',exact:true}).click();
 await page.locator('#train-launcher [data-train-primary="empty"]').click();
 await expect(page.locator('.set-reps')).toBeVisible();
 await page.locator('.set-reps').focus();await page.evaluate(()=>resizeVisualViewport({width:390,height:400,scale:1.5}));await expect(nav).toBeVisible();
});
test('keyboard hides controls only during editable focus and restores them after blur or navigation',async({page})=>{
 const nav=page.locator('#mobile-nav');await nav.getByRole('button',{name:'Train',exact:true}).click();
 await page.locator('#train-launcher [data-train-primary="empty"]').click();
 await expect(page.locator('.set-reps')).toBeVisible();
 await page.locator('.set-reps').focus();await page.evaluate(()=>resizeVisualViewport({height:500}));await expect(nav).toBeHidden();
 await page.locator('.set-reps').evaluate(e=>e.blur());await expect(nav).toBeVisible();
 // The keyboard's close animation may not have restored the viewport yet.
 await nav.getByRole('button',{name:'Coach',exact:true}).click();await expect(nav).toBeVisible();
 await page.evaluate(()=>{document.body.classList.add('mobile-keyboard-open');window.dispatchEvent(new Event('pageshow'));});await expect(nav).toBeVisible();
 await page.evaluate(()=>{document.body.classList.add('mobile-keyboard-open');document.dispatchEvent(new Event('visibilitychange'));});await expect(nav).toBeVisible();
 await nav.getByRole('button',{name:'Train',exact:true}).click();
 await page.locator('#train-launcher [data-train-primary="empty"]').click();
 await expect(page.locator('.set-reps')).toBeVisible();await page.locator('.set-reps').focus();
 await page.evaluate(()=>resizeVisualViewport({height:480}));await expect(nav).toBeHidden();
 await page.evaluate(()=>showTab('profile'));await expect(nav).toBeVisible();
});

test('v7.42 scaled tabs stay legible and quick Coach clears measured navigation in both themes',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.evaluate(()=>{resizeVisualViewport({width:320,height:740});document.documentElement.style.fontSize='20px';data.gymModeUserSet=true;});
 const nav=page.locator('#mobile-nav');
 for(const mode of ['light','dark']){
  await page.evaluate(m=>{LoadnoteAppearance.set({mode:m});applyDark();},mode);
  await expect.poll(()=>nav.locator('button').evaluateAll(buttons=>buttons.every(button=>{
   const label=button.lastElementChild,range=document.createRange();range.selectNodeContents(label);
   const r=button.getBoundingClientRect();
   return range.getClientRects().length===1&&r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth+1;
  }))).toBe(true);
  await nav.getByRole('button',{name:'Progress',exact:true}).click();
  const launcher=page.locator('#coach-companion-launcher');
  await launcher.click();
  const panel=page.getByRole('dialog',{name:'Coach Companion',exact:true});
  await expect(panel).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>{
   const p=document.getElementById('coach-companion-panel').getBoundingClientRect(),n=document.getElementById('mobile-nav').getBoundingClientRect();
   return p.bottom<=n.top+1&&p.top>=0&&document.documentElement.scrollWidth<=innerWidth+1;
  })).toBe(true);
  const close=panel.getByRole('button',{name:'Close Coach Companion'});
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  expect(await panel.evaluate(el=>el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Tab');await expect(close).toBeFocused();
  await page.keyboard.press('Escape');await expect(panel).toBeHidden();await expect(launcher).toBeFocused();
  await expect(nav).toBeVisible();
 }
});

test('v7.42 quick Coach send remains inside simulated keyboard viewport and preserves unsaved training offline',async({page,context})=>{
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{resizeVisualViewport({width:390,height:844,offsetTop:0,scale:1});data.gymModeUserSet=true;showTab('workouts');showSubTab('workouts','wo-log');fillWorkoutForm([{name:'Keyboard Bench',type:'strength',sets:[{weight:100,reps:5,rpe:8}]}],'',false);saveLoggerDraft();});
 const snapshot=()=>page.evaluate(()=>({workouts:JSON.stringify(data.workouts),scheduled:JSON.stringify(data.scheduledSessions),inputs:[...document.querySelectorAll('#exercise-rows input')].map(i=>i.type==='checkbox'?i.checked:i.value)}));
 const before=await snapshot();
 await context.setOffline(true);
 await page.locator('#coach-companion-launcher').click();
 const input=page.locator('#cc-input'),send=page.locator('#cc-form button');
 await input.fill('What does RPE mean?');await input.focus();
 await page.evaluate(()=>resizeVisualViewport({height:280,offsetTop:110}));
 await expect(page.locator('body')).toHaveClass(/coach-keyboard-open/);
 await expect(page.locator('#mobile-nav')).toBeHidden();
 await expect.poll(()=>page.evaluate(()=>{
  const b=document.querySelector('#cc-form button').getBoundingClientRect(),i=document.getElementById('cc-input').getBoundingClientRect(),p=document.getElementById('coach-companion-panel').getBoundingClientRect();
  const v=visualViewport;
  return p.top>=v.offsetTop&&p.bottom<=v.offsetTop+v.height&&b.bottom<=v.offsetTop+v.height&&b.top>=v.offsetTop&&i.bottom<=v.offsetTop+v.height&&b.height>=44&&i.height>=44&&parseFloat(getComputedStyle(document.getElementById('cc-input')).fontSize)>=16;
 })).toBe(true);
 await send.click();await expect(page.locator('#cc-messages .assistant').last()).toContainText('two more reps');
 await expect(page.locator('#cc-messages .user')).toHaveCount(1);
 expect(await snapshot()).toEqual(before);
 await input.fill('Unsent follow-up');
 await input.evaluate(el=>el.blur());await page.evaluate(()=>resizeVisualViewport({height:844,offsetTop:0}));
 await expect(page.locator('#mobile-nav')).toBeVisible();await expect(input).toHaveValue('Unsent follow-up');
 await expect(page.locator('#cc-quick')).toBeVisible();
 await page.locator('.cc-close').click();await expect(page.locator('#coach-companion-panel')).toBeHidden();
 expect(await snapshot()).toEqual(before);
});

test('v7.42 landscape keyboard hides the mobile menu and leaves composer and close reachable',async({page})=>{
 await page.setViewportSize({width:667,height:390});
 await page.evaluate(()=>resizeVisualViewport({width:667,height:390,offsetTop:0}));
 await page.locator('#mobile-nav').getByRole('button',{name:'Progress',exact:true}).click();
 await page.locator('#coach-companion-launcher').click();
 const panel=page.getByRole('dialog',{name:'Coach Companion',exact:true});
 await panel.locator('#cc-input').fill('App help');
 await page.evaluate(()=>resizeVisualViewport({height:190,offsetTop:20}));
 await expect(page.locator('#mobile-nav')).toBeHidden();
 await expect.poll(()=>panel.evaluate(p=>{
  const v=visualViewport,r=p.getBoundingClientRect(),send=p.querySelector('#cc-form button').getBoundingClientRect();
  return r.top>=v.offsetTop&&r.bottom<=v.offsetTop+v.height&&send.bottom<=r.bottom;
 })).toBe(true);
 await panel.locator('#cc-form button').click();await expect(panel.locator('.cc-msg.assistant').last()).toContainText('Home starts or resumes a workout');
 await panel.locator('.cc-close').click();await expect(panel).toBeHidden();await expect(page.locator('#mobile-nav')).toBeVisible();
});
