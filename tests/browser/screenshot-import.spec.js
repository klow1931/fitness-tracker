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
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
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

async function spreadsheet(page,cropped=false){
 const encoded=await page.evaluate(cropped=>{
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
  const rest=[['Dumbbell Row','3x8','RPE 7','75x8, 75x8, 75x8','','85x8, 85x8, 85x8','No'],
   ['Side Plank','3xMax','',' :45, :35, :30','',' :45, :40, :40','No']];
  for(let d=1;d<=5;d++){
   if(d!==1||!cropped)band('Day '+d,'#00e4f2');
   if(d===1)row(['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'],'#e0e0e0');
   row(d===1?['Box Squat','1x5, 2x5','RPE 6.5','205, 185, 185','215, 195','','225, 205, 205']:d===2?['Bench Press','3x6','RPE 7','105, 105, 105','','115, 115, 115','No']:['Lat Pulldown','3x8','RPE 8','90, 90, 90','','95, 95, 95','No'],'#f5f5f5');
   for(const r of rest)row(r,'#f8f8f8');
  }
  return canvas.toDataURL('image/png').split(',')[1];
 },cropped);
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
 if(await dialog.getByLabel(/I explicitly approve excluding/).isVisible())await dialog.getByLabel(/I explicitly approve excluding/).check();
 await next.click();
 await history.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(history).toContainText(/completed set\(s\) have no RPE/);
 expect(await counts(page)).toEqual([0,0,0]);
 expect(remote.filter(url=>/traineddata|ocr-worker|ocr-core/.test(url))).toEqual([]);
});

test('recovers a cropped Day 1 and requires confirmation before preview',async({page})=>{
 test.setTimeout(80000);
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 await dialog.getByLabel('Choose screenshot').setInputFiles(await spreadsheet(page,true));
 const recovered=dialog.getByRole('checkbox',{name:/rows before Day 2 belong to Day 1/});
 await expect(recovered).toBeVisible({timeout:55000});
 await expect(dialog.getByRole('status')).toContainText('Full-image read only.');
 await expect(dialog.getByText(/screenshot cells to confirm before preview/)).toHaveCount(0);
 await expect(dialog.getByLabel('Review spreadsheet grid')).toHaveValue(/1\tBox Squat\t.*205,\s*185,\s*185\t215,\s*195\t\t225/);
 await dialog.getByLabel('Training weekdays in Day order').fill('Mon,Tue,Thu,Fri,Sat');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 const preview=dialog.getByRole('button',{name:'Preview spreadsheet'});
 await expect(preview).toBeDisabled();
 await recovered.check();
 await expect(preview).toBeEnabled();
 await preview.click();
 await expect(dialog).toContainText('Week 1 · Day 1 · Monday');
 await expect(dialog.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('automatically keeps week columns and can reread the same photo in another layout',async({page})=>{
 test.setTimeout(90000);
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const dialog=await open(page);
 const photo=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=330;
  const c=canvas.getContext('2d'),left=240,widths=[260,266,110,215,215,230,190];
  const width=widths.reduce((a,b)=>a+b,0);
  c.fillStyle='#fff';c.fillRect(0,0,2048,330);
  let y=17;
  function band(day){
   c.fillStyle='#00e4ef';c.fillRect(left,y,width,26);
   c.fillStyle='#111';c.textAlign='center';c.font='bold 18px monospace';
   c.fillText('Day '+day,left+width/2,y+18);y+=26;
  }
  function row(values,head=false){
   let x=left;
   widths.forEach((w,i)=>{
    c.fillStyle=head?'#bcbcbc':i<3?'#dbe4f4':'#fff';
    c.fillRect(x,y,w,25);c.strokeStyle='#111';c.lineWidth=2.5;c.strokeRect(x,y,w,25);
    c.fillStyle='#111';c.font=head?'bold 12px monospace':'15px monospace';c.textAlign='center';
    c.fillText(values[i]||'',x+w/2,y+17);x+=w;
   });
   y+=25;
  }
  band(1);
  row(['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'],true);
  row(['Box Squat','1x5, 2x5','RPE 7','205, 185, 185','','215, 195, 195','225, 205, 205']);
  row(['Chin Up','3x6','RPE 8','No','25x6, 25x6, 25x6','No','No']);
  band(2);
  row(['Side Plank','3xMax','',' :45, :35, :30','',' :45, :40, :40','No']);
  row(['Bench Press','3x6','RPE 8','95, 95, 95','100, 100, 100','','105, 105, 105']);
  return canvas.toDataURL('image/png').split(',')[1];
 });
 await dialog.getByLabel('Choose screenshot').setInputFiles({name:'synthetic-wide-sheet.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 await expect(dialog.getByRole('status')).toContainText('Spreadsheet layout detected',{timeout:40000});
 await expect(dialog.getByLabel('Review spreadsheet grid')).toHaveValue(/Week 1\tWeek 2\tWeek 3\tWeek 4/);
 await expect(dialog.getByLabel('Review spreadsheet grid')).toHaveValue(/1\tBox Squat\t.*205,\s*185,\s*185\t\t215,\s*195,\s*195/);
 await expect(dialog.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 await expect(dialog.getByRole('status')).toHaveText(/Grid ready\./,{timeout:40000});
 await expect(dialog.getByLabel('Review spreadsheet grid')).toHaveValue(/Box Squat/);
 expect(await counts(page)).toEqual([0,0,0]);
});

test('shows conflicting OCR values and the original cell, then asks for only missing reps',async({page})=>{
 await page.evaluate(()=>{
  const format=window.LoadnoteScreenshotImport,head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
  const rows=()=>[head,['1','Box Squat','1x5, 2x5','','301','','125 kg x 4','No'],['1','Chin Up','3x6','','No','','No','No'],
   ['2','Side Plank','3xMax','','No','','No','No'],['2','Bench Press','3x6','','No','','No','No']];
  // Geometry and crop are real; OCR outputs are injected to force a known digit conflict.
  // Exercise the raw OCR fallback when the optional second model abstains.
  // The dedicated refined-line test below uses actual fixed pixels and both models.
  window.LoadnoteScreenshotLines.chooseRefined=()=>null;
  window.LoadnoteScreenshotLines.chooseConsensus=()=>null;
  window.LoadnoteScreenshotLines.chooseIsolated=()=>null;
  let workers=0;
  window.Tesseract={createWorker:async()=>{
   const ordinal=++workers;let mode='',reads=0;
   return {setParameters:async params=>{if(params.tessedit_pageseg_mode)mode=params.tessedit_pageseg_mode;},recognize:async()=>{
    if(ordinal===1&&mode==='7')return {data:{text:++reads===1?'302':'',confidence:95}};
    if(ordinal===1&&mode==='13')return {data:{text:'305',confidence:95}};
    return {data:{blocks:[{}],text:'304'}};
   },terminate:async()=>{}};
  }};
  format.readGrid=()=>{const grid=rows();Object.defineProperty(grid,'physicalLayout',{value:true});return grid;};
  format.readGridTiles=(blocks,layout)=>{
   if(layout.pieces)return [['Day','Numeric detail'],...layout.pieces.map(()=>['1','303'])];
   const detail=rows();detail[1][4]='383';return detail;
  };
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot contains').selectOption({label:'A past program I completed'});
 const photo=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=158;
  const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];
  ctx.fillStyle='white';ctx.fillRect(0,0,1600,158);
  const row=(y,values)=>{
   ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,y,2,20);
   ctx.font='12px monospace';ctx.textAlign='center';
   values.forEach((v,i)=>ctx.fillText(v,left+edges[i]+100,y+14));
  };
  for(const base of [16,96]){
   ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);
   ctx.fillStyle='#111';ctx.fillRect(left,base,2,20);ctx.fillRect(left+1400,base,2,20);
  }
  row(36,['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4']);
  row(56,['Box Squat','1x5, 2x5','','303','','125 kg x 4','No']);
  row(76,['Chin Up','3x6','','No','','No','No']);
  row(116,['Side Plank','3xMax','','No','','No','No']);
  row(136,['Bench Press','3x6','','No','','No','No']);
  return canvas.toDataURL('image/png').split(',')[1];
 });
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 await dialog.getByLabel('Choose screenshot').setInputFiles({name:'dense-sheet.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 const preview=dialog.getByRole('button',{name:'Preview spreadsheet'});
 await expect(dialog.getByRole('img',{name:/Original cell: Week 1.*Box Squat/})).toBeVisible();
 await expect(preview).toBeDisabled();
 await expect(dialog.getByRole('button',{name:'Cell read: 383'})).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Individual cell: 302'})).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Full image: 301'})).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Numeric detail: 303'})).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Raw weight line: 305'})).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Refined line read: 303'})).toHaveCount(0);
 await expect(dialog.getByLabel('Corrected cell value').first()).toHaveValue('305');
 await dialog.getByRole('button',{name:'Read this cell again',exact:true}).click();
 await expect(dialog.getByRole('button',{name:'Focused cell: 304'})).toBeVisible();
 await expect(dialog.getByLabel('Review spreadsheet grid')).toHaveValue(/305/);
 await expect(preview).toBeDisabled();
 await dialog.getByRole('button',{name:'Numeric detail: 303'}).click();
 await dialog.getByLabel('Training week starts on').selectOption({label:'Sunday'});
 await dialog.getByLabel('Sunday of Week 1').fill('2026-11-08');
 await dialog.getByLabel('Training weekdays in Day order').fill('Sun,Tue');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 await preview.click();
 await dialog.getByLabel('Actual reps for set 1 (303 lb)').fill('3');
 await dialog.getByRole('button',{name:'Apply actual reps'}).click();
 await dialog.getByText('Week 1 · Day 1 · Sunday · 2026-11-08',{exact:true}).click();
 await expect(dialog).toContainText('303 lb × 3');
 await expect(dialog).not.toContainText('383 lb');
 await expect(dialog.getByText('Week 2 · Day 1 · Sunday · 2026-11-15',{exact:true})).toHaveCount(0);
 expect(await counts(page)).toEqual([0,0,0]);
});

