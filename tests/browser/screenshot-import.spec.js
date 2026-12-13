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
