const {test,expect}=require('playwright/test');
const JSZip=require('jszip');

const pasted='Date\tWorkout ID\tExercise\tReps\tWeight\tUnit\tActual RPE\tStatus\n2025-11-09\tAM\tComp Bench\t5\t185\tlb\t8\tCompleted\n2025-11-09\tAM\tComp Bench\t4\t185\tlb\t\tCompleted\n2025-11-10\tAM\tSquat\t5\t225\tlb\t8\tPlanned';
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

test('a full 23-week spreadsheet becomes dated training evidence for offline Coach',async({page,context})=>{
 await page.clock.install({time:new Date('2026-11-29T15:00:00Z')});
 await visit(page);
 const rows=['Date,Workout ID,Exercise,Set index,Reps,Weight,Unit,Actual RPE,Status'];
 for(let week=0;week<23;week++)for(let day=0;day<4;day++){
  const date=new Date(Date.UTC(2026,5,22+week*7+day)).toISOString().slice(0,10);
  for(let set=0;set<20;set++){
   const lift=['Competition Squat','Competition Bench','Competition Sumo Deadlift','Chest-supported Row'][day];
   rows.push([date,'Day '+day,lift,set+1,5,180+week,'lb',set===19?'':8,'Completed'].join(','));
  }
 }
 const d=await open(page);
 await d.getByLabel('Choose spreadsheet file').setInputFiles({name:'23-weeks.csv',mimeType:'text/csv',buffer:Buffer.from(rows.join('\n'))});
 await expect(d).toContainText('File is ready to preview');
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('92 new workout(s)');
 await expect(d).toContainText('92 completed set(s) have no RPE');
 await d.getByRole('checkbox').check();
 await d.getByRole('button',{name:'Add 92 workouts'}).click();
 await expect(d).not.toBeVisible();
 const xlsx=new JSZip();
 xlsx.file('xl/workbook.xml','<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Performed" r:id="r1"/></sheets></workbook>');
 xlsx.file('xl/_rels/workbook.xml.rels','<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>');
 xlsx.file('xl/worksheets/sheet1.xml','<worksheet><sheetData>'+rows.map((row,index)=>'<row>'+row.split(',').map((cell,col)=>'<c r="'+String.fromCharCode(65+col)+(index+1)+'" t="inlineStr"><is><t>'+cell+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>');
 const again=await open(page);
 await again.getByLabel('Choose spreadsheet file').setInputFiles({name:'23-weeks.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await xlsx.generateAsync({type:'nodebuffer',compression:'DEFLATE'})});
 await expect(again).toContainText('Sheet: Performed');
 await again.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(again).toContainText('0 new workout(s) · 92 exact duplicate(s) skipped');
 await again.getByRole('button',{name:'Close',exact:true}).click();
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat');});
 await context.setOffline(true);
 await page.locator('#chat-input').fill('Summarize my training history over the last 23 weeks');
 await page.locator('#chat-send-btn').click();
 await expect(page.locator('#chat-messages .assistant').last()).toContainText('1840 recorded strength set(s)');
 const result=await page.evaluate(()=>{
  const ask=(question)=>LoadnoteCoachConversation.answer(data,question,{asOf:'2026-11-29',unit:'lb'});
  const overview=ask('Summarize my training history over the last 23 weeks');
  const deadlift=ask('How did Competition Sumo Deadlift progress over my last 23 weeks?');
  return {overview:overview.text,deadlift:deadlift.text,source:deadlift.source,
    workouts:data.workouts.length,scheduled:data.scheduledSessions.length,plans:data.customPrograms.length};
 });
 expect(result).toMatchObject({source:'Recorded training · date-range review',workouts:92,scheduled:0,plans:0});
 expect(result.overview).toContain('92 workout(s), 1840 recorded strength set(s), 1748 with RPE (92 missing)');
 expect(result.deadlift).toContain('23 workout(s), 460 recorded strength set(s), 437 with RPE (23 missing)');
 expect(result.deadlift).toContain('Same reps and logged RPE example');
 expect(result.deadlift).toContain('2026-06-24 180 lb → 2026-11-25 202 lb');
});

test('offline Coach summarizes three distinct imports and exact training-week windows without counting planned or unknown sets',async({page,context})=>{
 await page.clock.install({time:new Date('2026-12-29T15:00:00Z')});
 await visit(page);
 const inputs=[
  ['2026-12-13,AM,Barbell Squat,5,100,kg,8,,Completed','2026-12-13,PM,Barbell Squat,3,220,lb,,,Completed'],
  ['2026-12-20,AM,Barbell Conventional Deadlift,4,150,kg,7,,Completed','2026-12-26,AM,Plank,,0,kg,,45,Completed','2026-12-26,AM,Barbell Squat,5,110,kg,,,Planned'],
  ['2026-12-27,AM,Sumo Deadlift,1,200,kg,,,Completed','2026-12-28,AM,Barbell Squat,1,110,kg,,,Completed']
 ];
 for(let i=0;i<inputs.length;i++){
  await page.clock.setSystemTime(new Date(Date.UTC(2026,11,29,15,i)));
  const d=await open(page);
  await d.getByLabel('Or paste spreadsheet cells').fill(['Date,Workout ID,Exercise,Actual reps,Actual weight,Unit,Actual RPE,Actual hold sec,Status',...inputs[i]].join('\n'));
  await d.getByRole('button',{name:'Preview completed workouts'}).click();
  await expect(d).toContainText('2 new workout(s)');
  await d.getByRole('checkbox').check();
  await d.getByRole('button',{name:'Add 2 workouts'}).click();
  await expect(d).not.toBeVisible();
 }
 await page.evaluate(()=>{LoadnoteWeekStart.set(6);showTab('coach');showSubTab('coach','co-chat');});
 const snapshot=await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]));
 await context.setOffline(true);
 const ask=async(q,expected)=>{
  await page.locator('#chat-input').fill(q);
  await page.locator('#chat-send-btn').click();
  await expect(page.locator('#chat-messages .assistant').last()).toContainText(expected);
 };
 await ask('Review all three imports together','5 completed strength set(s)');
 await expect(page.locator('#chat-messages .assistant').last()).toContainText('1 timed hold(s)');
 await ask('Review my latest import','2 completed strength set(s)');
 await ask('What about the previous block?','1 timed hold(s)');
 await ask('How many sets did I complete last week?','2026-12-20 to 2026-12-26');
 await expect(page.locator('#chat-messages .assistant').last()).toContainText('1 completed strength set(s)');
 await ask('How many sets did I complete this week?','2 completed strength set(s)');
 await ask('Did I complete my imported program?','cannot certify program adherence');
 expect(await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]))).toEqual(snapshot);
 expect(await page.evaluate(()=>new Set(data.workouts.map(w=>w.historyImport.batchId)).size)).toBe(3);
});