test('does not align a dense close-up to Day 1 when the first visible band is Day 2',async({page})=>{
 await page.evaluate(()=>{
  const format=window.LoadnoteScreenshotImport;
  const rows=[['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'],
   ['1','Squat','1x3','','303','','308','No'],...['Bench','Row','Deadlift','Press'].map((lift,i)=>[String(i+2),lift,'1x3','','205','','210','No'])];
  Object.defineProperty(rows,'leadingDayCount',{value:1});
  format.readGrid=()=>rows;
  window.fixtureScreenshotPasses=0;
  window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>{
   window.fixtureScreenshotPasses++;return {data:{blocks:[{}]}};
  },terminate:async()=>{}})};
  format.readGridTiles=()=>[rows[0],['1','Squat','1x3','','383','','308','No']];
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const dialog=await open(page);
 const photo=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=231;
  const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];
  ctx.fillStyle='white';ctx.fillRect(0,0,1600,231);
  for(const base of [46,86,126,166]){
   ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);
   ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,base+20,2,20);
  }
  return canvas.toDataURL('image/png').split(',')[1];
 });
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 await dialog.getByLabel('Choose screenshot').setInputFiles({name:'dense-missing-day-1.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 await expect(dialog.getByRole('status')).toContainText('Full-image read only.');
 await expect(dialog.getByLabel(/rows before Day 2 belong to Day 1/)).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();
 await expect(dialog.getByLabel('Review spreadsheet grid')).toHaveValue(/303\t\t308/);
 await expect(dialog.getByLabel('Review spreadsheet grid')).not.toHaveValue(/383/);
 expect(await page.evaluate(()=>window.fixtureScreenshotPasses)).toBe(1);
 expect(await counts(page)).toEqual([0,0,0]);
});

