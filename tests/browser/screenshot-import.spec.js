const {test,expect}=require('playwright/test');

async function screenshot(page,lines){
 const encoded=await page.evaluate(lines=>{
  const canvas=document.createElement('canvas');canvas.width=1100;canvas.height=70+64*lines.length;
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='black';ctx.font='40px sans-serif';
  lines.forEach((line,i)=>ctx.fillText(line,35,65+i*64));
  return canvas.toDataURL('image/png').split(',')[1];
 },lines);
 return {name:'synthetic-training.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')};
}
async function open(page){
 await page.getByRole('button',{name:'Import from screenshot',exact:true}).click();
 return page.getByRole('dialog',{name:'Import from screenshot',exact:true});
}
const counts=page=>page.evaluate(()=>[data.workouts.length,data.customPrograms.length,data.scheduledSessions.length]);
test.beforeEach(async({page})=>{
 await page.goto('/');
 await expect(page.locator('.ex-name')).toHaveCount(1);
});
test('reads a local screenshot into reviewed workout history without guessing effort or overwriting history',async({page,context,baseURL})=>{
 const remote=[];
 await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===new URL(baseURL).origin)return route.continue();remote.push(url.href);return route.abort();});
 await page.locator('#tab-workouts:visible,#mobile-nav [data-tab="workouts"]:visible').click();
 await page.getByRole('button',{name:'Workout history',exact:true}).click();
 await page.getByRole('button',{name:'Import completed workouts',exact:true}).click();
 const history=page.getByRole('dialog',{name:'Import completed workouts',exact:true});
 const picture=await screenshot(page,['2025-11-09','Bench Press 5 reps @ 185 lb RPE 8','Bench Press 4 reps @ 185 lb']);
 const d=await open(page);
 await d.getByLabel('Choose screenshot').setInputFiles(picture);
 await expect(d.getByRole('status')).toContainText('Text ready',{timeout:25000});
 await d.getByText('View original screenshot',{exact:true}).click();
 const preview=d.getByRole('img',{name:'Original import screenshot'});
 await expect(preview).toBeVisible();
 expect(await preview.evaluate(canvas=>Array.from(canvas.getContext('2d').getImageData(0,0,1,1).data))).toEqual([255,255,255,255]);
 await expect(d.getByRole('textbox')).toHaveValue(/185\s+[lI]b\s+RPE\s+8/);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 await d.getByRole('checkbox').check();
 await d.getByRole('textbox').fill('2025-11-09\nBench Press 5 reps @ 185 lb RPE 8\nBench Press 4 reps @ 185 lb');
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 await d.getByRole('checkbox').check();
 await d.getByRole('button',{name:'Continue to import review'}).click();
 await history.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(history).toContainText('1 completed set(s) have no RPE');
 expect(await counts(page)).toEqual([0,0,0]);
 await history.getByRole('checkbox').check();
 await history.getByRole('button',{name:'Add 1 workout'}).click();
 await expect(history).not.toBeVisible();
 expect(await counts(page)).toEqual([1,0,0]);
 expect(await page.evaluate(()=>data.workouts[0].exercises[0].sets.map(s=>[s.reps,s.weight,s.rpe??null]))).toEqual([[5,83.91,8],[4,83.91,null]]);
 expect(await page.evaluate(()=>data.workouts[0].historyImport.source)).toBe('screenshot');
 expect(remote.filter(url=>/tesseract|traineddata|ocr-worker|ocr-core/.test(url))).toEqual([]);
});