test('offline Coach compares recorded performance across three imports without mistaking heavier singles for strength gains',async({page,context})=>{
 await page.clock.install({time:new Date('2026-12-29T15:00:00Z')});
 await visit(page);
 const inputs=[
  ['2026-10-18,A,Barbell Squat,5,100,kg,8,Completed','2026-10-18,A,Sumo Deadlift,1,180,kg,,Completed','2026-10-18,A,Barbell Close Grip Bench Press,1,95,kg,,Completed'],
  ['2026-11-15,B,Barbell Squat,5,110,kg,8,Completed','2026-11-15,B,Sumo Deadlift,1,190,kg,,Completed','2026-11-15,B,Barbell Conventional Deadlift,5,140,kg,7,Completed'],
  ['2026-12-13,C,Barbell Squat,1,140,kg,,Completed','2026-12-20,C,Barbell Squat,1,150,kg,,Completed','2026-12-20,C,Barbell Close Grip Bench Press,1,100,kg,,Completed','2026-12-27,C,Barbell Squat,1,250,kg,10,Planned']
 ];
 for(let i=0;i<inputs.length;i++){
  await page.clock.setSystemTime(new Date(Date.UTC(2026,11,29,15,i)));
  const d=await open(page);
  await d.getByLabel('Or paste spreadsheet cells').fill(['Date,Workout ID,Exercise,Actual reps,Actual weight,Unit,Actual RPE,Status',...inputs[i]].join('\n'));
  await d.getByRole('button',{name:'Preview completed workouts'}).click();
  await d.getByRole('checkbox').check();
  await d.getByRole('button',{name:/^Add \d+ workout/}).click();
  await expect(d).not.toBeVisible();
 }
 await page.evaluate(()=>{setUnit('kg');showTab('coach');showSubTab('coach','co-chat');});
 const snapshot=await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]));
 await context.setOffline(true);
 const ask=async(q,expected)=>{
  const count=await page.locator('#chat-messages .assistant').count();
  await page.locator('#chat-input').fill(q);await page.locator('#chat-send-btn').click();
  await expect(page.locator('#chat-messages .assistant')).toHaveCount(count+1);
  const msg=page.locator('#chat-messages .assistant').last();await expect(msg).toContainText(expected);return msg;
 };
 const first=await ask('Am I getting stronger on squat across all three imports, or did the program just put heavier singles on the bar?','Higher loads at the same reps and logged effort');
 await expect(first).toContainText('140 kg (RPE unknown)');await expect(first).toContainText('150 kg (RPE unknown)');await expect(first).not.toContainText('250 kg');
 await ask('What extra set information would make you more confident?','top set vs back-off');
 const bench=await ask('What about bench?','Variation only; not evidence for the competition bench');
 await expect(bench).toContainText('Actual RPE was not recorded');
 const three=await ask('Compare my squat, bench, deadlift progress across all three imports','multiple separate saved movements match');
 await expect(three).toContainText('Barbell Squat');
 const conv=await ask('How is my Barbell Conventional Deadlift strength progress across all three imports?','Barbell Conventional Deadlift');
 await expect(conv).not.toContainText('Sumo Deadlift');
 await ask('How has my actual RPE changed over the last 11 weeks?','completed strength sets have actual RPE');
 await ask('What is my estimated 1RM for squat bench deadlift across all three imports?','Latest eligible estimated 1RM');
 expect(await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]))).toBe(snapshot);
 const result=await page.evaluate(()=>LoadnoteCoachConversation.answer(data,'Am I getting stronger on squat across all three imports, or did the program just put heavier singles on the bar?',{asOf:'2026-12-29',unit:'kg'}));
 expect(result.actions.length).toBeGreaterThan(0);
 for(const ref of result.actions)expect(await page.evaluate(({workoutId,date})=>data.workouts.some(w=>w.id===workoutId&&w.date===date),ref)).toBe(true);
 const ref=result.actions[0];
 await first.getByRole('button',{name:ref.label,exact:true}).click();
 const record=page.locator('#workout-history [data-hist-id='+JSON.stringify(ref.workoutId)+']');
 await expect(record).toBeVisible();
 await expect(record.locator(':scope > details:last-child')).toHaveAttribute('open','');
 expect(await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]))).toBe(snapshot);
});