test('reviews a pasted spreadsheet grid as program targets without importing logged extras or scheduling',async({page})=>{
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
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
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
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
 await dialog.getByRole('button',{name:/Edit only this cell: Day 1/}).click();
 await dialog.getByLabel('Cell value').fill('Squat');
 await dialog.getByRole('button',{name:'Apply and preview'}).click();
 await expect(editor).toHaveValue(header+'\n1|Squat|1x5||185');
 await expect(dialog).toContainText('1 import row across 1 session');
 await dialog.getByLabel(/I checked the exercises/).check();
 await expect(next).toBeEnabled();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('keeps Sunday as Day 1 through program preview and remembers the choice',async({page})=>{
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const program=page.getByRole('dialog').filter({has:page.getByRole('heading',{name:'Bring my program'})});
 await program.getByLabel('Week 1 start date').fill('2026-11-02');
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 const weekStart=dialog.getByLabel('Training week starts on');
 await weekStart.selectOption({label:'Sunday'});
 await dialog.getByLabel('Review spreadsheet grid').fill([
  'Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2',
  ...['Squat','Bench','Row','Deadlift','Press'].map((lift,i)=>[i+1,lift,'1x5','','185','190'].join('|'))
 ].join('\n'));
 await dialog.getByLabel('Training weekdays in Day order').fill('Sun,Tue,Wed,Thur,Fri');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 const preview=dialog.getByRole('button',{name:'Preview spreadsheet'});
 await preview.click();
 await expect(dialog).toContainText('Week 1 · Day 1 · Sunday');
 await expect(dialog).toContainText('Week 2 · Day 2 · Tuesday');
 const reviewed=dialog.getByLabel(/I checked the exercises/);
 const next=dialog.getByRole('button',{name:'Continue to import review'});
 await reviewed.check();
 await weekStart.selectOption({label:'Monday'});
 await expect(next).toBeDisabled();
 await preview.click();
 await expect(dialog).toContainText(/Day 2 \(Tuesday\).*Day 1 \(Sunday\)/);
 await weekStart.selectOption({label:'Sunday'});
 await preview.click();
 await reviewed.check();
 await next.click();
 await expect(program.getByLabel('Week 1 start date')).toHaveValue('2026-11-08');
 await program.getByRole('button',{name:/Preview week one/}).click();
 const sessions=program.locator('#custom-preview-result');
 await expect(sessions.getByText('2026-11-08 · Week 1 · Sunday',{exact:true})).toBeVisible();
 await expect(sessions.getByText('2026-11-10 · Week 1 · Tuesday',{exact:true})).toBeVisible();
 await expect(sessions).toContainText('2026-11-15 · Week 2 · Sunday');
 await program.getByLabel('Week 1 start date').fill('2026-11-02');
 const reopened=await open(page);
 await reopened.getByLabel('Screenshot layout').selectOption('grid');
 await expect(reopened.getByLabel('Training week starts on')).toHaveValue('6');
 expect(await counts(page)).toEqual([0,0,0]);
});

test('chooses a completed program from Bring my program and finds saved workouts by their original dates',async({page})=>{
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const dialog=await open(page);
 const purpose=dialog.getByLabel('Screenshot contains');
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 await dialog.getByLabel('Review spreadsheet grid').fill([
  'Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2',
  '1|Competition Squat|1x5|RPE 7|205x5|210x4',
  '2|Competition Bench|1x5|RPE 8|135|No'
 ].join('\n'));
 await dialog.getByLabel('Training week starts on').selectOption({label:'Sunday'});
 await dialog.getByLabel('Training weekdays in Day order').fill('Sun,Tue');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 const preview=dialog.getByRole('button',{name:'Preview spreadsheet'});
 const next=dialog.getByRole('button',{name:'Continue to import review'});
 await preview.click();
 await dialog.getByLabel(/I checked the exercises/).check();
 await expect(next).toBeDisabled();
 await dialog.getByLabel(/I explicitly approve excluding 1 unreadable/).check();
 await expect(next).toBeEnabled();
 await purpose.selectOption({label:'A past program I completed'});
 await expect(next).toBeDisabled();
 await dialog.getByLabel('Sunday of Week 1').fill('2025-11-09');
 await preview.click();
 await expect(dialog).toContainText('Week 2 · Day 1 · Sunday · 2025-11-16');
 await expect(dialog).toContainText('1 unclear entry omitted');
 await dialog.getByLabel(/I checked the exercises/).check();
 await expect(next).toBeDisabled();
 await dialog.getByLabel(/I explicitly approve excluding 1 unreadable/).check();
 await next.click();
 const history=page.getByRole('dialog',{name:'Import completed workouts',exact:true});
 await expect(history).toBeVisible();
 await history.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(history).toContainText('2 new workout(s)');
 await expect(history).toContainText('2 completed set(s) have no RPE');
 expect(await counts(page)).toEqual([0,0,0]);
 await history.getByLabel(/I checked these are completed workouts/).check();
 await history.getByRole('button',{name:'Add 2 workouts'}).click();
 await expect.poll(()=>counts(page)).toEqual([2,0,0]);
 const receipt=page.locator('#history-import-receipt');
 await expect(receipt).toContainText('2025-11-09 to 2025-11-16');
 await receipt.getByRole('button',{name:'Show these dates'}).click();
 await expect(page.locator('#history-from')).toHaveValue('2025-11-09');
 await expect(page.locator('#history-to')).toHaveValue('2025-11-16');
 await expect(page.locator('#workout-history')).toContainText('Competition Squat');
});

test('requires review of misread photo lift names and keeps other cells intact',async({page})=>{
 await page.evaluate(()=>{
  const rows=[['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2'],
   ['1','Rear Nelt Flu','1x10','','30x10',''],['1','Coach Row','1x6','','55x6','No']];
  Object.defineProperty(rows[1],'liftBounds',{value:{left:30,top:30,right:275,bottom:68}});
  window.LoadnoteScreenshotImport.readGrid=()=>rows;
  window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{blocks:[{}]}}),terminate:async()=>{}})};
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot contains').selectOption({label:'A past program I completed'});
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 await dialog.getByLabel('Choose screenshot').setInputFiles(await screenshot(page,['Day 1','Rear Delt Fly','Coach Row']));
 await expect(dialog.getByRole('status')).toContainText('Grid ready');
 await dialog.getByLabel('Training week starts on').selectOption({label:'Sunday'});
 await dialog.getByLabel('Sunday of Week 1').fill('2026-11-08');
 await dialog.getByLabel('Training weekdays in Day order').fill('Sun');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 await dialog.getByRole('button',{name:'Preview spreadsheet'}).click();
 const next=dialog.getByRole('button',{name:'Continue to import review'});
 await expect(next).toBeDisabled();
 await expect(dialog.getByRole('img',{name:'Original lift name: Rear Nelt Flu'})).toBeVisible();
 await dialog.getByRole('button',{name:'Use Rear Delt Fly'}).click();
 await expect(next).toBeDisabled();
 await dialog.getByRole('button',{name:'Keep as custom exercise'}).click();
 await dialog.getByText('Week 1 · Day 1 · Sunday · 2026-11-08',{exact:true}).click();
 await expect(dialog).toContainText('Rear Delt Fly: 30 lb × 10');
 await expect(dialog).toContainText('Coach Row: 55 lb × 6');
 await expect(dialog.getByText(/Week 2 · Day 1 · Sunday/)).toHaveCount(0);
 await dialog.getByLabel(/I checked the exercises/).check();
 await expect(next).toBeEnabled();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('identical photo labels retain distinct crops and can be corrected together or undone',async({page})=>{
 await page.evaluate(()=>{
  const rows=[['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2'],
   ['1','Rear Nelt Flu','1x10','','30x10',''],['1','Rear Nelt Flu','1x6','','55x6','No']];
  for(const i of [1,2])Object.defineProperty(rows[i],'liftBounds',{value:{left:30,top:30*i,right:150*i,bottom:30*i+25}});
  window.LoadnoteScreenshotImport.readGrid=()=>rows;
  window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{blocks:[{}]}}),terminate:async()=>{}})};
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 await dialog.getByLabel('Choose screenshot').setInputFiles(await screenshot(page,['Day 1','Rear Delt Fly','Rear Delt Fly']));
 await expect(dialog.getByRole('status')).toContainText('Grid ready');
 const grid=dialog.getByLabel('Review spreadsheet grid'),before=await grid.inputValue();
 await dialog.getByRole('button',{name:'Preview spreadsheet'}).click();
 const crops=dialog.getByRole('img',{name:'Original lift name: Rear Nelt Flu'});
 await expect(crops).toHaveCount(2);
 const widths=await crops.evaluateAll(nodes=>nodes.map(n=>n.width));
 expect(widths[0]).toBeLessThan(widths[1]);
 const all=dialog.getByLabel(/Apply to all 2 exact matches/).first();
 await expect(all).not.toBeChecked();
 const choose=dialog.getByRole('button',{name:'Use Rear Delt Fly'}).first();
 await choose.click();await expect(grid).toHaveValue(before.replace('Rear Nelt Flu','Rear Delt Fly'));
 await dialog.getByRole('button',{name:'Undo last name review (1 row)'}).click();
 await expect(grid).toHaveValue(before);
 await all.check();await choose.click();
 await expect(grid).toHaveValue(before.replaceAll('Rear Nelt Flu','Rear Delt Fly'));
 await dialog.getByRole('button',{name:'Undo last name review (2 rows)'}).click();
 await expect(grid).toHaveValue(before);await expect(crops).toHaveCount(2);
 await expect(dialog.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('repair one unreadable set and refresh the weekly totals without saving',async({page})=>{
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot contains').selectOption({label:'A past program I completed'});
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 const grid=dialog.getByLabel('Review spreadsheet grid');
 const raw='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2\n1|Competition Squat|3x5||205x5,2O5x5,185x5 RPE 7|No';
 await grid.fill(raw);
 await dialog.getByLabel('Training week starts on').selectOption({label:'Sunday'});
 await dialog.getByLabel('Sunday of Week 1').fill('2025-11-09');
 await dialog.getByLabel('Training weekdays in Day order').fill('Sun');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 await dialog.getByRole('button',{name:'Preview spreadsheet'}).click();
 await dialog.getByText(/Review by week · 1 unreadable/).click();
 await expect(dialog).toContainText('Week 2 · Sessions: 0 · Entries included: 0 · Skipped cells: 1');
 await dialog.getByRole('button',{name:'Check first flagged cell in Week 1'}).click();
 expect(await grid.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd))).toBe('205x5,2O5x5,185x5 RPE 7');
 const field=dialog.getByLabel('Correct set 2 · actual result');
 await expect(field).toHaveValue('2O5x5');
 await field.fill('205x5');
 await dialog.getByRole('button',{name:'Preview set corrections'}).click();
 await expect(grid).toHaveValue(raw.replace('2O5','205'));
 await dialog.getByText(/Review by week · 0 unreadable/).click();
 await expect(dialog).toContainText('Week 1 · Sessions: 1 · Entries included: 3');
 await expect(dialog.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('applies simultaneous set and rep corrections across the grid without losing drafts',async({page})=>{
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const dialog=await open(page);
 await dialog.getByLabel('Screenshot contains').selectOption({label:'A past program I completed'});
 await dialog.getByLabel('Screenshot layout').selectOption('grid');
 const grid=dialog.getByLabel('Review spreadsheet grid');
 await grid.fill('Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2\n1|Competition Bench|3x5||135x5,13Sx5,125 lb RPE 8|No\n2|Competition Squat|2x3||2O5x3,185 kg|');
 await dialog.getByLabel('Monday of Week 1').fill('2025-11-03');
 await dialog.getByLabel('Training weekdays in Day order').fill('Mon,Thu');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 await dialog.getByRole('button',{name:'Preview spreadsheet'}).click();
 const confirm=dialog.getByLabel(/I checked the exercises/),next=dialog.getByRole('button',{name:'Continue to import review'});
 await confirm.check();await expect(next).toBeDisabled();
 await dialog.getByLabel('I explicitly approve excluding 4 unreadable').check();await expect(next).toBeEnabled();
 await dialog.getByLabel('Correct set 2 · actual result').fill('135x5');
 await dialog.getByLabel('Actual reps for set 3 (125 lb)').fill('4');
 await dialog.getByLabel('Correct set 1 · actual result').fill('205x3');
 await dialog.getByLabel('Actual reps for set 2 (185 kg)').fill('3');
 await expect(next).toBeDisabled();
 // Editing preview options must not discard partially entered corrections.
 await dialog.getByLabel('Default load unit').selectOption('kg');
 await expect(dialog.getByLabel('Actual reps for set 3 (125 lb)')).toHaveValue('4');
 await dialog.getByLabel('Default load unit').selectOption('lb');
 await dialog.getByRole('button',{name:'Apply all corrections and preview'}).click();
 await expect(grid).toHaveValue(/135x5, 135x5, 125 lb × 4 RPE 8\|No\n2\|Competition Squat\|2x3\|\|205x3, 185 kg × 3\|$/);
 await expect(dialog.getByText(/Review by week · 0 unreadable/)).toBeVisible();
 await expect(dialog.getByLabel(/I explicitly approve excluding/)).toBeHidden();
 await expect(confirm).not.toBeChecked();await expect(next).toBeDisabled();
 await confirm.check();await expect(next).toBeEnabled();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('beginner Home reaches past spreadsheet review without a photo, saves only confirmed actuals and detects repeats',async({page,context,baseURL})=>{
 const external=[];
 await context.route('**/*',route=>{if(new URL(route.request().url()).origin===new URL(baseURL).origin)return route.continue();external.push(route.request().url());return route.abort();});
 await page.setViewportSize({width:390,height:844});
 const card=page.locator('#onboarding-card');
 await expect(card.locator('[data-beginner-entry] b')).toHaveText(['Log your first workout','Build a program','Import training']);
 const order=await card.locator('[data-beginner-entry]').evaluateAll(nodes=>nodes.every(n=>!!(n.compareDocumentPosition(document.getElementById('onboarding-unit-choice'))&Node.DOCUMENT_POSITION_FOLLOWING)));
 expect(order).toBe(true);
 const grid=['Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2','1|Competition Squat|1x5|RPE 7|205x5|210x4','2|Competition Bench|1x5|RPE 8||No'].join('\n');
 const fillGrid=async d=>{
  await expect(d.getByLabel('Choose screenshot')).toBeHidden();
  await expect(d.getByLabel('Review spreadsheet grid')).toBeFocused();
  await expect(d.getByLabel('Review spreadsheet grid')).toHaveValue('');
  await d.getByLabel('Review spreadsheet grid').fill(grid);
  await d.getByLabel('Training week starts on').selectOption({label:'Sunday'});
  await d.getByLabel('Training weekdays in Day order').fill('Sun,Tue');
  await d.getByLabel('Default load unit').selectOption('lb');
  await d.getByLabel('Sunday of Week 1').fill('2025-11-09');
  await d.getByRole('button',{name:'Preview spreadsheet'}).click();
  await expect(d).toContainText('Week 2 · Day 1 · Sunday · 2025-11-16');
  await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
  await d.getByLabel(/I checked the exercises/).check();
  await d.getByRole('button',{name:'Continue to import review'}).click();
 };
 await card.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=history]').click();
 await page.getByRole('button',{name:'Paste spreadsheet grid',exact:true}).click();
 let d=page.getByRole('dialog',{name:'Paste spreadsheet grid',exact:true});
 await expect(d).toContainText('No screenshot or photo is needed');
 // The History route fixes the destination before review.
 await d.getByLabel('Review spreadsheet grid').focus();
 await fillGrid(d);
 const history=page.getByRole('dialog',{name:'Import completed workouts',exact:true});
 await expect(history).toContainText('Spreadsheet grid ready');
 await history.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(history).toContainText('2 new workout(s)');
 await expect(history).toContainText('2 completed set(s) have no RPE');
 expect(await counts(page)).toEqual([0,0,0]);
 await history.getByLabel(/I checked these are completed workouts/).check();
 await history.getByRole('button',{name:'Add 2 workouts'}).click();
 await expect.poll(()=>counts(page)).toEqual([2,0,0]);
 const records=await page.evaluate(()=>data.workouts.map(w=>({date:w.date,source:w.historyImport.source??null,exercises:w.exercises.map(e=>[e.name,...e.sets.map(s=>[s.reps,s.rpe??null])])})));
 expect(records.map(w=>w.date).sort()).toEqual(['2025-11-09','2025-11-16']);
 expect(records.every(w=>w.source===null&&w.exercises.length===1)).toBe(true);
 expect(records.flatMap(w=>w.exercises.map(e=>e[1])).sort((a,b)=>a[0]-b[0])).toEqual([[4,null],[5,null]]);
 await page.getByRole('button',{name:'Import completed workouts',exact:true}).click();
 await history.getByRole('button',{name:'Paste spreadsheet grid',exact:true}).click();
 d=page.getByRole('dialog',{name:'Paste spreadsheet grid',exact:true});
 await fillGrid(d);
 await history.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(history).toContainText('2 exact duplicate');
 expect(await counts(page)).toEqual([2,0,0]);
 expect(external.filter(url=>/tesseract|traineddata|ocr-worker|ocr-core/i.test(url))).toEqual([]);
 expect(await page.evaluate(()=>typeof window.Tesseract)).toBe('undefined');
});

test('photo-free future grid uses existing plan review and cancel leaves training intact',async({page})=>{
 await page.locator('#onboarding-card').getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const program=page.locator('#custom-program-dialog');
 await program.getByRole('button',{name:'Paste spreadsheet grid',exact:true}).click();
 let d=page.getByRole('dialog',{name:'Paste spreadsheet grid',exact:true});
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(program.getByRole('button',{name:'Paste spreadsheet grid',exact:true})).toBeFocused();
 expect(await counts(page)).toEqual([0,0,0]);
 expect(await page.evaluate(()=>localStorage.getItem('loadnote:custom-program-studio-draft:v1'))).toBeNull();
 await program.getByRole('button',{name:'Paste spreadsheet grid',exact:true}).click();
 d=page.getByRole('dialog',{name:'Paste spreadsheet grid',exact:true});
 await expect(d.getByLabel('Spreadsheet contains')).toHaveValue('program');
 await d.getByLabel('Review spreadsheet grid').fill('Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2\n1|Competition Squat|1x5|RPE 7|205x5|210x4');
 await d.getByLabel('Training weekdays in Day order').fill('Mon');
 await d.getByLabel('Training week starts on').selectOption({label:'Monday'});
 await d.getByLabel('Default load unit').selectOption('lb');
 await d.getByRole('button',{name:'Preview spreadsheet'}).click();
 await expect(d).toContainText('1 unclear entry omitted');
 await d.getByLabel(/I checked the exercises/).check();
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 // The future plan has a 5-rep target; a four-rep result must be
 // explicitly corrected, not silently treated as the prescribed work.
 await d.getByLabel(/Correct set 1 · planned target/).fill('210x5');
 await d.getByRole('button',{name:'Preview set corrections'}).click();
 await expect(d).toContainText('2 import rows');
 await d.getByLabel(/I checked the exercises/).check();
 await d.getByRole('button',{name:'Continue to import review'}).click();
 await expect(program.locator('#custom-import-info')).toContainText('Pasted spreadsheet grid');
 await program.getByRole('button',{name:/Preview week one/}).click();
 await expect(program.locator('#custom-preview-result')).toContainText('Week 1');
 await expect(program.getByRole('button',{name:'Save reviewed program'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('optional remembered photo names survive reload as review-only suggestions and can be forgotten',async({page})=>{
 // Includes three full app launches and multiple screenshot previews.
 test.setTimeout(120000);
 const mock=async()=>page.evaluate(()=>{
  const rows=[['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2'],
    ['1','Rear Nelt Flu','1x10','','30x10','']];
  Object.defineProperty(rows[1],'liftBounds',{value:{left:30,top:30,right:150,bottom:68}});
  window.LoadnoteScreenshotImport.readGrid=()=>rows;
  window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{blocks:[{}]}}),terminate:async()=>{}})};
 });
 const start=async()=>{
  await mock();
  await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
  const d=await open(page);
  await d.getByLabel('Screenshot layout').selectOption('grid');
  await d.getByLabel('Choose screenshot').setInputFiles(await screenshot(page,['Day 1','Rear Delt Fly']));
  await expect(d.getByRole('status')).toContainText('Grid ready');
  await d.getByLabel('Training weekdays in Day order').fill('Mon');
  await d.getByLabel('Default load unit').selectOption('lb');
  await d.getByRole('button',{name:'Preview spreadsheet'}).click();
  return d;
 };
 let d=await start();
 const remember=()=>d.getByLabel('Remember this corrected name on this device');
 await expect(remember()).not.toBeChecked();
 await remember().check();
 await d.getByRole('button',{name:'Use Rear Delt Fly',exact:true}).click();
 await d.getByRole('button',{name:'Undo last name review (1 row)'}).click();
 await expect(remember()).not.toBeChecked();
 await remember().check();
 await d.getByRole('button',{name:'Use Rear Delt Fly',exact:true}).click();
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await page.evaluate(()=>window.LoadnoteScreenshotImport.readNameMemory(localStorage))).toEqual([]);
 await page.reload();
 d=await start();
 await remember().check();
 await d.getByRole('button',{name:'Use Rear Delt Fly',exact:true}).click();
 await d.getByLabel(/I checked the exercises/).check();
 await d.getByRole('button',{name:'Continue to import review'}).click();
 expect(await page.evaluate(()=>window.LoadnoteScreenshotImport.readNameMemory(localStorage))).toEqual([{from:'Rear Nelt Flu',to:'Rear Delt Fly'}]);
 await page.reload();
 d=await start();
 await expect(d.getByRole('button',{name:'Use remembered name: Rear Delt Fly'})).toBeVisible();
 await expect(d.getByLabel('Review spreadsheet grid')).toHaveValue(/Rear Nelt Flu.*30x10/);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 await d.getByRole('button',{name:'Use remembered name: Rear Delt Fly'}).click();
 await expect(d.getByLabel('Review spreadsheet grid')).toHaveValue(/Rear Delt Fly.*30x10/);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 await d.getByText('Remembered screenshot names · 1',{exact:true}).click();
 await d.getByRole('button',{name:'Forget remembered name Rear Nelt Flu'}).click();
 await expect(d.getByText('Remembered screenshot names · 0',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>window.LoadnoteScreenshotImport.readNameMemory(localStorage))).toEqual([]);
 expect(await counts(page)).toEqual([0,0,0]);
});

test('stale equal-weight corrections cannot move between exercises, weeks, or settings',async({page})=>{
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 await page.getByRole('button',{name:'Paste spreadsheet grid',exact:true}).click();
 const d=page.getByRole('dialog',{name:'Paste spreadsheet grid',exact:true});
 await d.getByLabel('Spreadsheet contains').selectOption('history');
 const grid=d.getByLabel('Review spreadsheet grid'),preview=d.getByRole('button',{name:'Preview spreadsheet',exact:true});
 const header='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2';
 const bench='1|Bench Press|1x5||135 lb|135 lb',squat='1|Squat|1x5||135 lb|135 lb';
 const original=[header,bench,squat].join('\n'),swapped=[header,squat,bench].join('\n');
 await grid.fill(original);
 await d.getByLabel('Monday of Week 1').fill('2025-11-03');
 await d.getByLabel('Training weekdays in Day order').fill('Mon');
 await d.getByLabel('Default load unit').selectOption('lb');
 const next=d.getByRole('button',{name:'Continue to import review'});
 const before=await counts(page);
 await preview.click();
 const first=d.getByLabel('Actual reps for set 1 (135 lb)').first();
 await first.fill('4');
 const assertStale=async(expected)=>{
  await expect(d.getByRole('alert')).toContainText('changed since this review');
  await expect(grid).toHaveValue(expected);
  await expect(first).toHaveValue('4');
  await expect(next).toBeDisabled();
  expect(await counts(page)).toEqual(before);
 };
 await grid.fill(swapped);
 await d.getByRole('button',{name:'Apply all corrections and preview'}).click();
 await assertStale(swapped);
 await d.getByRole('button',{name:/Edit only this cell:.*Squat/}).first().click();
 await expect(d.getByLabel('Cell value',{exact:true})).toHaveCount(0);
 await assertStale(swapped);
 const renamed=original.replace('Bench Press','Deadlift');
 await grid.fill(renamed);await preview.click();await assertStale(renamed);
 const moved=original.replace('Week 1|Week 2','Week 2|Week 1');
 await grid.fill(moved);await d.getByRole('button',{name:'Apply actual reps'}).first().click();await assertStale(moved);
 await grid.fill(original);
 // Every setting that changes the meaning of an entry must be reviewed again.
 await d.getByLabel('Default load unit').selectOption('kg');await preview.click();await assertStale(original);
 await d.getByLabel('Default load unit').selectOption('lb');
 await d.getByLabel('Monday of Week 1').fill('2025-11-10');await preview.click();await assertStale(original);
 await d.getByLabel('Monday of Week 1').fill('2025-11-03');
 await d.getByLabel('Training weekdays in Day order').fill('Tue');await preview.click();await assertStale(original);
 await d.getByLabel('Training weekdays in Day order').fill('Mon');
 await d.getByLabel('Training week starts on').selectOption({label:'Sunday'});await preview.click();await assertStale(original);
 await d.getByLabel('Training week starts on').selectOption({label:'Monday'});
 await d.getByLabel('For weight-only sets, I performed the prescribed reps.').check();await preview.click();await assertStale(original);
 await d.getByLabel('For weight-only sets, I performed the prescribed reps.').uncheck();
 await d.getByLabel('Spreadsheet contains').selectOption('program');await preview.click();await assertStale(original);
 await d.getByLabel('Spreadsheet contains').selectOption('history');
 // Restoring the exact review is safe; only Bench Press receives the correction.
 await d.getByRole('button',{name:'Apply all corrections and preview'}).click();
 const corrected=[header,bench.replace('135 lb|','135 lb × 4|'),squat].join('\n');
 await expect(grid).toHaveValue(corrected);
 await expect(next).toBeDisabled();
 expect(await counts(page)).toEqual(before);
 // Discarding stale proposals refreshes the new source, without transferring edits.
 await d.getByLabel('Actual reps for set 1 (135 lb)').first().fill('3');
 await grid.fill(swapped);await preview.click();
 await d.getByRole('button',{name:'Discard unapplied corrections'}).click();
 await expect(grid).toHaveValue(swapped);
 await expect(d.getByLabel('Actual reps for set 1 (135 lb)').first()).toHaveValue('');
 await expect(next).toBeDisabled();
 expect(await counts(page)).toEqual(before);
});

test('spreadsheet shorthand and duration correction retain valid work, skipped slots and dates',async({page})=>{
 test.setTimeout(120000);
 await page.locator('#onboarding-card').getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 await page.getByRole('button',{name:'Paste spreadsheet grid',exact:true}).click();
 const d=page.getByRole('dialog',{name:'Paste spreadsheet grid',exact:true});
 await d.getByLabel('Spreadsheet contains').selectOption('history');
 const grid=d.getByLabel('Review spreadsheet grid');
 const raw=['Day|Exercise|Sets / Reps|Start Load|Week #1|Week 2','Day 1|||||','|Bench Press|3x5||135x5 @8, skip, 125x4|135 kg x 5','|Side Plank Hold|3x:30||:30, :30, 30|'].join('\n');
 await grid.fill(raw);
 await d.getByLabel('Monday of Week 1').fill('2025-11-03');
 await d.getByLabel('Training weekdays in Day order').fill('Mon');
 await d.getByLabel('Default load unit').selectOption('lb');
 await d.getByRole('button',{name:'Preview spreadsheet'}).click();
 await expect(d).toContainText('2 exercise row(s) with a blank Day');
 await expect(d).toContainText('load units differ');
 await d.getByText(/Review by week · 1 unreadable/).click();
 await expect(d).toContainText('Entries included: 4 · Skipped cells: 0 · Skipped sets: 1');
 await expect(d.getByLabel(/Actual reps for set 3/)).toHaveCount(0);
 const duration=d.getByLabel('Correct set 3 · actual duration');
 await expect(duration).toHaveValue('30');
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 await duration.fill(':30');
 await d.getByRole('button',{name:'Preview set corrections'}).click();
 await expect(grid).toHaveValue(raw.replace(':30, :30, 30',':30, :30,:30'));
 await expect(d.getByText(/Review by week · 0 unreadable/)).toBeVisible();
 await d.getByText('Week 1 · Day 1 · Monday · 2025-11-03',{exact:true}).click();
 await expect(d).toContainText('Bench Press: 135 lb × 5 @RPE 8, 125 lb × 4');
 await expect(d).toContainText('Side Plank Hold: 30 sec, 30 sec, 30 sec');
 expect(await counts(page)).toEqual([0,0,0]);
 await d.getByLabel(/I checked the exercises/).check();
 await d.getByRole('button',{name:'Continue to import review'}).click();
 const history=page.getByRole('dialog',{name:'Import completed workouts',exact:true});
 await history.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(history).toContainText('2 new workout(s)');
 expect(await counts(page)).toEqual([0,0,0]);
 await history.getByLabel(/I checked these are completed workouts/).check();
 await history.getByRole('button',{name:'Add 2 workouts'}).click();
 await expect.poll(()=>counts(page)).toEqual([2,0,0]);
 const records=await page.evaluate(()=>data.workouts.map(w=>({date:w.date,exercises:w.exercises.map(e=>({name:e.name,sets:e.sets}))})));
 expect(records.map(w=>w.date).sort()).toEqual(['2025-11-03','2025-11-10']);
 expect(records.flatMap(w=>w.exercises.filter(e=>e.name==='Bench Press').flatMap(e=>e.sets)).length).toBe(3);
 expect(records.flatMap(w=>w.exercises.filter(e=>e.name==='Side Plank Hold').flatMap(e=>e.sets)).length).toBe(3);
});

test('dense ruled sheets use real cell geometry and preserve blanks without saving',async({page,context,baseURL})=>{
 test.setTimeout(180000);
 const remote=[];await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===new URL(baseURL).origin)return route.continue();remote.push(url.href);return route.abort();});
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page);
 // Freeze the identical synthetic raster, rather than letting host font
 // substitution change tiny Day/Week glyphs across browser runners.
 await d.getByLabel('Choose screenshot').setInputFiles(require('node:path').join(__dirname,'../fixtures/dense-synthetic-grid.png'));
 await expect(d.getByRole('status')).toContainText('Enlarged cells read in 10 physical exercise rows',{timeout:150000});
 const grid=await d.getByLabel('Review spreadsheet grid').inputValue();
 const rows=grid.split('\n').slice(1).map(r=>r.split('\t'));
 expect(rows.map(r=>r[0])).toEqual(['1','1','2','2','3','3','4','4','5','5']);
 expect(rows.every((r,i)=>r[i%2===0?5:6]==='')).toBe(true);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
 expect(remote.filter(u=>/ocr|traineddata|tesseract/i.test(u))).toEqual([]);
});