test('reads a screenshot into Program Studio without scheduling, preserving a correction and allowing cancel',async({page})=>{
 await page.getByRole('button',{name:/Bring my program/}).click();
 const program=page.getByRole('dialog').filter({has:page.getByRole('heading',{name:'Bring my program'})});
 let d=await open(page);
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await counts(page)).toEqual([0,0,0]);
 d=await open(page);
 await d.getByLabel('Choose screenshot').setInputFiles(await screenshot(page,['Week 1','Monday','Squat 3x5 @ 225 lb RPE 7']));
 await expect(d.getByRole('status')).toContainText('Text ready',{timeout:25000});
 // OCR may render the lowercase l as I or | on a different browser/font.
 // Verify the exercise and numbers, then correct the draft before saving.
 await expect(d.getByRole('textbox')).toHaveValue(/Squat\s+3x5\s+@\s+225\s+[lI|]b\s+RPE\s+7/);
 await d.getByRole('textbox').fill('Week 1\nMonday\nSquat 3x5 @ 235 lb RPE 7');
 await d.getByRole('checkbox').check();
 await d.getByRole('button',{name:'Continue to import review'}).click();
 await expect(program.locator('#custom-import-info')).toContainText('1 rows extracted locally from Screenshot');
 await program.getByRole('button',{name:/Preview week one/}).click();
 await expect(program.locator('#custom-preview-result')).toContainText('235');
 expect(await counts(page)).toEqual([0,0,0]);
 await program.locator('#custom-confirm').check();
 await program.getByRole('button',{name:'Save reviewed program'}).click();
 await expect.poll(()=>counts(page)).toEqual([0,1,0]);
});

async function spreadsheet(page){
 const encoded=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=1850;canvas.height=950;
  const c=canvas.getContext('2d'),start=35,widths=[278,224,236,262,262,262,262];
  c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);
  let y=25;
  const band=(label,color)=>{
   c.fillStyle=color;c.fillRect(start,y,1786,34);
   c.font='bold 23px Arial';c.fillStyle='black';c.textAlign='center';c.fillText(label,925,y+25);y+=34;
  };
  const row=(cells,fill)=>{
   let x=start;
   for(let i=0;i<widths.length;i++){
    c.fillStyle=fill;c.fillRect(x,y,widths[i],36);
    c.strokeStyle='#9b9b9b';c.strokeRect(x,y,widths[i],36);
    c.fillStyle='black';c.font='22px Arial';c.textAlign='center';c.fillText(cells[i]||'',x+widths[i]/2,y+25);x+=widths[i];
   }
   y+=36;
  };
  const rest=[['Support Row','3x8','RPE 7','75x8, 75x8, 75x8','','85x8, 85x8, 85x8','No'],
   ['Side Plank','3xMax','',' :45, :35, :30','',' :45, :40, :40','No']];
  for(let d=1;d<=5;d++){
   band('Day '+d,'#00e4f2');
   if(d===1)row(['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'],'#e0e0e0');
   row(d===1?['Box Squat','1x5, 2x5','RPE 6.5','205, 185, 185','215, 195','','225, 205, 205']:d===2?['Flat Bench','3x6','RPE 7','105, 105, 105','','115, 115, 115','No']:['Pulldown','3x8','RPE 8','90, 90, 90','','95, 95, 95','No'],'#f5f5f5');
   for(const r of rest)row(r,'#f8f8f8');
  }
  return canvas.toDataURL('image/png').split(',')[1];
 });
 return {name:'synthetic-grid.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')};
}