test('offline Coach gives actionable scoped follow-through and explains its evidence across a natural dialogue',async({page,context})=>{
 await page.clock.install({time:new Date('2026-12-29T15:00:00Z')});
 await visit(page);
 const inputs=[
  ['2026-10-18,A,Barbell Squat,5,100,kg,8,Completed','2026-10-18,A,Barbell Close Grip Bench Press,1,95,kg,,Completed'],
  ['2026-11-15,B,Barbell Squat,5,110,kg,8,Completed','2026-11-15,B,Barbell Close Grip Bench Press,1,100,kg,,Completed','2026-11-22,B,Barbell Close Grip Bench Press,1,105,kg,,Completed'],
  ['2026-12-13,C,Barbell Squat,1,140,kg,,Completed','2026-12-20,C,Barbell Squat,1,150,kg,,Completed','2026-12-20,C,Barbell Close Grip Bench Press,1,110,kg,,Completed','2026-12-27,C,Barbell Squat,1,250,kg,10,Planned']
 ];
 for(let i=0;i<inputs.length;i++){
  await page.clock.setSystemTime(new Date(Date.UTC(2026,11,29,15,i)));
  const d=await open(page);
  await d.getByLabel('Or paste spreadsheet cells').fill(['Date,Workout ID,Exercise,Actual reps,Actual weight,Unit,Actual RPE,Status',...inputs[i]].join('\n'));
  await d.getByRole('button',{name:'Preview completed workouts'}).click();await d.getByRole('checkbox').check();
  await d.getByRole('button',{name:/^Add \d+ workout/}).click();await expect(d).not.toBeVisible();
 }
 await page.evaluate(()=>{setUnit('kg');showTab('coach');showSubTab('coach','co-chat');});
 const snapshot=await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]));
 await context.setOffline(true);
 const ask=async(q,expected)=>{
  const count=await page.locator('#chat-messages .assistant').count();
  await page.locator('#chat-input').fill(q);await page.locator('#chat-send-btn').click();
  await expect(page.locator('#chat-messages .assistant')).toHaveCount(count+1);
  const msg=page.locator('#chat-messages .assistant').nth(count);await expect(msg).toContainText(expected);return msg;
 };
 await ask('Review all three imports together','8 completed strength set(s)');
 const next=await ask('What should I change next block?','My first priority would be a better comparison');
 await expect(next).toContainText('Matched performance improved, not a tested max');
 await expect(next).not.toContainText('250 kg');
 const bench=await ask('What about bench?','Variation only; not evidence for the competition bench');
 await expect(bench).toContainText('Actual RPE missing on 4/4 confirmed sets');
 await expect(bench).not.toContainText('Barbell Squat');
 const why=await ask('Why?','Here is the recorded evidence behind that answer');
 await expect(why).toContainText('2026-10-18 95 kg → 2026-12-20 110 kg');
 await ask('How should I log this next time?','never copy target RPE as actual');
 const previous=await ask('What about the previous block?','Previous saved import');
 await expect(previous).toContainText('105 kg');
 await expect(previous).not.toContainText('110 kg');
 await ask('Can you give me the short version?','not a consistent strength-gain conclusion');
 await ask('Hello','how is training feeling today?'); // a new subject must reset the old evidence
 const reset=await ask('What should I change next block?',/what|review|plan/i);
 await expect(reset).not.toContainText('Barbell Close Grip Bench Press');
 expect(await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]))).toBe(snapshot);
 const expected=await page.evaluate(()=>data.workouts.find(w=>w.date==='2026-10-18').id);
 await why.getByRole('button',{name:'Review saved workout · 2026-10-18',exact:true}).click();
 const record=page.locator('#workout-history [data-hist-id='+JSON.stringify(expected)+']');
 await expect(record).toBeVisible();await expect(record.locator(':scope > details:last-child')).toHaveAttribute('open','');
 expect(await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]))).toBe(snapshot);
});