test('uneven columns and a cut-off tail recover complete rows with explicit confirmation',async({page,context,baseURL})=>{
 test.setTimeout(180000);
 const remote=[];await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===new URL(baseURL).origin)return route.continue();remote.push(url.href);return route.abort();});
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page);
 await d.getByLabel('Choose screenshot').setInputFiles(require('node:path').join(__dirname,'../fixtures/cropped-uneven-grid.png'));
 await expect(d.getByRole('status')).toContainText('Enlarged cells read in 10 physical exercise rows',{timeout:150000});
 await expect(d.getByRole('status')).toContainText('Spreadsheet layout detected');
 await expect(d.getByRole('status')).toContainText('bottom edge is cropped');
 const raw=await d.getByLabel('Review spreadsheet grid').inputValue(),rows=raw.split('\n').slice(1).map(r=>r.split('\t'));
 expect(rows.map(r=>r[0])).toEqual(['1','1','2','2','3','3','4','4','5','5']);
 expect(rows.every((r,i)=>r.length===8&&r[6]===''&&r[7]===''&&(i%2!==0||r[5]===''))).toBe(true);
 expect(raw).not.toContain('Partial Press');
 const cropped=d.getByRole('checkbox',{name:/bottom of this screenshot is cut off/});
 await expect(cropped).toBeVisible();await expect(cropped).not.toBeChecked();
 const preview=d.getByRole('button',{name:'Preview spreadsheet'});
 // Review the synthetic fixture's disputed cells; the separate cropped
 // edge acknowledgement must still be required after those are settled.
 let count=0;
 while(await d.getByRole('button',{name:/^Cell read:/}).count()){
  await d.getByRole('button',{name:/^Cell read:/}).first().click();if(++count>100)throw Error('Unexpected repeated review item');
 }
 await expect(preview).toBeDisabled();await cropped.check();await expect(preview).toBeEnabled();await cropped.uncheck();await expect(preview).toBeDisabled();
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);expect(remote.filter(u=>/ocr|traineddata|tesseract/i.test(u))).toEqual([]);
});