test('reads a four-week spreadsheet screenshot as a grid, previews actuals and hands off without saving',async({page,context,baseURL})=>{
 test.setTimeout(80000);
 const remote=[];
 await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===new URL(baseURL).origin)return route.continue();remote.push(url.href);return route.abort();});
 await page.locator('#tab-workouts:visible,#mobile-nav [data-tab="workouts"]:visible').click();
 await page.getByRole('button',{name:'Workout history',exact:true}).click();
 await page.getByRole('button',{name:'Import completed workouts',exact:true}).click();
 const history=page.getByRole('dialog',{name:'Import completed workouts',exact:true});
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 await dialog.getByLabel('Choose screenshot').setInputFiles(await spreadsheet(page));
 await expect(dialog.getByRole('status')).toContainText('Grid ready',{timeout:55000});
 const grid=dialog.getByLabel('Review spreadsheet grid');
 await expect(grid).toHaveValue(/Week 1\tWeek 2\tWeek 3\tWeek 4/);
 await expect(grid).toHaveValue(/1\tBox Squat\t.*205,\s*185,\s*185\t215,\s*195\t\t225,\s*205,\s*205/);
 await dialog.getByLabel('Training weekdays in Day order').fill('Mon,Tue,Thu,Fri,Sat');
 await dialog.getByLabel('Monday of Week 1').fill('2025-11-03');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 await dialog.getByLabel(/For weight-only sets/).check();
 await dialog.getByRole('button',{name:'Preview spreadsheet'}).click();
 await expect(dialog).toContainText(/only 2 of 3 prescribed sets/);
 await expect(dialog).toContainText('Week 4 · Day 1 · Monday · 2025-11-24');
 const next=dialog.getByRole('button',{name:'Continue to import review'});
 await expect(next).toBeDisabled();
 const confirm=dialog.getByLabel(/I checked the exercises/);
 await confirm.check();
 await dialog.getByLabel('Default load unit').selectOption('kg');
 await expect(next).toBeDisabled();
 await dialog.getByLabel('Default load unit').selectOption('lb');
 await dialog.getByRole('button',{name:'Preview spreadsheet'}).click();
 await confirm.check();
 await next.click();
 await history.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(history).toContainText(/completed set\(s\) have no RPE/);
 expect(await counts(page)).toEqual([0,0,0]);
 expect(remote.filter(url=>/traineddata|ocr-worker|ocr-core/.test(url))).toEqual([]);
});

test('reviews a pasted spreadsheet grid as program targets without importing logged extras or scheduling',async({page})=>{
 await page.getByRole('button',{name:/Bring my program/}).click();
 const program=page.getByRole('dialog').filter({has:page.getByRole('heading',{name:'Bring my program'})});
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 await dialog.getByLabel('Review spreadsheet grid').fill([
  'Day\tLift\tRep Scheme\tStarting Weight\tWeek 1\tWeek 2',
  '1\tBox Squat\t1x5, 2x5\tRPE 6\t205, 185, 185\tNo',
  '2\tBike\t25 minutes\t\t25 min\tNo'
 ].join('\n'));
 await dialog.getByLabel('Training weekdays in Day order').fill('Mon,Wed');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 await dialog.getByRole('button',{name:'Preview spreadsheet'}).click();
 await expect(dialog).toContainText('3 import rows across 2 sessions');
 await dialog.getByText('Week 1 · Day 1 · Monday',{exact:true}).click();
 await expect(dialog).toContainText('205 lb × 5 @RPE 6');
 await dialog.getByLabel(/I checked the exercises/).check();
 await dialog.getByRole('button',{name:'Continue to import review'}).click();
 await expect(program.locator('#custom-import-info')).toContainText('3 rows extracted locally from Screenshot');
 expect(await counts(page)).toEqual([0,0,0]);
});

test('finds and jumps to a missing lift before continuing',async({page})=>{
 await page.getByRole('button',{name:/Bring my program/}).click();
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 const editor=dialog.getByLabel('Review spreadsheet grid');
 const header='Day|Lift|Rep Scheme|Starting Weight|Week 1',source=header+'\n1||1x5||185';
 await editor.fill(source);
 await dialog.getByLabel('Training weekdays in Day order').fill('Tues');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 await dialog.getByRole('button',{name:'Preview spreadsheet'}).click();
 await expect(dialog).toContainText(/Day 1.*grid line 2.*lift name missing/);
 const next=dialog.getByRole('button',{name:'Continue to import review'});
 await expect(next).toBeDisabled();
 await dialog.getByRole('button',{name:/Go to cell: Day 1/}).click();
 await expect(editor).toBeFocused();
 expect(await editor.evaluate(el=>el.selectionStart)).toBe(header.length+3);
 await page.keyboard.insertText('Squat');
 await dialog.getByRole('button',{name:'Preview spreadsheet'}).click();
 await expect(dialog).toContainText('1 import row across 1 session');
 await dialog.getByLabel(/I checked the exercises/).check();
 await expect(next).toBeEnabled();
 expect(await counts(page)).toEqual([0,0,0]);
});