test('reviewed RPE targets survive save, reload and correction; combined volume uses actual effort only',async({page,context})=>{
 await page.clock.install({time:new Date('2026-12-29T15:00:00Z')});
 await visit(page);
 const d=await open(page);
 const sheet=['Date,Exercise,Actual Reps,Actual Weight,Unit,Actual RPE,Prescribed RPE,Status',
  '2026-12-07,Competition Squat,5,100,kg,,6.5,Completed',
  '2026-12-14,Competition Squat,5,100,kg,7,7,Completed',
  '2026-12-21,Competition Squat,5,100,kg,,8,Completed',
  '2026-12-21,Competition Bench,5,70,kg,8,7,Completed',
  '2026-12-21,Sumo Deadlift,3,130,kg,8,8,Completed',
  '2026-12-21,Cable Row,10,45,kg,,9,Completed',
  '2026-12-28,Competition Squat,5,200,kg,,9,Planned'].join('\n');
 await d.getByLabel('Or paste spreadsheet cells').fill(sheet);
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('6 set(s) have a separate prescribed RPE');
 await expect(d).toContainText('no actual RPE');
 await expect(d).toContainText('prescribed RPE 6.5');
 await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Add 3 workouts'}).click();
 await expect(d).not.toBeVisible();
 await visit(page);
 const workout=await page.evaluate(()=>data.workouts.find(w=>w.date==='2026-12-07'));
 expect(workout.exercises[0].sets[0]).toEqual({reps:5,weight:100,prescribedRpe:6.5,done:true});
 const card=page.locator('[data-hist-id='+JSON.stringify(workout.id)+']');
 await card.getByText('View exercises and notes',{exact:true}).click();
 await expect(card).toContainText('prescribed RPE 6.5, actual unknown');
 await card.getByRole('button',{name:'Edit',exact:true}).click();
 await expect(page.locator('.set-rpe')).toHaveValue('');
 await page.locator('.set-rpe').fill('7');
 await page.reload();await expect(page.locator('.set-rpe')).toHaveValue('7');
 await page.evaluate(()=>{showTab('workouts');showSubTab('workouts','wo-log');reviewWorkout();});
 await page.locator('#confirm-workout-save').click();
 await expect(page.locator('#workout-review')).not.toBeVisible();
 expect(await page.evaluate(id=>data.workouts.find(w=>w.id===id).exercises[0].sets[0],workout.id)).toEqual({reps:5,weight:100,rpe:7,prescribedRpe:6.5,done:true});
 await page.evaluate(()=>{LoadnoteWeekStart.set(6);setUnit('kg');showTab('coach');showSubTab('coach','co-chat');});
 await context.setOffline(true);
 const snapshot=await page.evaluate(()=>JSON.stringify(data.workouts));
 const question='Review my weekly squat, bench, deadlift and accessory volume';
 await page.locator('#chat-input').fill(question);await page.locator('#chat-send-btn').click();
 const msg=page.locator('#chat-messages .assistant').last();
 await expect(msg).toContainText('Completed training weeks: 2026-11-29 to 2026-12-12');
 for(const text of ['Competition Squat','Competition Bench','Sumo Deadlift','All accessory work','target-only set(s); actual effort unknown'])await expect(msg).toContainText(text);
 await expect(msg).not.toContainText('200 kg');
 const evidence=await page.evaluate(q=>LoadnoteCoachConversation.answer(data,q,{asOf:'2026-12-29',unit:'kg',weekStart:6}),question);
 expect(evidence.source).toBe('Offline Coach · logged training volume and progress');
 expect(evidence.evidence[0].exercises.find(e=>e.name==='Competition Squat').targetEvidence).toEqual({targets:3,paired:2,unknown:1,below:0,at:1,above:1});
 expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(snapshot);
});

