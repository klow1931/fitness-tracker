const {test,expect}=require('playwright/test');
const JSZip=require('jszip');

const pasted='Date\tWorkout ID\tExercise\tReps\tWeight\tUnit\tRPE\tStatus\n2025-11-09\tAM\tComp Bench\t5\t185\tlb\t8\tCompleted\n2025-11-09\tAM\tComp Bench\t4\t185\tlb\t\tCompleted\n2025-11-10\tAM\tSquat\t5\t225\tlb\t8\tPlanned';
async function visit(page){
 await page.goto('/');await expect(page.locator('.ex-name')).toHaveCount(1);
 await page.locator('#tab-workouts:visible, #mobile-nav [data-tab="workouts"]:visible').click();
 await page.getByRole('button',{name:'Workout history',exact:true}).click();
}
async function open(page){
 const button=page.getByRole('button',{name:'Import completed workouts',exact:true});
 await button.click();return page.getByRole('dialog',{name:'Import completed workouts'});
}
test('Google Sheets paste previews actual sets, appends after confirmation and skips full repeat after reload',async({page})=>{
 await visit(page);
 let d=await open(page);
 await d.getByLabel('Or paste spreadsheet cells').fill(pasted);
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d.getByRole('region',{name:'Workout import review'})).toContainText('1 new workout(s) · 0 exact duplicate(s) skipped · 1 marked unperformed');
 await expect(d).toContainText('1 completed set(s) have no RPE');
 expect(await page.evaluate(()=>data.workouts.length)).toBe(0);
 await expect(d.getByRole('button',{name:'Add 1 workout'})).toBeDisabled();
 await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Add 1 workout'}).click();
 await expect(d).not.toBeVisible();
 const saved=await page.evaluate(()=>[data.workouts[0].id,data.workouts[0].date,data.workouts[0].exercises[0].sets,data.scheduledSessions.length,data.customPrograms.length]);
 expect(saved.slice(1)).toEqual(['2025-11-09',[{reps:5,weight:83.91,rpe:8,done:true},{reps:4,weight:83.91,done:true}],0,0]);
 await visit(page);await expect(page.locator('[data-hist-id]')).toHaveCount(1);
 d=await open(page);await d.getByLabel('Or paste spreadsheet cells').fill(pasted);
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('0 new workout(s) · 1 exact duplicate(s) skipped');
 await expect(d.getByRole('button',{name:/^Add/})).toHaveCount(0);
 expect(await page.evaluate(()=>data.workouts.map(w=>w.id))).toEqual([saved[0]]);
});

test('Excel first-sheet date serial and labeled unit review locally, while an invalid CSV date blocks saving',async({page})=>{
 await visit(page);
 const d=await open(page);
 const zip=new JSZip(),headers=['Date','Exercise','Actual Reps','Actual Load (kg)'];
 zip.file('xl/workbook.xml','<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Performed" r:id="r1"/></sheets></workbook>');
 zip.file('xl/_rels/workbook.xml.rels','<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>');
 zip.file('xl/worksheets/sheet1.xml','<worksheet><sheetData><row>'+headers.map((v,i)=>`<c r="${'ABCD'[i]}1" t="inlineStr"><is><t>${v}</t></is></c>`).join('')+'</row><row><c r="A2"><v>43831</v></c><c r="B2" t="inlineStr"><is><t>Paused Squat</t></is></c><c r="C2"><v>5</v></c><c r="D2"><v>95</v></c></row></sheetData></worksheet>');
 await d.getByLabel('Choose spreadsheet file').setInputFiles({name:'synthetic.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await zip.generateAsync({type:'nodebuffer'})});
 await expect(d).toContainText('Sheet: Performed');
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('2020-01-01');
 await expect(d).toContainText('Paused Squat');
 await d.getByLabel('Choose spreadsheet file').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Exercise,Reps,Weight (lb)\n11/09/2025,Row,5,35')});
 await expect(d).toContainText('File is ready to preview');
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('Choose month/day/year or day/month/year');
 await expect(d.getByRole('button',{name:/^Add/})).toHaveCount(0);
 await d.getByLabel('Date format if not YYYY-MM-DD').selectOption('mdy');
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('2025-11-09');
 expect(await page.evaluate(()=>data.workouts.length)).toBe(0);
});