test('review individual numeric sets without retyping the full cell or accepting them silently',async({page})=>{
 test.setTimeout(180000);
 await page.evaluate(()=>{
  const format=window.LoadnoteScreenshotImport,original=format.combineDenseReadings;
  format.combineDenseReadings=(...args)=>{
   const result=original(...args),rows=result.rows;
   rows[1][4]='205, 185, 185';
   return {rows,issues:[{line:2,column:4,first:rows[1][4],options:[{label:'Cell read',value:'205, 185, 185'},{label:'Contrast read',value:'205, 195, 175'}],message:'Week 1 · Day 1 · synthetic list (grid line 2): screenshot readings differ.'}]};
  };
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page);
 await d.getByLabel('Choose screenshot').setInputFiles(require('node:path').join(__dirname,'../fixtures/dense-synthetic-grid.png'));
 await expect(d.getByRole('status')).toContainText('Enlarged cells read in 10 physical exercise rows',{timeout:150000});
 const grid=d.getByLabel('Review spreadsheet grid'),before=await grid.inputValue();
 await expect(d.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();
 await d.getByText('Review individual sets',{exact:true}).click();
 await expect(d.getByLabel('Set 1 reading')).toHaveValue('205');
 await expect(d.getByLabel('Set 2 reading')).toHaveValue('185');
 await d.getByRole('button',{name:'Set 2: 195',exact:true}).click();
 await expect(d.getByLabel('Set 2 reading')).toHaveValue('195');
 await expect(grid).toHaveValue(before);
 const apply=d.getByRole('button',{name:'Use reviewed sets'});
 await expect(apply).toBeDisabled();
 const checked=d.getByRole('checkbox',{name:'I checked each set against the original cell.'});
 await checked.check();await expect(apply).toBeEnabled();
 await d.getByLabel('Set 3 reading').fill('187');await expect(apply).toBeDisabled();
 await d.getByRole('button',{name:'Set 3: 185',exact:true}).click();
 await checked.check();await apply.click();
 const expected=before.split('\n');const row=expected[1].split('\t');row[4]='205, 195, 185';expected[1]=row.join('\t');
 await expect(grid).toHaveValue(expected.join('\n'));
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('pixel digit review corrects a consistent OCR zero error, but saves nothing',async({page})=>{
 await page.evaluate(()=>{
  const format=window.LoadnoteScreenshotImport,head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
  const rows=()=>[head,['1','Box Squat','1x5','','285, 298, 387','','125 kg x 4','No'],['1','Chin Up','3x6','','No','','No','No'],
   ['2','Side Plank','3xMax','','No','','No','No'],['2','Bench Press','3x6','','No','','No','No']];
  let mode='';
  window.Tesseract={createWorker:async()=>({setParameters:async p=>{if(p.tessedit_pageseg_mode)mode=p.tessedit_pageseg_mode;},
   recognize:async()=>mode==='7'||mode==='13'?{data:{text:'285, 298, 387',confidence:95}}:{data:{blocks:[{}],text:'285, 298, 387'}},terminate:async()=>{}})};
  format.readGrid=()=>{const grid=rows();Object.defineProperty(grid,'physicalLayout',{value:true});return grid;};
  format.readGridTiles=(blocks,layout)=>layout.pieces?[['Day','Numeric detail'],...layout.pieces.map(()=>['1','285, 298, 387'])]:rows();
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page);
 const glyph=require('../fixtures/screenshot-digit-synthetic.json')[0];
 const photo=await page.evaluate(glyph=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=158;
  const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];
  ctx.fillStyle='white';ctx.fillRect(0,0,1600,158);
  const row=(y,values)=>{
   ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,y,2,20);
   ctx.font='12px monospace';ctx.textAlign='center';
   values.forEach((v,i)=>ctx.fillText(v,left+edges[i]+100,y+14));
  };
  for(const base of [16,96]){
   ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);
   ctx.fillStyle='#111';ctx.fillRect(left,base,2,20);ctx.fillRect(left+1400,base,2,20);
  }
  row(36,['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4']);
  row(56,['Box Squat','1x5','','','','125 kg x 4','No']);
  // Use frozen synthetic pixels; no dependency on browser font rasterization.
  const image=ctx.createImageData(glyph.w,glyph.h);
  for(let i=0;i<glyph.gray.length;i++){const v=glyph.gray[i],k=4*i;image.data[k]=image.data[k+1]=image.data[k+2]=v;image.data[k+3]=255;}
  ctx.putImageData(image,left+edges[3]+100-Math.floor(glyph.w/2),60);
  row(76,['Chin Up','3x6','','No','','No','No']);
  row(116,['Side Plank','3xMax','','No','','No','No']);
  row(136,['Bench Press','3x6','','No','','No','No']);
  return canvas.toDataURL('image/png').split(',')[1];
 },glyph);
 await d.getByLabel('Screenshot layout').selectOption('grid');
 await d.getByLabel('Choose screenshot').setInputFiles({name:'synthetic-zero-grid.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 await expect(d.getByRole('status')).toContainText('Grid ready',{timeout:55000});
 const grid=d.getByLabel('Review spreadsheet grid');
 const before=await grid.inputValue();
 await expect(grid).toHaveValue(/1\tBox Squat\t1x5\t\t205, 290, 307\t\t125 kg x 4\tNo/);
 await expect(d.getByRole('button',{name:'Pixel digit read: 205, 290, 307',exact:true})).toBeVisible();
 await expect(d.getByRole('button',{name:'Cell read: 285, 298, 387',exact:true}).first()).toBeVisible();
 await expect(d.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();
 await d.getByRole('button',{name:'Pixel digit read: 205, 290, 307',exact:true}).click();
 await expect(grid).toHaveValue(before);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('pixel symbol review restores a physically read timer without saving or using the prescription values',async({page})=>{
 await page.evaluate(()=>{
  const format=window.LoadnoteScreenshotImport,head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
  const rows=(value='829,818,856')=>[head,['1','Side Plank','3x:Max','',value,'','125 kg x 4','No'],['1','Chin Up','3x6','','No','','No','No'],['2','Box Squat','3x5','','No','','No','No'],['2','Bench Press','3x6','','No','','No','No']];
  let mode='',read=0;
  window.Tesseract={createWorker:async()=>({setParameters:async p=>{if(p.tessedit_pageseg_mode)mode=p.tessedit_pageseg_mode;},
   recognize:async()=>mode==='7'||mode==='13'?{data:{text:'(29, (18, (56',confidence:35}}:{data:{blocks:[{}],text:'829,818,856'}},terminate:async()=>{}})};
  format.readGrid=()=>{const grid=rows();Object.defineProperty(grid,'physicalLayout',{value:true});return grid;};
  format.readGridTiles=(blocks,layout)=>layout.pieces?[['Day','Numeric detail'],...layout.pieces.map(()=>['1','829,818,856'])]:rows(read++?'29,18,56':'829,818,856');
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page),glyph=require('../fixtures/screenshot-symbol-synthetic.json').at(-1);
 const photo=await page.evaluate(glyph=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=158;
  const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];
  ctx.fillStyle='white';ctx.fillRect(0,0,1600,158);
  const row=(y,values)=>{
   ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,y,2,20);
   ctx.font='12px monospace';ctx.textAlign='center';values.forEach((v,i)=>ctx.fillText(v,left+edges[i]+100,y+14));
  };
  for(const base of [16,96]){
   ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);
   ctx.fillStyle='#111';ctx.fillRect(left,base,2,20);ctx.fillRect(left+1400,base,2,20);
  }
  row(36,['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4']);
  row(56,['Side Plank','3x:Max','','','','125 kg x 4','No']);
  const image=ctx.createImageData(glyph.w,glyph.h);
  for(let i=0;i<glyph.gray.length;i++){const v=glyph.gray[i],k=4*i;image.data[k]=image.data[k+1]=image.data[k+2]=v;image.data[k+3]=255;}
  ctx.putImageData(image,left+edges[3]+100-Math.floor(glyph.w/2),59);
  row(76,['Chin Up','3x6','','No','','No','No']);
  row(116,['Box Squat','3x5','','No','','No','No']);
  row(136,['Bench Press','3x6','','No','','No','No']);
  return canvas.toDataURL('image/png').split(',')[1];
 },glyph);
 await d.getByLabel('Screenshot layout').selectOption('grid');
 await d.getByLabel('Choose screenshot').setInputFiles({name:'synthetic-timing-grid.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 await expect(d.getByRole('status')).toContainText('Grid ready',{timeout:55000});
 const grid=d.getByLabel('Review spreadsheet grid');
 await expect(grid).toHaveValue(/1\tSide Plank\t3x:Max\t\t:29,:18,:56\t\t125 kg x 4\tNo/);
 const before=await grid.inputValue();
 const option=d.getByRole('button',{name:'Pixel symbol read: :29,:18,:56',exact:true});
 await expect(option).toBeVisible();
 await expect(d.getByRole('button',{name:'Cell read: 829,818,856',exact:true}).first()).toBeVisible();
 await expect(d.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();
 await option.click();await expect(grid).toHaveValue(before);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('pixel line review restores independent whole-line evidence while preserving real eights and unsaved state',async({page})=>{
 await page.evaluate(()=>{
  const format=window.LoadnoteScreenshotImport,head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
  const prior='88,88,88,88';
  const rows=()=>[head,['1','Cable Curl','4x8','',prior,'','125 kg x 4','No'],['1','Chin Up','3x6','','No','','No','No'],['2','Side Plank','3xMax','','No','','No','No'],['2','Bench Press','3x6','','No','','No','No']];
  let mode='';
  window.Tesseract={createWorker:async()=>({setParameters:async p=>{if(p.tessedit_pageseg_mode)mode=p.tessedit_pageseg_mode;},
   recognize:async()=>mode==='7'||mode==='13'?{data:{text:prior,confidence:95}}:{data:{blocks:[{}],text:prior}},terminate:async()=>{}})};
  format.readGrid=()=>{const grid=rows();Object.defineProperty(grid,'physicalLayout',{value:true});return grid;};
  format.readGridTiles=(blocks,layout)=>layout.pieces?[['Day','Numeric detail'],...layout.pieces.map(()=>['1',prior])]:rows();
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page),glyph=require('../fixtures/screenshot-line-synthetic.json')[0];
 const photo=await page.evaluate(glyph=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=158;
  const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];
  ctx.fillStyle='white';ctx.fillRect(0,0,1600,158);
  const row=(y,values)=>{
   ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,y,2,20);
   ctx.font='12px monospace';ctx.textAlign='center';values.forEach((v,i)=>ctx.fillText(v,left+edges[i]+100,y+14));
  };
  for(const base of [16,96]){
   ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);
   ctx.fillStyle='#111';ctx.fillRect(left,base,2,20);ctx.fillRect(left+1400,base,2,20);
  }
  row(36,['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4']);
  row(56,['Cable Curl','4x8','','','','125 kg x 4','No']);
  const image=ctx.createImageData(glyph.w,glyph.h);
  for(let i=0;i<glyph.gray.length;i++){const v=glyph.gray[i],k=4*i;image.data[k]=image.data[k+1]=image.data[k+2]=v;image.data[k+3]=255;}
  ctx.putImageData(image,left+edges[3]+100-Math.floor(glyph.w/2),59);
  row(76,['Chin Up','3x6','','No','','No','No']);
  row(116,['Side Plank','3xMax','','No','','No','No']);
  row(136,['Bench Press','3x6','','No','','No','No']);
  return canvas.toDataURL('image/png').split(',')[1];
 },glyph);
 await d.getByLabel('Screenshot layout').selectOption('grid');
 await d.getByLabel('Choose screenshot').setInputFiles({name:'synthetic-line-grid.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 await expect(d.getByRole('status')).toContainText('Grid ready',{timeout:55000});
 const grid=d.getByLabel('Review spreadsheet grid');
 await expect(grid).toHaveValue(/1\tCable Curl\t4x8\t\t58,85,55,88\t\t125 kg x 4\tNo/);
 const before=await grid.inputValue(),option=d.getByRole('button',{name:'Pixel line read: 58,85,55,88',exact:true});
 await expect(option).toBeVisible();
 await expect(d.getByRole('button',{name:'Cell read: 88,88,88,88',exact:true}).first()).toBeVisible();
 await expect(d.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();
 await option.click();await expect(grid).toHaveValue(before);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('refined line review uses second bundled model and keeps earlier read before saving',async({page})=>{
 await page.evaluate(()=>{
  const format=window.LoadnoteScreenshotImport,head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
  const prior='882,472';
  const rows=()=>{const result=[head,['1','Cable Curl','4x8','',prior,'','125 kg x 4','No'],['1','Chin Up','3x6','','No','','No','No'],['2','Side Plank','3xMax','','No','','No','No'],['2','Bench Press','3x6','','No','','No','No']];Object.defineProperty(result[1],'cellConfidence',{value:[100,100,100,100,40,100,100,100]});return result;};
  let mode='';
  window.Tesseract={createWorker:async()=>({setParameters:async p=>{if(p.tessedit_pageseg_mode)mode=p.tessedit_pageseg_mode;},
   recognize:async()=>mode==='7'||mode==='13'?{data:{text:prior,confidence:95}}:{data:{blocks:[{}],text:prior}},terminate:async()=>{}})};
  format.readGrid=()=>{const grid=rows();Object.defineProperty(grid,'physicalLayout',{value:true});return grid;};
  format.readGridTiles=(blocks,layout)=>layout.pieces?[['Day','Numeric detail'],...layout.pieces.map(()=>['1',prior])]:rows();
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page),glyph=require('../fixtures/screenshot-refined-line-synthetic.json')[2];
 const photo=await page.evaluate(glyph=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=158;
  const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];
  ctx.fillStyle='white';ctx.fillRect(0,0,1600,158);
  const row=(y,values)=>{
   ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,y,2,20);
   ctx.font='12px monospace';ctx.textAlign='center';values.forEach((v,i)=>ctx.fillText(v,left+edges[i]+100,y+14));
  };
  for(const base of [16,96]){
   ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);
   ctx.fillStyle='#111';ctx.fillRect(left,base,2,20);ctx.fillRect(left+1400,base,2,20);
  }
  row(36,['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4']);
  row(56,['Cable Curl','4x8','','','','125 kg x 4','No']);
  const image=ctx.createImageData(glyph.w,glyph.h);
  for(let i=0;i<glyph.gray.length;i++){const v=glyph.gray[i],k=4*i;image.data[k]=image.data[k+1]=image.data[k+2]=v;image.data[k+3]=255;}
  ctx.putImageData(image,left+edges[3]+100-Math.floor(glyph.w/2),59);
  row(76,['Chin Up','3x6','','No','','No','No']);
  row(116,['Side Plank','3xMax','','No','','No','No']);
  row(136,['Bench Press','3x6','','No','','No','No']);
  return canvas.toDataURL('image/png').split(',')[1];
 },glyph);
 await d.getByLabel('Screenshot layout').selectOption('grid');
 await d.getByLabel('Choose screenshot').setInputFiles({name:'synthetic-refined-grid.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 await expect(d.getByRole('status')).toContainText('Grid ready',{timeout:55000});
 const grid=d.getByLabel('Review spreadsheet grid');
 await expect(grid).toHaveValue(/1\tCable Curl\t4x8\t\t552,472\t\t125 kg x 4\tNo/);
 const before=await grid.inputValue(),option=d.getByRole('button',{name:'Refined line read: 552,472',exact:true});
 await expect(option).toBeVisible();
 await expect(d.getByRole('button',{name:'Cell read: 882,472',exact:true}).first()).toBeVisible();
 await expect(d.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();
 await option.click();await expect(grid).toHaveValue(before);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('consensus detail review combines three actual bundled readers without saving',async({page})=>{
 await page.evaluate(()=>{
  const format=window.LoadnoteScreenshotImport,head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
  const prior='618.7,387.8';
  const rows=()=>{const result=[head,['1','Cable Curl','4x8','',prior,'','125 kg x 4','No'],['1','Chin Up','3x6','','No','','No','No'],['2','Side Plank','3xMax','','No','','No','No'],['2','Bench Press','3x6','','No','','No','No']];Object.defineProperty(result[1],'cellConfidence',{value:[100,100,100,100,40,100,100,100]});return result;};
  let mode='';
  window.Tesseract={createWorker:async()=>({setParameters:async p=>{if(p.tessedit_pageseg_mode)mode=p.tessedit_pageseg_mode;},
   recognize:async()=>mode==='7'||mode==='13'?{data:{text:prior,confidence:95}}:{data:{blocks:[{}],text:prior}},terminate:async()=>{}})};
  format.readGrid=()=>{const grid=rows();Object.defineProperty(grid,'physicalLayout',{value:true});return grid;};
  format.readGridTiles=(blocks,layout)=>layout.pieces?[['Day','Numeric detail'],...layout.pieces.map(()=>['1',prior])]:rows();
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page),glyph=require('../fixtures/screenshot-wide-line-synthetic.json')[3];
 const photo=await page.evaluate(glyph=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=158;
  const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];
  ctx.fillStyle='white';ctx.fillRect(0,0,1600,158);
  const row=(y,values)=>{
   ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,y,2,20);
   ctx.font='12px monospace';ctx.textAlign='center';values.forEach((v,i)=>ctx.fillText(v,left+edges[i]+100,y+14));
  };
  for(const base of [16,96]){
   ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);
   ctx.fillStyle='#111';ctx.fillRect(left,base,2,20);ctx.fillRect(left+1400,base,2,20);
  }
  row(36,['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4']);
  row(56,['Cable Curl','4x8','','','','125 kg x 4','No']);
  const image=ctx.createImageData(glyph.w,glyph.h);
  for(let i=0;i<glyph.gray.length;i++){const v=glyph.gray[i],k=4*i;image.data[k]=image.data[k+1]=image.data[k+2]=v;image.data[k+3]=255;}
  ctx.putImageData(image,left+edges[3]+100-Math.floor(glyph.w/2),59);
  row(76,['Chin Up','3x6','','No','','No','No']);
  row(116,['Side Plank','3xMax','','No','','No','No']);
  row(136,['Bench Press','3x6','','No','','No','No']);
  return canvas.toDataURL('image/png').split(',')[1];
 },glyph);
 await d.getByLabel('Screenshot layout').selectOption('grid');
 await d.getByLabel('Choose screenshot').setInputFiles({name:'synthetic-wide-model-grid.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 await expect(d.getByRole('status')).toContainText('Grid ready',{timeout:55000});
 const grid=d.getByLabel('Review spreadsheet grid');
 await expect(grid).toHaveValue(/1\tCable Curl\t4x8\t\t618\.7,357\.8\t\t125 kg x 4\tNo/);
 const before=await grid.inputValue(),option=d.getByRole('button',{name:'Consensus detail read: 618.7,357.8',exact:true});
 await expect(option).toBeVisible();
 await expect(d.getByRole('button',{name:'Cell read: 618.7,387.8',exact:true}).first()).toBeVisible();
 await expect(d.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();
 await option.click();await expect(grid).toHaveValue(before);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('text detail review checks two direct rereads against the earlier note before saving',async({page})=>{
 await page.evaluate(()=>{
  const format=window.LoadnoteScreenshotImport,head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
  const prior='Light band, handle changed',value='Light band, handle changed.';
  const rows=()=>[head,['1','Cable Curl','4x8','',prior,'','125 kg x 4','No'],['1','Chin Up','3x6','','No','','No','No'],['2','Side Plank','3xMax','','No','','No','No'],['2','Bench Press','3x6','','No','','No','No']];
  let mode='';
  window.Tesseract={createWorker:async()=>({setParameters:async p=>{if(p.tessedit_pageseg_mode)mode=p.tessedit_pageseg_mode;},
   recognize:async()=>mode==='7'?{data:{text:value,confidence:95}}:{data:{blocks:[{}],text:prior}},terminate:async()=>{}})};
  format.readGrid=()=>{const grid=rows();Object.defineProperty(grid,'physicalLayout',{value:true});return grid;};
  format.readGridTiles=(blocks,layout)=>layout.pieces?[['Day','Numeric detail'],...layout.pieces.map(()=>['1',prior])]:rows();
 });
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page);
 const photo=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=158;
  const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];
  ctx.fillStyle='white';ctx.fillRect(0,0,1600,158);
  const row=(y,values)=>{
   ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,y,2,20);
   ctx.font='12px monospace';ctx.textAlign='center';values.forEach((v,i)=>ctx.fillText(v,left+edges[i]+100,y+14));
  };
  for(const base of [16,96]){
   ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);
   ctx.fillStyle='#111';ctx.fillRect(left,base,2,20);ctx.fillRect(left+1400,base,2,20);
  }
  row(36,['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4']);
  row(56,['Cable Curl','4x8','','Light band, handle changed.','','125 kg x 4','No']);
  row(76,['Chin Up','3x6','','No','','No','No']);
  row(116,['Side Plank','3xMax','','No','','No','No']);
  row(136,['Bench Press','3x6','','No','','No','No']);
  return canvas.toDataURL('image/png').split(',')[1];
 });
 await d.getByLabel('Screenshot layout').selectOption('grid');
 await d.getByLabel('Choose screenshot').setInputFiles({name:'synthetic-note-grid.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 await expect(d.getByRole('status')).toContainText('Grid ready',{timeout:55000});
 const grid=d.getByLabel('Review spreadsheet grid');
 await expect(grid).toHaveValue(/1\tCable Curl\t4x8\t\tLight band, handle changed\.\t\t125 kg x 4\tNo/);
 await expect(d.getByRole('button',{name:'Text detail read: Light band, handle changed.',exact:true})).toBeVisible();
 await expect(d.getByRole('button',{name:'Cell read: Light band, handle changed',exact:true}).first()).toBeVisible();
 await expect(d.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(await counts(page)).toEqual([0,0,0]);
});

test('isolated detail review uses actual synthetic pixels, keeps alternatives and requires review',async({page})=>{
 const glyph=require('../fixtures/screenshot-isolated-synthetic.json')[2];
 await page.evaluate(glyph=>{
  const format=window.LoadnoteScreenshotImport,head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
  const prior=glyph.prior;
  const rows=()=>{const result=[head,['1','Cable Curl','4x8','',prior,'','125 kg x 4','No'],['1','Chin Up','3x6','','No','','No','No'],['2','Side Plank','3xMax','','No','','No','No'],['2','Bench Press','3x6','','No','','No','No']];Object.defineProperty(result[1],'cellConfidence',{value:[100,100,100,100,40,100,100,100]});return result;};
  let mode='';
  window.Tesseract={createWorker:async()=>({setParameters:async p=>{if(p.tessedit_pageseg_mode)mode=p.tessedit_pageseg_mode;},
   recognize:async()=>mode==='7'||mode==='13'?{data:{text:prior,confidence:95}}:{data:{blocks:[{}],text:prior}},terminate:async()=>{}})};
  format.readGrid=()=>{const grid=rows();Object.defineProperty(grid,'physicalLayout',{value:true});return grid;};
  format.readGridTiles=(blocks,layout)=>layout.pieces?[['Day','Numeric detail'],...layout.pieces.map(()=>['1',prior])]:rows();
  // Exercise the last pass independently of earlier optional model choices.
  // The fixed independent synthetic pixel fixture still uses the actual
  // perimeter, sequence, and glyph readers; only earlier passes abstain.
  const L=window.LoadnoteScreenshotLines,original=L.readIsolated;
  L.chooseViews=()=>null;L.chooseRefined=()=>null;L.chooseConsensus=()=>null;
  window.LoadnoteScreenshotSymbols.choose=()=>null;window.LoadnoteScreenshotDigits.read=()=>null;
  L.readIsolated=(cell,previous,physical,wide,numeric)=>previous===prior?original(glyph,previous,physical,wide,numeric):null;
 },glyph);
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=program]').click();
 const d=await open(page);
 const photo=await page.evaluate(glyph=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=158;
  const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];
  ctx.fillStyle='white';ctx.fillRect(0,0,1600,158);
  const row=(y,values)=>{ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,y,2,20);ctx.font='12px monospace';ctx.textAlign='center';values.forEach((v,i)=>ctx.fillText(v,left+edges[i]+100,y+14));};
  for(const base of [16,96]){ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);ctx.fillStyle='#111';ctx.fillRect(left,base,2,20);ctx.fillRect(left+1400,base,2,20);}
  row(36,['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4']);
  row(56,['Cable Curl','4x8','','','','125 kg x 4','No']);
  const image=ctx.createImageData(glyph.w,glyph.h);
  for(let i=0;i<glyph.gray.length;i++){const v=glyph.gray[i],k=4*i;image.data[k]=image.data[k+1]=image.data[k+2]=v;image.data[k+3]=255;}
  ctx.putImageData(image,left+edges[3]+100-Math.floor(glyph.w/2),59);
  row(76,['Chin Up','3x6','','No','','No','No']);row(116,['Side Plank','3xMax','','No','','No','No']);row(136,['Bench Press','3x6','','No','','No','No']);
  return canvas.toDataURL('image/png').split(',')[1];
 },glyph);
 await d.getByLabel('Screenshot layout').selectOption('grid');
 await d.getByLabel('Choose screenshot').setInputFiles({name:'synthetic-isolated-grid.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
 await expect(d.getByRole('status')).toContainText('Grid ready',{timeout:55000});
 const grid=d.getByLabel('Review spreadsheet grid');
 await expect(grid).toHaveValue(/1\tCable Curl\t4x8\t\t340,582,146,656,492\t\t125 kg x 4\tNo/);
 const before=await grid.inputValue(),option=d.getByRole('button',{name:'Isolated detail read: '+glyph.text,exact:true});
 await expect(option).toBeVisible();
 await expect(d.getByRole('button',{name:'Cell read: '+glyph.prior,exact:true}).first()).toBeVisible();
 await expect(d.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();
 await option.click();await expect(grid).toHaveValue(before);
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 expect(await counts(page)).toEqual([0,0,0]);await d.getByRole('button',{name:'Cancel',exact:true}).click();expect(await counts(page)).toEqual([0,0,0]);
});

for(const kind of ['ruling','tail','unit','notation']){
 test(kind+' detail uses independent physical fixture and remains review-only',async({page})=>{
  const fixture=kind==='ruling'?require('../fixtures/screenshot-dotted-detail-synthetic.json')[1]:kind==='tail'?require('../fixtures/screenshot-tail-detail-synthetic.json')[0]:kind==='unit'?require('../fixtures/screenshot-unit-detail-synthetic.json')[0]:require('../fixtures/screenshot-notation-detail-synthetic.json')[0];
  await page.evaluate(({kind,fixture})=>{
   const F=window.LoadnoteScreenshotImport,L=window.LoadnoteScreenshotLines,prior=fixture.prior,head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
   const rows=value=>{const result=[head,['1','Cable Curl','4x8','',value,'','125 kg x 4','No'],['1','Chin Up','3x6','','No','','No','No'],['2','Side Plank','3xMax','','No','','No','No'],['2','Bench Press','3x6','','No','','No','No']];Object.defineProperty(result[1],'cellConfidence',{value:[100,100,100,100,40,100,100,100]});return result;};
   let mode='';window.Tesseract={createWorker:async()=>({setParameters:async p=>{if(p.tessedit_pageseg_mode)mode=p.tessedit_pageseg_mode;},
    recognize:async()=>mode==='7'?{data:{text:kind==='unit'?fixture.text:kind==='notation'?fixture.physical[2]:prior,confidence:30}}:mode==='13'?{data:{text:kind==='notation'?fixture.physical[3]:prior,confidence:95}}:{data:{blocks:[{}],text:prior}},terminate:async()=>{}})};
   F.readGrid=()=>{const grid=rows(prior);Object.defineProperty(grid,'physicalLayout',{value:true});return grid;};
   let atlas=0;F.readGridTiles=(blocks,layout)=>layout.pieces?[['Day','Numeric detail'],...layout.pieces.map(()=>['1',prior])]:rows(++atlas===1?prior:fixture.physical[1]);
   // Exercise only the added repair pass. The corresponding actual
   // readers use a fixed, independently generated pixel fixture so font
   // availability cannot change the physical evidence across browsers.
   L.chooseViews=()=>null;L.chooseRefined=()=>null;L.chooseConsensus=()=>null;L.readIsolated=()=>null;
   window.LoadnoteScreenshotSymbols.choose=()=>null;window.LoadnoteScreenshotDigits.read=()=>null;
   if(kind==='ruling'){const original=L.isolateRuling;L.isolateRuling=()=>original(fixture);L.noteTailCrops=()=>[];L.unitCrops=()=>[];}
   if(kind==='tail'){const original=L.noteTailCrops;L.noteTailCrops=(cell,prev,physical)=>prev===prior?original(fixture,prev,physical):[];L.unitCrops=()=>[];}
   if(kind==='unit'){const original=L.unitCrops;L.unitCrops=(cell,prev,physical)=>prev===prior?original(fixture,prev,physical):[];L.noteTailCrops=()=>[];}
   if(kind==='notation'){const original=L.isolateRuling;L.isolateRuling=()=>original(fixture);L.chooseIsolated=()=>null;L.noteTailCrops=()=>[];L.unitCrops=()=>[];}else L.chooseNotation=()=>null;
  },{kind,fixture});
  await page.getByRole('button',{name:/Import training/}).click();await page.locator('#home-import-choice [data-import-choice=program]').click();
  const d=await open(page);
  const photo=await page.evaluate(fixture=>{
   const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=158;
   const ctx=canvas.getContext('2d'),left=75,edges=[0,200,400,600,800,1000,1200,1400];ctx.fillStyle='white';ctx.fillRect(0,0,1600,158);
   const row=(y,values)=>{ctx.fillStyle='#111';for(const x of edges)ctx.fillRect(left+x,y,2,20);ctx.font='12px monospace';ctx.textAlign='center';values.forEach((v,i)=>ctx.fillText(v,left+edges[i]+100,y+14));};
   for(const base of [16,96]){ctx.fillStyle='#00e4ef';ctx.fillRect(left,base,1400,20);ctx.fillStyle='#111';ctx.fillRect(left,base,2,20);ctx.fillRect(left+1400,base,2,20);}
   row(36,['Lifts','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4']);
   row(56,['Cable Curl','4x8','','','','125 kg x 4','No']);
   const img=ctx.createImageData(fixture.w,fixture.h);for(let i=0;i<fixture.gray.length;i++){const v=fixture.gray[i],k=4*i;img.data[k]=img.data[k+1]=img.data[k+2]=v;img.data[k+3]=255;}
   ctx.putImageData(img,left+edges[3]+100-Math.floor(fixture.w/2),58);
   row(76,['Chin Up','3x6','','No','','No','No']);row(116,['Side Plank','3xMax','','No','','No','No']);row(136,['Bench Press','3x6','','No','','No','No']);
   return canvas.toDataURL('image/png').split(',')[1];
  },fixture);
  await d.getByLabel('Screenshot layout').selectOption('grid');await d.getByLabel('Choose screenshot').setInputFiles({name:'synthetic-'+kind+'-grid.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
  await expect(d.getByRole('status')).toContainText('Grid ready',{timeout:55000});
  const grid=d.getByLabel('Review spreadsheet grid'),before=await grid.inputValue(),label=kind==='ruling'?'Ruling detail read':kind==='tail'?'Note number detail':kind==='unit'?'Unit number detail':'Notation detail read';
  expect(before).toContain('\t'+fixture.value+'\t\t125 kg x 4\tNo');
  const option=d.getByRole('button',{name:label+': '+fixture.value,exact:true});
  await expect(option).toBeVisible();await expect(d.getByRole('button',{name:'Cell read: '+fixture.prior,exact:true}).first()).toBeVisible();
  await expect(d.getByRole('button',{name:'Preview spreadsheet'})).toBeDisabled();await option.click();await expect(grid).toHaveValue(before);await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
  expect(await counts(page)).toEqual([0,0,0]);await d.getByRole('button',{name:'Cancel',exact:true}).click();expect(await counts(page)).toEqual([0,0,0]);
 });
}

test('withholds whole substitution cells, parks unresolved loads locally and answers exact variation history offline',async({page,context,baseURL})=>{
 const remote=[];
 await context.route('**/*',r=>{if(new URL(r.request().url()).origin===new URL(baseURL).origin)return r.continue();remote.push(r.request().url());return r.abort();});
 await page.locator('#tab-workouts:visible,#mobile-nav [data-tab="workouts"]:visible').click();
 await page.getByRole('button',{name:'Workout history',exact:true}).click();
 const openHistory=()=>page.getByRole('button',{name:'Import completed workouts',exact:true}).click();
 await openHistory();
 const history=page.getByRole('dialog',{name:'Import completed workouts',exact:true});
 await history.getByRole('button',{name:'Paste spreadsheet grid',exact:true}).click();
 let d=page.getByRole('dialog',{name:'Paste spreadsheet grid',exact:true});
 const grid=['Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2',
  '1|Cable Fly|3x10|RPE 8|Different row machine 75,80,85|35x10',
  '1|Barbell Conventional Deadlift|1x5,2x3|RPE 7|125 kg,265,245x2|',
  '1|Sumo Deadlift|1x1|RPE 8|200x1|'].join('\n');
 await d.getByLabel('Review spreadsheet grid').fill(grid);
 await d.getByLabel('Training week starts on').selectOption({label:'Monday'});
 await d.getByLabel('Training weekdays in Day order').fill('Mon');
 await d.getByLabel('Default load unit').selectOption('lb');
 await d.getByLabel('Monday of Week 1').fill('2025-11-03');
 await d.getByRole('button',{name:'Preview spreadsheet',exact:true}).click();
 await expect(d).toContainText('whole cell withheld');
 await expect(d).toContainText('3 import rows across 2 sessions');
 await expect(d).toContainText('5 unreadable or incompatible entries omitted');
 await expect(d.getByText('Saved unresolved evidence · 0',{exact:true})).toBeVisible();
 await d.getByRole('button',{name:'Save unresolved evidence on this device'}).click();
 await expect(d).toContainText('Saved for review only. No workout was saved.');
 await expect(d.getByText('Saved unresolved evidence · 1',{exact:true})).toBeVisible();
 await d.getByRole('button',{name:'Save unresolved evidence on this device'}).click();
 expect(await page.evaluate(()=>LoadnoteScreenshotImport.readUnresolvedEvidence(localStorage).length)).toBe(1);
 expect(await counts(page)).toEqual([0,0,0]);
 await d.getByLabel(/I checked the exercises/).check();
 await expect(d.getByRole('button',{name:'Continue to import review'})).toBeDisabled();
 await d.getByLabel(/I explicitly approve excluding 5 unreadable/).check();
 await d.getByRole('button',{name:'Continue to import review'}).click();
 await history.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(history).toContainText('2 new workout(s)');
 await history.getByLabel(/I checked these are completed workouts/).check();
 await history.getByRole('button',{name:'Add 2 workouts'}).click();
 await expect.poll(()=>counts(page)).toEqual([2,0,0]);
 const saved=await page.evaluate(()=>data.workouts.flatMap(w=>w.exercises.flatMap(e=>e.sets.map(s=>[e.name,s.reps,Math.round(s.weight*2.2046226218),s.rpe??null]))));
 expect(saved.sort()).toEqual([['Barbell Conventional Deadlift',2,245,null],['Cable Fly',10,35,null],['Sumo Deadlift',1,200,null]].sort());
 await page.reload();await expect(page.locator('.ex-name')).toHaveCount(1);
 await page.locator('#tab-workouts:visible,#mobile-nav [data-tab="workouts"]:visible').click();
 await page.getByRole('button',{name:'Workout history',exact:true}).click();
 await openHistory();
 await history.getByRole('button',{name:'Paste spreadsheet grid',exact:true}).click();
 d=page.getByRole('dialog',{name:'Paste spreadsheet grid',exact:true});
 await d.getByText('Saved unresolved evidence · 1',{exact:true}).click();
 await d.getByText(/Completed workout review · .* · 2 cell\(s\)/).click();
 await expect(d).toContainText('Different row machine 75,80,85');
 await expect(d).toContainText('set 1: 125 kg (reps unconfirmed)');
 await expect(d).toContainText('set 2: 265 lb (reps unconfirmed)');
 await d.getByRole('button',{name:'Remove saved review'}).click();
 await expect(d.getByText('Saved unresolved evidence · 0',{exact:true})).toBeVisible();
 await d.getByRole('button',{name:'Cancel',exact:true}).click();
 await history.getByRole('button',{name:'Close',exact:true}).click();
 const before=await page.evaluate(()=>{
  const sumo=data.exerciseCatalog.find(e=>e.name==='Sumo Deadlift');
  data.exerciseRoles=LoadnoteReadiness.replace([],[{exerciseId:sumo.id,role:'competition',competitionLift:'deadlift'}],{now:'2025-11-01T00:00:00.000Z'});setUnit('lb');
  showTab('coach');showSubTab('coach','co-chat');return JSON.stringify(data.workouts);
 });
 await context.setOffline(true);
 await page.locator('#chat-input').fill('How did my Barbell Conventional Deadlift change over my last workouts?');
 await page.locator('#chat-send-btn').click();
 const response=page.locator('#chat-messages .assistant').last();
 await expect(response).toContainText('Barbell Conventional Deadlift');
 await expect(response).toContainText('245 lb');
 await expect(response).not.toContainText('Sumo Deadlift');
 await expect(response).not.toContainText('265 lb');
 expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(before);
 expect(remote.filter(url=>/api\/coach|ocr-worker|traineddata/.test(url))).toEqual([]);
});

test('reviewed grid imports explicit weekly RPE targets only for performed rows',async({page})=>{
 await page.getByRole('button',{name:/Import training/}).click();
 await page.locator('#home-import-choice [data-import-choice=history]').click();
 await page.getByRole('button',{name:'Paste spreadsheet grid',exact:true}).click();
 const d=page.getByRole('dialog',{name:'Paste spreadsheet grid',exact:true});
 await expect(d).toContainText('RPE by week: 6.5 / 7 / 7.5 / 8');
 const grid=d.getByLabel('Review spreadsheet grid');
 await grid.fill('Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2|Week 3|Week 4\n1|Competition Squat|1x5|RPE by week: 6.5 / 7 / 7.5 / 8|205x5|210x5 RPE 7.5||\n1|Row|1x10|RPE 8|40x10|45x10||');
 await d.getByLabel('Training week starts on').selectOption({label:'Sunday'});
 await d.getByLabel('Training weekdays in Day order').fill('Sun');
 await d.getByLabel('Default load unit').selectOption('lb');
 await d.getByLabel('Sunday of Week 1').fill('2025-11-09');
 await d.getByRole('button',{name:'Preview spreadsheet'}).click();
 await expect(d).toContainText('prescribed RPE 6.5; actual unknown');
 await expect(d).toContainText('prescribed RPE 7');
 await d.getByLabel(/I checked the exercises/).check();
 await d.getByRole('button',{name:'Continue to import review'}).click();
 const h=page.getByRole('dialog',{name:'Import completed workouts',exact:true});
 await h.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(h).toContainText('2 set(s) have a separate prescribed RPE');
 await expect(h).toContainText('3 completed set(s) have no RPE');
 await h.getByLabel(/I checked these are completed workouts/).check();
 await h.getByRole('button',{name:'Add 2 workouts'}).click();
 await expect.poll(()=>counts(page)).toEqual([2,0,0]);
 const saved=await page.evaluate(()=>data.workouts.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(w=>w.exercises.map(e=>[e.name,e.sets[0].rpe??null,e.sets[0].prescribedRpe??null])));
 expect(saved).toEqual([[['Competition Squat',null,6.5],['Row',null,null]],[['Competition Squat',7.5,7],['Row',null,null]]]);
});