test('bare RPE needs a fresh meaning and corrected re-import defaults to skipping possible duplicates',async({page})=>{
 await visit(page);
 const sheet='Date,Workout ID,Exercise,Actual Reps,Actual Weight,Unit,RPE,Status\n2025-11-09,A,Competition Squat,5,100,kg,6.5,Completed';
 let d=await open(page);
 const paste=d.getByLabel('Or paste spreadsheet cells');
 await paste.fill(sheet);
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('Choose what the unlabelled RPE column means');
 await expect(d.getByRole('button',{name:/^Add/})).toHaveCount(0);
 const meaning=d.getByLabel('What does the RPE column mean?');
 await expect(meaning).toBeVisible();
 await meaning.selectOption('actual');
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('actual RPE 6.5');
 await d.getByRole('checkbox').check();
 // Replacing the source resets semantic approval and disables stale save.
 await paste.fill(sheet+'\n');
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('Choose what the unlabelled RPE column means');
 await expect(meaning).toHaveValue('');
 await meaning.selectOption('actual');
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Add 1 workout'}).click();
 await expect(d).not.toBeVisible();
 const before=await page.evaluate(()=>data.workouts[0]);
 expect(before.exercises[0].sets[0].rpe).toBe(6.5);
 d=await open(page);
 await d.getByLabel('Or paste spreadsheet cells').fill(sheet+'\n2025-11-10,A,Competition Squat,5,102,kg,7,Completed');
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await d.getByLabel('What does the RPE column mean?').selectOption('prescribed');
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d).toContainText('1 possible duplicate workout(s) will be skipped');
 await expect(d).toContainText('prescribed RPE 6.5');
 await expect(d).toContainText('Compare saved effort');
 await d.getByText('Compare saved effort · A (1 actual, 0 prescribed)',{exact:true}).click();
 await expect(d).toContainText('actual 6.5, prescribed unknown');
 const separate=d.getByLabel('This is a separate workout; add it anyway.');
 await expect(separate).not.toBeChecked();
 const confirm=d.getByLabel(/I checked these are completed workouts/);
 await confirm.check();
 await separate.check();
 await expect(confirm).not.toBeChecked();
 await expect(d.getByRole('button',{name:'Add 2 workouts'})).toBeDisabled();
 await separate.uncheck();
 await confirm.check();await d.getByRole('button',{name:'Add 1 workout'}).click();
 await expect(d).not.toBeVisible();
 const after=await page.evaluate(()=>data.workouts);
 expect(after).toHaveLength(2);
 expect(after.find(w=>w.id===before.id)).toEqual(before);
 expect(after.find(w=>w.date==='2025-11-10').exercises[0].sets[0]).toEqual({reps:5,weight:102,prescribedRpe:7,done:true});
 // If every row is a potential duplicate, no Add action is enabled by default.
 d=await open(page);await d.getByLabel('Or paste spreadsheet cells').fill(sheet.replace(',RPE,',',Prescribed RPE,'));
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await expect(d.getByRole('button',{name:'Add 0 workouts'})).toBeDisabled();
 await d.getByLabel(/I checked these are completed workouts/).check();
 await expect(d.getByRole('button',{name:'Add 0 workouts'})).toBeDisabled();
 await d.getByLabel('This is a separate workout; add it anyway.').check();
 await expect(d.getByRole('button',{name:'Add 1 workout'})).toBeDisabled();
 await d.getByLabel(/I checked these are completed workouts/).check();
 await d.getByRole('button',{name:'Add 1 workout'}).click();await expect(d).not.toBeVisible();
 expect(await page.evaluate(()=>data.workouts.length)).toBe(3);
 expect(await page.evaluate(id=>data.workouts.find(w=>w.id===id),before.id)).toEqual(before);
});

test('weekly effort ledger compares imported targets and actuals offline without counting a partial week',async({page,context})=>{
 await page.clock.install({time:new Date('2026-12-29T15:00:00Z')});
 await visit(page);
 const d=await open(page);
 const sheet=['Date,Exercise,Actual Reps,Actual Weight,Unit,Actual RPE,Prescribed RPE,Status',
  '2026-12-06,Competition Squat,5,100,kg,7,6.5,Completed',
  '2026-12-13,Competition Squat,5,105,kg,7,7,Completed',
  '2026-12-13,Cable Row,12,30,kg,,8,Completed',
  '2026-12-20,Competition Squat,5,110,kg,,7.5,Completed',
  '2026-12-27,Competition Squat,1,145,kg,,8,Completed',
  '2026-12-29,Competition Squat,1,999,kg,,9,Planned'].join('\n');
 await d.getByLabel('Or paste spreadsheet cells').fill(sheet);
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Add 4 workouts'}).click();
 await expect(d).not.toBeVisible();
 await page.evaluate(()=>{LoadnoteWeekStart.set(6);setUnit('kg');showTab('coach');showSubTab('coach','co-chat');});
 await context.setOffline(true);
 const before=await page.evaluate(()=>JSON.stringify(data.workouts));
 async function ask(q){await page.locator('#chat-input').fill(q);await page.locator('#chat-send-btn').click();await expect(page.locator('#chat-send-btn')).toBeEnabled();return page.locator('#chat-messages .assistant').last();}
 let msg=await ask('Show weekly actual vs prescribed RPE for Competition Squat across my imports');
 await expect(msg).toContainText('2026-12-06 to 2026-12-12');
 await expect(msg).toContainText('Target RPE 6.5 (1/1); actual RPE 7 (1/1)');
 await expect(msg).toContainText('1 heavier, 0 unchanged, 0 lighter');
 await expect(msg).toContainText('1 target-only; actual unknown');
 await expect(msg).not.toContainText('2026-12-27');
 msg=await ask('What about this week?');
 await expect(msg).toContainText('2026-12-27 to 2026-12-29 (partial)');
 await expect(msg).toContainText('Target RPE 8 (1/1); actual RPE not recorded (0/1)');
 await expect(msg).not.toContainText('999');
 expect(await page.evaluate(()=>JSON.stringify(data.workouts))).toBe(before);
});

test('next-block recommendations keep target-only effort unknown and follow exact movements offline',async({page,context})=>{
 await page.clock.install({time:new Date('2026-12-29T15:00:00Z')});
 await visit(page);
 const d=await open(page);
 const sheet=['Date,Exercise,Actual Reps,Actual Weight,Unit,Actual RPE,Prescribed RPE,Status',
  '2026-11-29,Competition Squat,5,100,kg,,6.5,Completed',
  '2026-12-06,Competition Squat,5,105,kg,,7,Completed',
  '2026-12-13,Competition Squat,5,110,kg,,7.5,Completed',
  '2026-12-20,Competition Squat,5,115,kg,,8,Completed',
  '2026-12-20,Competition Bench,5,75,kg,,8,Completed',
  '2026-12-20,Cable Row,12,30,kg,,9,Completed',
  '2026-12-27,Competition Squat,1,145,kg,,9,Completed',
  '2026-12-29,Competition Squat,1,999,kg,,10,Planned'].join('\n');
 await d.getByLabel('Or paste spreadsheet cells').fill(sheet);
 await d.getByRole('button',{name:'Preview completed workouts'}).click();
 await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Add 5 workouts'}).click();await expect(d).not.toBeVisible();
 await page.evaluate(()=>{LoadnoteWeekStart.set(6);setUnit('kg');showTab('coach');showSubTab('coach','co-chat');});
 await context.setOffline(true);
 const before=await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]));
 async function ask(q){await page.locator('#chat-input').fill(q);await page.locator('#chat-send-btn').click();await expect(page.locator('#chat-send-btn')).toBeEnabled();return page.locator('#chat-messages .assistant').last();}
 let msg=await ask('Give me next-block recommendations for squat, bench, deadlift and accessories across my imports');
 for(const text of ['Next-block review','2026-11-29 to 2026-12-26','Competition Squat','0/4 actual RPE','Target range 6.5 → 8','Review before changing','All accessory work','Cable Row','No workout or program changed'])await expect(msg).toContainText(text);
 await expect(msg).not.toContainText('Consider increasing');await expect(msg).not.toContainText('145 kg');await expect(msg).not.toContainText('999');
 msg=await ask('What about bench?');await expect(msg).toContainText('Competition Bench');await expect(msg).toContainText('0/1 actual RPE');await expect(msg).not.toContainText('Competition Squat');
 expect(await page.evaluate(()=>JSON.stringify([data.workouts,data.scheduledSessions,data.customPrograms]))).toBe(before);
});

test('v7.64 current program recap agrees with Calendar after a program transition offline',async({page,context})=>{
 const {transition}=require('../fixtures/coach-training-context');
 await page.clock.install({time:new Date('2026-10-18T21:00:00Z')});
 await page.goto('/');await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(async state=>{data=normalizeDataShape({...data,...state});await persistNow(data);},transition());
 await page.reload();await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 const home=await page.evaluate(()=>LoadnoteTodayTraining.inspect(data,{day:today()}));
 expect(JSON.stringify(home)).toContain('Current strength block');
 const before=await page.evaluate(()=>JSON.stringify(data));
 await context.setOffline(true);
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat');});
 await page.locator('#chat-input').fill('How was my training this week?');
 await page.locator('#chat-send-btn').click();const msg=page.locator('#chat-messages .assistant').last();
 await expect(msg).toContainText('Current strength block');
 await expect(msg).toContainText('4/4 scheduled sessions completed');
 await expect(msg).toContainText('2 older session(s) outside this program remain unresolved');
 await expect(msg).not.toContainText('Old personal program');
 await msg.getByRole('button',{name:'Review plan and logged results',exact:true}).click();
 const dialog=page.locator('#coach-followthrough-dialog');await expect(dialog.locator('h3')).toHaveText('Current strength block');
 await expect(dialog).toContainText('4/4 scheduled sessions completed');
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
});

test('v7.64 natural next-block questions use all 22 verified RPE pairs offline',async({page,context})=>{
 const {finalBlock}=require('../fixtures/coach-training-context');
 await page.clock.install({time:new Date('2026-12-28T21:00:00Z')});
 await page.goto('/');await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 await page.evaluate(async state=>{data=normalizeDataShape({...data,...state});await persistNow(data);},finalBlock());
 await page.reload();await expect(page.locator('#coach-companion-launcher')).toBeVisible();
 const before=await page.evaluate(()=>JSON.stringify(data));await context.setOffline(true);
 await page.evaluate(()=>{showTab('coach');showSubTab('coach','co-chat');});
 for(const [q,expected] of [['Should I add a set to my squat next block?','22/22 prescribed sets paired'],['Should I do fewer sumo deadlift sets next block?','Competition Sumo Deadlift'],['Should I keep bench press volume the same next block?','33/33 prescribed sets paired']]){
  await page.locator('#chat-input').fill(q);await page.locator('#chat-send-btn').click();
  const msg=page.locator('#chat-messages .assistant').last();
  await expect(msg).toContainText(expected);await expect(msg).toContainText('next-block recommendations');await expect(msg).toContainText('No workout or program changed');
  await expect(page.locator('#chat-send-btn')).toBeEnabled();
 }
 expect(await page.evaluate(()=>JSON.stringify(data))).toBe(before);
});
