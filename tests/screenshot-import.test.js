const {test}=require('node:test');
const assert=require('node:assert/strict');
const {prepare}=require('../src/product/screenshot-import');
const H=require('../src/product/workout-history-import');
test('extracts literal performed sets and preserves missing effort; underlying preview still requires actuals',()=>{
 const table=H.textTable(prepare('Date: 2025-11-09\nCompetition Squat 5 reps @ 315 lb\nCompetition Squat 3 reps @ 140 kg RPE 8.5','history'));
 assert.deepEqual(table[1],['2025-11-09','Competition Squat','1','5','315','lb','']);
 assert.deepEqual(table[2].slice(-3),['140','kg','8.5']);
 for(const text of ['Week 1\nMon\nSquat 3x5 @ 315 lb','2025-11-09\nPlanned Squat 5 reps @ 315 lb','2025-11-09\nSquat 5 reps @ 315','2025-11-09\nSquat 3x5 reps @ 315 lb'])
  assert.throws(()=>prepare(text,'history'));
});
test('refuses missing table cell boundaries instead of shifting values',()=>{
 assert.throws(()=>prepare('Date  Exercise  Reps  Weight  Unit\n2025-11-09  Squat  5  315','history'),/Column boundaries/);
 assert.match(prepare('Week  Day  Exercise  Sets  Reps\n1  Monday  Squat  3  5','program'),/"1","Monday","Squat","3","5"/);
});

const {readGrid,gridText,convertGrid}=require('../src/product/screenshot-import');
const Program=require('../src/product/custom-program-import');
const source=gridText([
 ['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'],
 ['1','Box Squat','1x5, 2x5','RPE 6.5 (All Sets)','205, 185, 185','215, 195','No','225, 205, 205'],
 ['1','Chest Supported Row','3x12','RPE 8','55x14, 55x13, 55x12 RPE 8','','55x12, 55x12, 55x12','70 + drop set'],
 ['2','Side Plank','3xMax','','',' :35, :30, :25','',''],
 ['2','Bike','30 minutes','','Yes','25 min','','No'],
 ['5','Pulldown','1x12, 1x15','','','','40 kg x 12, 90 lb x 15','']
]);
const options={weekStart:'2025-11-03',dayMap:'Mon,Tue,Thu,Fri,Sat',unit:'lb',useScheme:true};

test('keeps weeks and days aligned, recognizes actual reps and holds, and never imports prescription RPE',()=>{
 const parsed=convertGrid(source,'history',options);
 const raw=H.textTable(parsed.value);
 assert.deepEqual(raw[1],['2025-11-03','Box Squat','5','205','lb','','strength','','']);
 assert.deepEqual(raw.find(r=>r[1]==='Chest Supported Row'&&r[5]==='8').slice(2,6),['12','55','lb','8']);
 assert.deepEqual(raw.filter(r=>r[1]==='Side Plank').map(r=>[r[0],r[6],r[7]]),[['2025-11-11','timed','35'],['2025-11-11','timed','30'],['2025-11-11','timed','25']]);
 assert.equal(raw.find(r=>r[1]==='Bike')[8],'25');
 assert.deepEqual(raw.filter(r=>r[1]==='Pulldown').map(r=>[r[0],r[3],r[4]]),[['2025-11-22','40','kg'],['2025-11-22','90','lb']]);
 assert.ok(parsed.warnings.some(v=>v.includes('only 2 of 3')));
 assert.ok(parsed.warnings.some(v=>v.includes('[Yes]')));
 assert.ok(parsed.warnings.some(v=>v.includes('drop set')));
 assert.equal(H.preview(raw,{workouts:[],exerciseCatalog:[]},{today:'2025-12-31'}).kind,'review');
 assert.ok(parsed.groups.every(g=>g.lines.length));
});
test('weight-only cells require actual reps confirmation; history rejects missing dates and units',()=>{
 const r=convertGrid(source,'history',{...options,useScheme:false});
 assert.ok(!H.textTable(r.value).some(r=>r[1]==='Box Squat'));
 assert.throws(()=>convertGrid(source,'history',{...options,weekStart:'2025-11-04'}),/Monday/);
 assert.throws(()=>convertGrid(source,'history',{...options,unit:''}),/load unit/);
 assert.throws(()=>convertGrid(source,'history',{...options,dayMap:'Mon,Thu,Tue,Fri,Sat'}),/weekday/);
});
test('program keeps planned effort and distinct sets; past actual rep overrides are not treated as prescriptions',()=>{
 const p=Program.pasted(convertGrid(source,'program',options).value);
 const day=p.rows.filter(r=>r.week==='1'&&r.exercise==='Box Squat');
 assert.deepEqual(day.map(r=>[r.day,r.sets,r.reps,r.weight,r.rpe]),[['Monday','1','5','205','6.5'],['Monday','2','5','185','6.5']]);
 assert.ok(!p.rows.some(r=>r.week==='3'&&r.exercise==='Box Squat'));
 assert.ok(!p.rows.some(r=>r.week==='1'&&r.exercise==='Chest Supported Row'&&r.reps!=='12'));
});
test('recovers position instead of folding sparse OCR cells left when another week is blank',()=>{
 const row=(y,cells)=>cells.flatMap(([x,text])=>text.split(' ').map((word,i)=>({text:word,bbox:{x0:x+i*16,x1:x+i*16+12,y0:y,y1:y+10}})));
 const words=[...row(10,[[250,'Day 1']]),...row(35,[[60,'Lifts'],[190,'Rep Scheme'],[310,'Starting Weight'],[450,'Week 1'],[560,'Week 2'],[670,'Week 3'],[780,'Week 4']]),
 ...row(60,[[55,'Box Squat'],[190,'3x5'],[310,'RPE 6'],[450,'195, 195, 195'],[670,'205, 205, 205']]),...row(85,[[250,'Day 2']]),...row(110,[[55,'Bench'],[190,'3x5'],[780,'100, 100, 100']])];
 const grid=readGrid([{paragraphs:[{lines:words.reverse().map(w=>({words:[w]}))}]}]);
 assert.deepEqual(grid[1],['1','Box Squat','3x5','RPE 6','195, 195, 195','','205, 205, 205','']);
 assert.deepEqual(grid[2],['2','Bench','3x5','','','','','100, 100, 100']);
 assert.throws(()=>readGrid([{paragraphs:[{lines:[{words:words.filter(w=>w.bbox.y0>35)}]}]}]),/Day labels|Week header/);
 const from=words=>[{paragraphs:[{lines:[{words}]}]}];
 const cropped=words.filter(w=>w.bbox.y0>=35);
 const recovered=readGrid(from(cropped));
 assert.equal(recovered.leadingDayCount,1);
 assert.deepEqual(recovered,grid);
 assert.equal(grid.leadingDayCount,undefined);
 assert.throws(()=>readGrid(from(cropped.filter(w=>w.bbox.y0!==60))),/Day labels/);
 const mislabeled=cropped.map(w=>w.bbox.y0===85&&w.text==='2'?{...w,text:'3'}:w);
 assert.throws(()=>readGrid(from(mislabeled)),/Day labels/);
 const verified=convertGrid(gridText(recovered),'history',{...options,dayMap:'Mon,Tue'});
 const first=H.textTable(verified.value).filter(r=>r[1]==='Box Squat');
 assert.deepEqual([...new Set(first.map(r=>r[0]))],['2025-11-03','2025-11-17']);
 assert.equal(first.length,6);

});

test('dense grid cell close-ups never move content into adjacent empty cells',()=>{
 const {readGridTiles}=require('../src/product/screenshot-import');
 const layout={dayNumbers:[1,3],x:[0,100,200,300,400,500],stride:40};
 const word=(text,x,y)=>({text,bbox:{x0:x,x1:x+10,y0:y,y1:y+10}});
 const blocks=[{paragraphs:[{lines:[
  {words:[word('95',320,7),word('Bench',21,8),word('90,',305,8)]},
  {words:[word('Squat',15,47),word('215',440,47)]}
 ]}]}];
 const header=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2'];
 assert.deepEqual(readGridTiles(blocks,layout,header),[header,['1','Bench','','','90, 95',''],['3','Squat','','','','215']]);
});

test('grid diagnostics identify the original line, day and field for every missing lift',()=>{
 const {convertGrid}=require('../src/product/screenshot-import');
 const grid=['Day|Lift|Rep Scheme|Starting Weight|Week 1','1|Squat|1x5||185','','1||1x5||185','2||1x5||95'].join('\n');
 assert.throws(()=>convertGrid(grid,'program',{dayMap:'Mon,Tue',unit:'lb'}),e=>{
  assert.deepEqual(e.gridIssues.map(({line,column})=>[line,column]),[[4,1],[5,1]]);
  assert.match(e.gridIssues[1].message,/Day 2.*row 3.*grid line 5.*lift name missing/);
  return true;
 });
});

test('empty interior weeks are locatable without assuming any actual sets',()=>{
 const {convertGrid}=require('../src/product/screenshot-import');
 const grid=['Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2|Week 3','1|Squat|1x5||185||195','2|Bench|1x5||95|95|100'].join('\n');
 const r=convertGrid(grid,'program',{dayMap:'Tues,Thurs',unit:'lb'});
 assert.equal(r.count,5);
 assert.deepEqual(r.issues.map(({line,column})=>[line,column]),[[2,5]]);
 assert.match(r.issues[0].message,/Week 2.*Day 1.*Squat.*blank/);
 assert.throws(()=>convertGrid(grid,'program',{dayMap:'Sun,Tues',unit:'lb'}),/Day 2 \(Tuesday\).*Day 1 \(Sunday\)/);
});

test('each weekday can anchor a training week without changing labeled days or leaking into the next week',()=>{
 const Custom=require('../src/product/custom-program');
 const names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
 const exactDates=['2025-11-03','2025-11-04','2025-11-05','2025-11-06','2025-11-07','2025-11-08','2025-11-09'];
 const grid=gridText([['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2'],['1','Squat','1x5','','225x5','230x5'],['2','Bench','1x5','','135x5','140x5']]);
 for(const [i,weekStart] of exactDates.entries()){
  const dayMap=[names[i],names[(i+2)%7]].join(',');
  const opts={dayMap,unit:'lb',weekStartsOn:i,weekStart};
  const history=H.textTable(convertGrid(grid,'history',opts).value).slice(1);
  const rows=Program.pasted(convertGrid(grid,'program',opts).value).rows;
  const proposal=Custom.build({},{name:'Demo',weeks:2,startDate:weekStart,rows,unit:'lb'});
  const dates=[0,2,7,9].map(offset=>new Date(+new Date(weekStart+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10));
  assert.deepEqual(history.map(row=>row[0]),dates);
  assert.deepEqual(proposal.sessions.map(row=>row.date),dates);
  assert.doesNotThrow(()=>Custom.validate(Custom.save({customPrograms:[]},proposal,{confirmed:true}).customPrograms));
 }
 assert.throws(()=>convertGrid(grid,'program',{unit:'lb',weekStartsOn:6,dayMap:'Sun,Sun'}),/Sunday–Saturday/);
 assert.throws(()=>convertGrid(grid,'history',{unit:'lb',weekStartsOn:6,dayMap:'Sun,Tue',weekStart:'2025-11-03'}),/Sunday date/);
});

test('keeps both conflicting readings in the exact cell and never mutates the wide grid',()=>{
 const {compareGridReadings}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3'];
 const wide=[head,['1','Squat','1x3','','303','','125 kg'],['2','Bench','1x2','','185','','195']];
 const close=[head,['1','Squat','1x3','','383','','125 lb'],['2','Wrong lift','1x2','','285','99','195']];
 assert.deepEqual(compareGridReadings(wide,close).map(({line,column,first,second})=>[line,column,first,second]),[[2,4,'303','383'],[2,6,'125 kg','125 lb']]);
 assert.deepEqual(wide[1].slice(4),['303','','125 kg']);
 assert.deepEqual(compareGridReadings(wide,[head,close[2],close[1]]),[]);
});

test('fills just the selected actual reps, preserving weight, effort, date and skipped sessions',()=>{
 const {applyActualReps,convertGrid}=require('../src/product/screenshot-import');
 const opts={weekStartsOn:6,weekStart:'2026-11-08',dayMap:'Sun',unit:'lb'};
 const prefix='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2|Week 3\n1|Squat|4x5||';
 const draft=convertGrid(prefix+'125 kg RPE 8, 264, 245x2||No','history',opts);
 assert.deepEqual(draft.issues[0].missingReps,[{index:0,weight:'125',unit:'kg'},{index:1,weight:'264',unit:'lb'}]);
 assert.equal(draft.count,1);
 const updated=applyActualReps('125 kg RPE 8, 264, 245x2',[[0,3]]);
 assert.equal(updated,'125 kg × 3 RPE 8, 264, 245x2');
 const result=convertGrid(prefix+updated+'||No','history',opts);
 assert.equal(result.count,2);
 assert.match(result.value,/"2026-11-08","Squat","3","125","kg","8"/);
 assert.equal(result.groups.length,1);
 assert.throws(()=>applyActualReps(updated,[[2,4]]),/actual reps/);
});

test('flags unrecognized photo labels without guessing or blocking known aliases',()=>{
 const {checkGridNames,reviewKey}=require('../src/product/screenshot-import');
 const text=['Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2','1|Rear Nelt Flu|2x10||30x10|',
  '1|Competition Sumo Deadlift|1x3||400x3|','2|Coach’s Row|1x6||65x6|','2|Garbled Empty|1x6||No|'].join('\n');
 const catalog=[{name:'Rear Delt Fly'},{name:'Sumo Deadlift',aliases:['Competition Sumo Deadlift']}];
 const issues=checkGridNames(text,catalog);
 assert.deepEqual(issues.map(x=>[x.line,x.name,x.suggestions]),[[2,'Rear Nelt Flu',['Rear Delt Fly']],[4,'Coach’s Row',[]]]);
 assert.deepEqual(checkGridNames(text,catalog,new Set([reviewKey(4,'Coach’s Row')])).map(x=>x.line),[2]);
 assert.match(text,/Rear Nelt Flu\|2x10\|\|30x10\|/);
});

test('photo review corrects only selected literal repeats and preserves every other cell',()=>{
 const {checkGridNames,correctGridNames}=require('../src/product/screenshot-import');
 const text=['Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2','1|Rear Nelt Flu|2x10||30x10|','',
  '1\tRear Nelt Flu\t1x6\t45\t55x6 RPE 8\tNo','2|Rear Nelt FlU|1x4||120x4|','2|Rear Nelt Flu|1x6||No|'].join('\n');
 const issues=checkGridNames(text,[]);
 assert.deepEqual(issues.map(x=>x.line),[2,4,5]);
 const result=correctGridNames(text,issues.slice(0,2),'Rear Delt Fly');
 assert.equal(result.text,text.replace('Rear Nelt Flu','Rear Delt Fly').replace('Rear Nelt Flu','Rear Delt Fly'));
 assert.deepEqual(checkGridNames(result.text,[],new Set(result.keys)).map(x=>x.line),[5]);
 assert.equal(correctGridNames(text,[issues[0]],'Rear Delt Fly').text,text.replace('Rear Nelt Flu','Rear Delt Fly'));
 assert.throws(()=>correctGridNames(text,issues,'Row'),/grid changed/);
 assert.throws(()=>correctGridNames(text.replace('1|Rear','2|Rear'),issues.slice(0,1),'Row'),/grid changed/);
 for(const value of ['Row|315','Row\t315','Row\n315',''])assert.throws(()=>correctGridNames(text,issues.slice(0,1),value),/one exercise/);
});
test('short OCR lookalikes and digit substitutions remain suggestions only',()=>{
 const {checkGridNames}=require('../src/product/screenshot-import');
 const issues=checkGridNames('Day|Lift|Rep Scheme|Starting Weight|Week 1\n1|RD1|1x5||100x5\n2|8ench Pre55|1x3||145x3\n3|RDL|1x3||85x3',[{name:'Romanian Deadlift',aliases:['RDL']},{name:'Bench Press'}]);
 assert.deepEqual(issues.map(i=>[i.name,i.suggestions]),[['RD1',['Romanian Deadlift']],['8ench Pre55',['Bench Press']]]);
});

test('individual OCR corrections keep set positions, effort, units and missing reps separate',()=>{
 const {correctEntries,convertGrid}=require('../src/product/screenshot-import');
 const cell='125 kg x 5 RPE 8, 2O5x4, 180 lb, , 155x6';
 const grid='Day|Lift|Rep Scheme|Starting Weight|Week 1\n1|Squat|5x5||';
 const opts={weekStart:'2026-11-02',dayMap:'Mon',unit:'lb'};
 const issue=convertGrid(grid+cell,'history',opts).issues[0];
 assert.deepEqual(issue.unclear,[{index:1,original:'2O5x4'},{index:3,original:''}]);
 assert.equal(issue.missingReps[0].index,2);
 const changes=issue.unclear.map((entry,i)=>({...entry,replacement:i?'175x3':'205x4'}));
 const fixed=correctEntries(cell,changes);
 assert.equal(fixed,'125 kg x 5 RPE 8,205x4, 180 lb,175x3, 155x6');
 assert.equal(convertGrid(grid+fixed,'history',opts).count,4);
 for(const replacement of ['','1,2','1|2','1\n2','1\t2'])assert.throws(()=>correctEntries(cell,[{...changes[0],replacement}]));
 assert.throws(()=>correctEntries(fixed,changes),/changed/);
 assert.throws(()=>correctEntries(cell,[changes[0],changes[0]]),/changed/);
});

test('weekly review counts source entries before target compaction and exposes empty weeks',()=>{
 const {convertGrid}=require('../src/product/screenshot-import');
 const grid=['Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2|Week 3',
  '1|Squat|2x5||125x5,125x5||125x5,blur','2|Row|1x6||No|Skip|70x6'].join('\n');
 const opts={weekStart:'2026-11-02',dayMap:'Mon,Thu',unit:'lb'};
 for(const mode of ['history','program']){
  const r=convertGrid(grid,mode,opts);
  // Unexplained text can change the entire cell's identity; neither adjacent set is accepted.
  assert.equal(r.count,mode==='history'?3:2);
  assert.deepEqual(r.weekReview,[
   {week:1,sessions:1,included:2,skippedCells:1,skippedEntries:0,blankCells:0,omitted:0,firstIssue:null},
   {week:2,sessions:0,included:0,skippedCells:1,skippedEntries:0,blankCells:1,omitted:0,firstIssue:{line:2,column:5}},
   {week:3,sessions:1,included:1,skippedCells:0,skippedEntries:0,blankCells:0,omitted:2,firstIssue:{line:2,column:6}}
  ]);
 }
 const mixed=convertGrid('Day|Lift|Rep Scheme|Starting Weight|Week 1\n1|Row|2x6||60x6,:30','history',{...opts,dayMap:'Mon'});
 assert.equal(mixed.weekReview[0].omitted,2);
 assert.equal(mixed.weekReview[0].included,0);
});

test('batch corrections preserve edits across cells and combine set and rep corrections atomically',()=>{
 const {applyGridCorrections,convertGrid}=require('../src/product/screenshot-import');
 const raw=['Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2','1|Bench Press|3x5||135x5,13Sx5,125 lb RPE 8|No','2|Squat|2x3||2O5x3,185 kg|'].join('\n');
 const changes=[
  {line:2,column:4,original:'135x5,13Sx5,125 lb RPE 8',kind:'set',index:1,replacement:'135x5'},
  {line:2,column:4,original:'135x5,13Sx5,125 lb RPE 8',kind:'reps',index:2,replacement:'4'},
  {line:3,column:4,original:'2O5x3,185 kg',kind:'set',index:0,replacement:'205x3'},
  {line:3,column:4,original:'2O5x3,185 kg',kind:'reps',index:1,replacement:'3'}];
 const fixed=applyGridCorrections(raw,changes,raw);
 assert.match(fixed,/135x5, 135x5, 125 lb × 4 RPE 8\|No/);
 assert.match(fixed,/205x3, 185 kg × 3\|$/);
 const result=convertGrid(fixed,'history',{weekStart:'2026-11-02',dayMap:'Mon,Thu',unit:'lb'});
 assert.equal(result.count,5);assert.equal(result.weekReview[0].omitted,0);assert.equal(result.weekReview[1].included,0);
 assert.throws(()=>applyGridCorrections(raw,[...changes,{...changes[0],kind:'cell',replacement:'125x4'}],raw),/either/);
 assert.throws(()=>applyGridCorrections(raw.replace('2O5x3','215x3'),changes,raw),/reviewed grid changed/);
 assert.throws(()=>applyGridCorrections(raw,[...changes.slice(0,3),{...changes[3],replacement:'0'}],raw),/actual reps/);
});

test('close-up coverage reports uncertain and additional rows without inventing data',()=>{
 const {gridReadCoverage}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1'];
 const wide=[head,['1','Bench Press','1x5','','135'],['1','Row','1x8','','100'],['2','Squat','1x5','','225']];
 const detail=[head,['1','Bench Press','1x5','','135'],['1','R0w','1x8','','100'],['2','Squat','1x5','','225'],['2','Curl','1x12','','45'],['2','','','','']];
 assert.deepEqual(gridReadCoverage(wide,detail),{checkedRows:2,totalRows:3,extraRows:1});
});

test('suspicious adjacent comparable loads are review warnings only',()=>{
 const {convertGrid}=require('../src/product/screenshot-import');
 const grid=['Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2|Week 3','1|Bench|2x5||135x5,135x5|315x5,315x5|140 kg x 5,140 kg x 5','1|Row|1x5||100x5||220x5'].join('\n');
 const r=convertGrid(grid,'history',{weekStart:'2026-11-02',dayMap:'Mon',unit:'lb'});
 const suspicious=r.issues.filter(i=>i.suspect);
 assert.equal(suspicious.length,2);assert.match(suspicious[0].message,/135 to 315 lb/);assert.match(suspicious[1].message,/load units differ/);
 assert.equal(r.count,8);assert.match(r.value,/"315"/);assert.equal(r.weekReview[1].omitted,0);
});

test('remembered names are exact, bounded, explicit suggestions and never change the grid',()=>{
 const F=require('../src/product/screenshot-import');
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const grid=F.gridText([['Day','Lift','Rep Scheme','Starting Weight','Week 1'],['1','Rear Nelt Flu','1x10','','30x10']]);
 assert.deepEqual(F.readNameMemory(storage),[]);
 F.saveNameMemory(storage,[{from:'Rear Nelt Flu',to:'Rear Delt Fly',weight:999},{from:'Bad|Grid',to:'Squat'},{from:'303',to:'Squat'},{from:'Keep',to:'Keep'}]);
 assert.deepEqual(F.readNameMemory(storage),[{from:'Rear Nelt Flu',to:'Rear Delt Fly'}]);
 assert.equal(F.nameMemorySuggestion(F.readNameMemory(storage),'Rear Nelt Flu'),'Rear Delt Fly');
 assert.equal(F.nameMemorySuggestion(F.readNameMemory(storage),'Rear Nelt Flv'),'');
 assert.equal(F.nameMemorySuggestion(F.readNameMemory(storage),'rear nelt flu'),'');
 assert.equal(F.checkGridNames(grid,[{name:'Rear Delt Fly'}])[0].name,'Rear Nelt Flu');
 assert.match(grid,/30x10/);
 F.saveNameMemory(storage,Array.from({length:65},(_,i)=>({from:'OCR lift '+i,to:'Custom lift '+i})));
 assert.equal(F.readNameMemory(storage).length,60);
 F.forgetNameMemory(storage,'OCR lift 64');
 assert.equal(F.nameMemorySuggestion(F.readNameMemory(storage),'OCR lift 64'),'');
 F.forgetNameMemory(storage);
 assert.deepEqual(F.readNameMemory(storage),[]);
 const broken={getItem:()=>'{malformed',setItem:()=>{throw Error('quota')},removeItem:()=>{}};
 assert.deepEqual(F.readNameMemory(broken),[]);
 assert.throws(()=>F.saveNameMemory(broken,[{from:'Typo',to:'Exercise'}]),/quota/);
});

test('correction coordinates stay bound to exact reviewed rows and columns, even at equal weights',()=>{
 const {applyGridCorrections}=require('../src/product/screenshot-import');
 const header='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2';
 const bench='1|Bench Press|1x5||135 lb|135 lb',squat='1|Squat|1x5||135 lb|135 lb';
 const raw=[header,bench,squat].join('\n');
 const changes=[{line:2,column:4,original:'135 lb',kind:'reps',index:0,replacement:'4'}];
 for(const changed of [[header,squat,bench].join('\n'),raw.replace('Bench Press','Deadlift'),raw.replace('Week 1|Week 2','Week 2|Week 1'),raw.replace('1|Squat','2|Squat')]){
  assert.throws(()=>applyGridCorrections(changed,changes,raw),/reviewed grid changed/);
 }
 assert.throws(()=>applyGridCorrections(raw,changes),/reviewed grid changed/);
 assert.equal(applyGridCorrections(raw,changes,raw),[header,bench.replace('135 lb|','135 lb × 4|'),squat].join('\n'));
});

test('accepts labeled day sections and explicit blank continuations with original coordinates',()=>{
 const F=require('../src/product/screenshot-import');
 const opts={weekStart:'2026-11-02',dayMap:'Mon,Thu',unit:'lb'};
 const grid=['Day|Exercise|Sets / Reps|Start Load|Week #1|Week 2','Day 1|||||','|Bench Press|1x5||135x5 @8|','|Row|1x8||100x8|No','Day 2|Squat|1x5||185x5|','|Curl|1x8||25x8|'].join('\n');
 const r=F.convertGrid(grid,'history',opts),rows=H.textTable(r.value).slice(1);
 assert.equal(r.continued,3);
 assert.deepEqual(rows.map(row=>row.slice(0,2)),[['2026-11-02','Bench Press'],['2026-11-02','Row'],['2026-11-05','Squat'],['2026-11-05','Curl']]);
 assert.equal(rows[0][5],'8');assert.equal(r.weekReview[1].included,0);
 const issue=F.checkGridNames(grid,[]).find(x=>x.name==='Row');
 assert.equal(issue.day,'1');assert.equal(issue.line,4);
 assert.equal(F.correctGridNames(grid,[issue],'Cable Row').text,grid.replace('|Row|','|Cable Row|'));
 for(const bad of [grid.replace('Day 1|||||\n',''),grid.replace('|Row|','\n|Row|'),grid.replace('Day 2|Squat','Day 9|Squat'),grid.replace('Week #1|Week 2','Week 2|Week #1')])assert.throws(()=>F.convertGrid(bad,'history',opts));
});
test('accepts explicit load × reps @ effort and skips only explicit slots without shifting prescribed positions',()=>{
 const F=require('../src/product/screenshot-import');
 const opts={weekStart:'2026-11-02',dayMap:'Mon',unit:'lb',useScheme:true};
 const raw='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2\n1|Squat|1x5,1x4,1x3||135.5×5 @8.5, skip, 125|';
 const r=F.convertGrid(raw,'history',opts),rows=H.textTable(r.value).slice(1);
 assert.deepEqual(rows.map(x=>x.slice(2,6)),[['5','135.5','lb','8.5'],['3','125','lb','']]);
 assert.equal(r.weekReview[0].skippedEntries,1);assert.equal(r.weekReview[0].omitted,0);assert.equal(r.weekReview[1].included,0);
 const ambiguous=F.convertGrid(raw.replace('135.5×5 @8.5, skip, 125','135 @8, 135x5 @11, 135x5 @8%'),'history',opts);
 assert.equal(ambiguous.count,0);assert.equal(ambiguous.weekReview[0].omitted,3);
});
test('timed results keep valid holds and offer duration correction for ambiguous bare number',()=>{
 const F=require('../src/product/screenshot-import');
 const raw='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2\n1|Side Plank Hold|3x:30||:30, :30, 30|';
 const opts={weekStart:'2026-11-02',dayMap:'Mon',unit:'lb'};
 for(const useScheme of [false,true]){
  const r=F.convertGrid(raw,'history',{...opts,useScheme});
  assert.equal(r.count,2);assert.equal(r.weekReview[0].omitted,1);
  assert.deepEqual(r.issues[0].missingReps,[]);assert.deepEqual(r.issues[0].unclear,[{index:2,original:'30',duration:true}]);
  assert.deepEqual(H.textTable(r.value).slice(1).map(x=>x.slice(6,8)),[['timed','30'],['timed','30']]);
  const corrected=F.applyGridCorrections(raw,[{line:2,column:4,original:':30, :30, 30',kind:'set',index:2,replacement:':30'}],raw);
  assert.equal(F.convertGrid(corrected,'history',{...opts,useScheme}).count,3);
 }
 const mixed=F.convertGrid(raw.replace(':30, :30, 30',':30, skip, 30 lb x 5'),'history',opts);
 assert.equal(mixed.count,0);assert.equal(mixed.weekReview[0].omitted,2);assert.equal(mixed.weekReview[0].skippedEntries,1);
});
test('explicit unit changes are warnings only and preserve each performed result',()=>{
 const F=require('../src/product/screenshot-import');
 const raw='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2\n1|Row|2x5||80x5,80x5|80 kg x 5,80 kg x 5';
 const r=F.convertGrid(raw,'history',{weekStart:'2026-11-02',dayMap:'Mon',unit:'lb'});
 assert.equal(r.count,4);assert.match(r.issues[0].message,/load units differ/);
 assert.deepEqual(H.textTable(r.value).slice(1).map(row=>row.slice(3,5)),[['80','lb'],['80','lb'],['80','kg'],['80','kg']]);
});

test('OCR header aliases preserve sparse week column anchors',()=>{
 const row=(y,cells)=>cells.flatMap(([x,text])=>text.split(' ').map((word,i)=>({text:word,bbox:{x0:x+i*16,x1:x+i*16+12,y0:y,y1:y+10}})));
 const words=[...row(10,[[250,'Day 1']]),...row(35,[[60,'Exercise'],[190,'Sets / Reps'],[310,'Start Load'],[450,'Week #1'],[560,'Week #2'],[670,'Week #3']]),
 ...row(60,[[55,'Squat'],[190,'1x5'],[450,'135x5 @8'],[670,'145x5']])];
 const grid=readGrid([{paragraphs:[{lines:[{words}]}]}]);
 assert.deepEqual(grid[1],['1','Squat','1x5','','135x5 @8','','145x5']);
});

test('dense physical cells prefer enlarged reads, retain blanks, and block differing or missing digits',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3'];
 const wide=[head,['1','Squat','1x5','','junk 18','', '303'],['2','Row','1x8','','90','noise','']];
 const primary=[head,['1','Squat','1x5','','308','','383'],['2','Row','1x8','','90','','']];
 const contrast=[head,['1','Squat','1x5','','308','','303'],['2','Row','1x8','','90','','']];
 const ink=[[true,true,false,true,false,true],[true,true,false,true,true,false]];
 const result=combineDenseReadings(wide,primary,contrast,ink);
 assert.deepEqual(result.rows, [head,['1','Squat','1x5','','308','','383'],['2','Row','1x8','','90','noise','']]);
 assert.deepEqual(result.issues.map(x=>[x.line,x.column]),[[2,6],[3,5]]);
 assert.ok(result.issues[0].options.some(x=>x.value==='303'));
 // A credible wide read can differ even when two enlarged reads agree.
 contrast[1][6]='383';
 assert.equal(combineDenseReadings(wide,primary,contrast,ink).issues[0].column,6);
 assert.throws(()=>combineDenseReadings(wide,primary.slice(0,2),contrast,ink),/match/);
 const missing=combineDenseReadings(wide,primary,null,ink);
 assert.ok(missing.issues.some(x=>x.column===4));
});

test('packed cell OCR uses physical rectangles and rejects crossing words',()=>{
 const {readGridTiles}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2'];
 const layout={dayNumbers:[1,2],columns:5,positions:[{r:0,c:0,left:0,right:100,top:0,bottom:40},{r:0,c:3,left:100,right:200,top:0,bottom:40},{r:1,c:0,left:0,right:100,top:50,bottom:90},{r:1,c:4,left:100,right:200,top:50,bottom:90}]};
 const word=(text,x0,x1,y0,y1)=>({text,bbox:{x0,x1,y0,y1}});
 const blocks=[{paragraphs:[{lines:[{words:[word('Squat',10,80,10,30),word('303',110,140,10,30),word('false merge',90,145,12,30),word('Bench',12,80,55,75),word('225',110,140,55,75)]}]}]}];
 assert.deepEqual(readGridTiles(blocks,layout,head),[head,['1','Squat','','','303',''],['2','Bench','','','','225']]);
});

test('even matching enlarged numeric readings with low confidence pause for confirmation',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1'];
 const wide=[head,['1','Squat','1x5','','unreadable']];
 const pass=()=>{const row=['1','Squat','1x5','','383'];Object.defineProperty(row,'cellConfidence',{value:[null,95,95,null,56]});return [head,row];};
 const r=combineDenseReadings(wide,pass(),pass(),[[true,true,false,true]]);
 assert.deepEqual(r.issues.map(x=>[x.line,x.column]),[[2,4]]);
 assert.match(r.issues[0].message,/low OCR confidence/);
});

test('individual numeric reads are proposals, not accepted corrections, and keep notes and blank cells',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4','Week 5'];
 const wide=[head,['1','Squat','1x5','','383','No','', 'Band assist','135x5 @8']];
 const primary=[head,['1','Squat','1x5','','383','No','','Band assist','135x5 @8']];
 const contrast=[head,['1','Squat','1x5','','383','No','','Band assist','135x5 @8']];
 const line=['1','','','','303','0','123','80','135x5 @9'];
 Object.defineProperty(line,'cellConfidence',{value:[null,null,null,null,95,96,98,99,60]});
 const focused=[head,line],ink=[[true,true,false,true,true,false,true,true]];
 const result=combineDenseReadings(wide,primary,contrast,ink,focused);
 assert.deepEqual(result.rows[1],['1','Squat','1x5','','303','No','','Band assist','135x5 @8']);
 assert.deepEqual(result.issues.map(x=>x.column),[4,5,7,8]);
 assert.ok(result.issues[0].options.some(o=>o.label==='Individual cell'&&o.value==='303'));
 assert.ok(result.issues[0].options.some(o=>o.value==='383'));
 assert.ok(result.issues[3].options.some(o=>o.value==='135x5 @9'));
 assert.equal(combineDenseReadings(wide,primary,contrast,ink).issues.length,0);
 assert.throws(()=>combineDenseReadings(wide,primary,contrast,ink,[head]),/match/);
});

test('a focused number cannot silently remove an explicit duration, unit, rep or effort marker',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
 const row=['1','Squat','1x5','',':30','135 kg','135x5','135x5 @8'];
 const focus=['1','','','','130','135','135','135x5'];
 Object.defineProperty(focus,'cellConfidence',{value:[null,null,null,null,95,95,95,95]});
 const result=combineDenseReadings([head,row],[head,row],[head,row],[[true,true,false,true,true,true,true]],[head,focus]);
 assert.deepEqual(result.rows[1],row);
 assert.deepEqual(result.issues.map(x=>x.column),[4,5,6,7]);
});

test('recovered table edges require independently numbered Weeks and first plus another Day',()=>{
 const {readGrid}=require('../src/product/screenshot-import');
 const geometry={edges:[0,100,200,300,400,500],days:[{start:0,end:15},{start:60,end:75},{start:100,end:115}],headerEnd:34,
  layout:[{day:1,top:36,bottom:60},{day:2,top:76,bottom:100},{day:3,top:116,bottom:140}],recoveredOuter:true,trailingCrop:true};
 const word=(text,x,y)=>({text,bbox:{x0:x-10,x1:x+10,y0:y-3,y1:y+3}});
 const header=[word('Lifts',50,24),word('Rep Scheme',150,24),word('Starting Weight',250,24),word('Week 1',350,24),word('Week 2',450,24)];
 const exercise=(name,y)=>[word(name,50,y),word('1x5',150,y),word('135',350,y)];
 const source=[word('Day 1',250,7),...header,...exercise('Squat',45),word('Day 2',250,67),...exercise('Bench',85),...exercise('Row',127)];
 const blocks=words=>[{paragraphs:[{lines:[{words}]}]}];
 const r=readGrid(blocks(source),geometry);
 assert.equal(r.physicalLayout,true);assert.equal(r.dayLayoutReview,true);assert.deepEqual(r.slice(1).map(row=>row[0]),['1','2','3']);
 assert.throws(()=>readGrid(blocks(source.filter(w=>w.text!=='Day 1')),geometry),/first Day/);
 const isolated={...geometry,verifiedBandLabels:[1,2,3]};
 const restored=readGrid(blocks(source.filter(w=>w.text!=='Day 1')),isolated);
 assert.equal(restored.physicalLayout,true);assert.equal(restored.dayLayoutReview,undefined);
 assert.throws(()=>readGrid(blocks(source),{...geometry,verifiedBandLabels:[2,2,3]}),/disagrees/);
 assert.throws(()=>readGrid(blocks(source),{...geometry,layout:undefined}),/complete physical rows/);

 assert.throws(()=>readGrid(blocks(source.map(w=>w.text==='Day 1'?{...w,text:'Day 2'}:w)),geometry),/disagrees|could not be verified/);
 assert.throws(()=>readGrid(blocks(source.filter(w=>w.text!=='Week 2')),geometry),/Week or Day labels could not be verified/);
});

test('numeric detail is an extra review choice, never silent acceptance or a replacement for notes',()=>{
 const {combineDenseReadings,numericDetailEligible}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4','Week 5','Week 6','Week 7'];
 const row=['1','Squat','1x5','','383, 264','No','','135x5 @8',':45','135 kg','220'];
 const detail=['1','','','','303, 264','0','99','135x5','45','135','225'];
 const out=combineDenseReadings([head,row],[head,row],[head,row],[[true,true,false,true,true,false,true,true,true,true]],null,[head,detail]);
 assert.deepEqual(out.rows[1],row);
 assert.deepEqual(out.issues.map(x=>x.column),[4,10]);
 assert.deepEqual(out.issues.map(x=>x.options.at(-1)),[{label:'Numeric detail',value:'303, 264'},{label:'Numeric detail',value:'225'}]);
 assert.equal(numericDetailEligible(['383, 264','303, 264','']),true);
 assert.equal(numericDetailEligible(['383','']),false);
 assert.equal(numericDetailEligible(['383','303','No']),false);
 assert.equal(numericDetailEligible(['135 kg','135 kg']),false);
 assert.throws(()=>combineDenseReadings([head,row],[head,row],[head,row],[[true,true,false,true,true,false,true,true,true,true]],null,[head]),/match/);
});

test('per-set choices bind to one physical cell and require equal-length numeric lists',()=>{
 const {numericReviewParts}=require('../src/product/screenshot-import');
 const issue={column:4,first:'205, 185, 185',options:[{value:'205, 195, 175'},{value:'205, 195'},{value:'No, 195, 185'},{value:'205, 185, 185, 200'}]};
 assert.deepEqual(numericReviewParts(issue),[{value:'205',choices:['205']},{value:'185',choices:['185','195']},{value:'185',choices:['185','175']}]);
 assert.equal(numericReviewParts({...issue,column:2}),null);
 assert.equal(numericReviewParts({...issue,first:'No, 195, 185'}),null);
 assert.equal(numericReviewParts({...issue,options:[{value:'205, 195'}]}),null);
 assert.equal(numericReviewParts({column:4,first:'205, 185',options:[{value:'205, 185, 175'}]}),null);
});

test('raw-line OCR is limited to likely weight-only cells, preserving explicit notation and notes',()=>{
 const {preferRawNumericLine}=require('../src/product/screenshot-import');
 assert.equal(preferRawNumericLine(['303, 265','383, 265','']),true);
 assert.equal(preferRawNumericLine(['303.5, 265','3O3.5, 265']),true);
 for(const value of ['135 x 5','135 kg','135 @8','RPE 8',':45','No','Yes','Skip','Band assist','135%']){
  assert.equal(preferRawNumericLine(['135',value]),false,value);
 }
 assert.equal(preferRawNumericLine(['','']),false);
});

test('strong raw weight line can improve only the first proposal while preserving all conflicting review choices',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4','Week 5','Week 6'];
 const row=['1','Squat','1x5','','383, 285','383, 285','383, 285','135x5 @8','No',''];
 const raw=['1','','','','303, 285','303, 285','303','135','0','99'];
 Object.defineProperty(raw,'cellConfidence',{value:[null,null,null,null,90,60,95,95,95,95]});
 const result=combineDenseReadings([head,row],[head,row],[head,row],[[true,true,false,true,true,true,true,true,false]],null,null,[head,raw]);
 assert.deepEqual(result.rows[1],['1','Squat','1x5','','303, 285','383, 285','383, 285','135x5 @8','No','']);
 assert.deepEqual(result.issues.map(x=>x.column),[4,5,6]);
 assert.ok(result.issues[0].options.some(o=>o.label==='Cell read'&&o.value==='383, 285'));
 assert.ok(result.issues[0].options.some(o=>o.label==='Raw weight line'&&o.value==='303, 285'));
 assert.equal(result.issues[1].first,'383, 285');
 assert.equal(result.issues[2].first,'383, 285');
 assert.throws(()=>combineDenseReadings([head,row],[head,row],[head,row],[[true,true,false,true,true,true,true,true,false]],null,null,[head]),/match/);
});

test('moderate raw weight confidence only changes the proposal with existing conflicting evidence',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2'];
 const first=['1','Squat','1x5','','383, 285','383, 285'],contrast=['1','Squat','1x5','','303, 285','383, 285'];
 const raw=['1','','','','303, 285','303, 285'];
 Object.defineProperty(raw,'cellConfidence',{value:[null,null,null,null,66,66]});
 const result=combineDenseReadings([head,first],[head,first],[head,contrast],[[true,true,false,true,true]],null,null,[head,raw]);
 assert.deepEqual(result.rows[1],['1','Squat','1x5','','303, 285','383, 285']);
 assert.deepEqual(result.issues.map(x=>x.column),[4,5]);
 assert.ok(result.issues[0].options.some(o=>o.value==='383, 285'));
});

test('independent synthetic glyph reader recognizes slashed zeros without changing other digits',()=>{
 const D=require('../src/product/screenshot-digit-reader'),samples=require('./fixtures/screenshot-digit-synthetic.json');
 for(const sample of samples){
  if(sample.name.startsWith('eight-')){assert.equal(D.read(sample,'88, 96, 680'),null);continue;}
  assert.equal(D.read(sample,'285, 298, 387'),'205, 290, 307');
  assert.equal(D.read(sample,'205, 290, 307'),null);
  assert.equal(D.read(sample,'285 x 5 @8'),null);
  assert.equal(D.read({...sample,ink:false},'285'),null);
 }
 assert.equal(D.validCorrection('385, 268.9','305, 260.0'),true);
 for(const value of ['305, 260, 0','305, 2600','305, 260.0 kg','305,  260.0','315, 260.0'])assert.equal(D.validCorrection('385, 268.9',value),false,value);
 assert.equal(D.eligible('385, 268',['385, 268','385, 268','','',''],'garbled words'),true);
 for(const value of ['125 kg','5 x 8','65 @8',':45','75+25','No','Grey machine 100','90%']){
  assert.equal(D.eligible('385, 268',['385, 268',value,'385, 268','',''],'wide'),false,value);
 }
 assert.equal(D.eligible('385',['385','','','','385'],'wide'),false);
 assert.equal(D.eligible('385',['385','385','','',''],'75 x 5'),false);
 assert.equal(D.eligible('385',['385','385','','',''],'Grey machine 385'),false);
 assert.equal(D.eligible('38 5',['385','385','','',''],'wide'),false);
});

test('pixel digit proposal is scoped to one weight cell and always requires review',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const head=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4','Week 5','Week 6'];
 const row=['1','Squat','1x5','','383, 288','383, 288','383, 288','','No','135x5 @8'];
 const wide=['1','Squat','1x5','','383, 288','383, 288','383, 288','','No','135x5 @8'];
 const contrast=[...row];contrast[5]='383.5 kg';
 const pixel=['1','','','','303, 280','303, 280','303, 28','99','0','135'];
 const result=combineDenseReadings([head,wide],[head,row],[head,contrast],[[true,true,false,true,true,true,false,true,true]],null,null,null,[head,pixel]);
 assert.deepEqual(result.rows[1],['1','Squat','1x5','','303, 280','383, 288','383, 288','','No','135x5 @8']);
 const issue=result.issues.find(x=>x.column===4);
 assert.equal(issue.first,'303, 280');
 assert.ok(issue.options.some(o=>o.label==='Cell read'&&o.value==='383, 288'));
 assert.ok(issue.options.some(o=>o.label==='Pixel digit read'&&o.value==='303, 280'));
 assert.deepEqual(result.issues.filter(x=>x.options.some(o=>o.label==='Pixel digit read')).map(x=>x.column),[4]);
 assert.throws(()=>combineDenseReadings([head,wide],[head,row],[head,contrast],[[true,true,false,true,true,true,false,true,true]],null,null,null,[head]),/match/);
});

test('symbol pixel reader recognizes synthetic rep, plus, comma and duration glyphs with physical corroboration',()=>{
 const S=require('../src/product/screenshot-symbol-reader'),samples=require('./fixtures/screenshot-symbol-synthetic.json');
 for(const cell of samples){
  const paths=S.recognize(cell);
  assert.equal(paths[0].text,cell.text);
  assert.equal(S.choose(cell.prior,cell.physical,'',paths,cell.scheme),cell.text);
  assert.equal(S.choose(cell.text,[cell.text,cell.text,cell.prior,''],'',paths,cell.scheme),null);
  assert.equal(S.choose(cell.prior,[cell.physical[0],cell.physical[1],'No',''],'',paths,cell.scheme),null);
  assert.equal(S.choose(cell.prior,[cell.physical[0],cell.physical[1],'80 kg',''],'',paths,cell.scheme),null);
  assert.equal(S.choose(cell.prior,cell.physical,'',paths.map(p=>({...p,min:.4})),cell.scheme),null);
  if(cell.scheme.length)assert.equal(S.choose(cell.prior,cell.physical,'',paths,[]),null);
  assert.equal(S.recognize({...cell,ink:false}),null);
 }
 assert.equal(S.candidateKind('6872',['68 72','68 72','68,72',''],'','68,72'),'separator');
 assert.equal(S.candidateKind('6872',['6872','6872','',''],'','68,72'),'');
 assert.equal(S.candidateKind('68.72',['68.72','68.72','',''],'','68,72'),'');
 assert.equal(S.candidateKind('46x5@8',['46x5@8','46x5@9','46x5',''],'','46x5'),'');
 assert.equal(S.candidateKind('46x5,68x6',['46x5,68x6','46x5,69x6','',''],'','46x5.68x6'),'');
 assert.equal(S.candidateKind('60+15',['60+15','6015','',''],'','6015'),'');
 assert.equal(S.candidateKind('6872',['68 72','68 72','68x72',''],'','68,72'),'');
 assert.equal(S.candidateKind('90%',['90%','90','90',''],'','90'),'');
 assert.equal(S.candidateKind('',['','','',''],'','60,15'),'');
});

test('symbol proposals stay in the reviewed physical cell and preserve units, effort, blanks and notes',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const h=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4','Week 5','Week 6'];
 const a=['1','Side Plank','3x:Max','','829,818,856','45 kg','46x5@8','No','','68,72'];
 const b=['1','Side Plank','3x:Max','','29,18,56','45 kg','46x5@9','No','','68,72'];
 const symbol=['1','','','',':29,:18,:56','45','46x5','0','25','6872'];
 const ink=[[true,true,false,true,true,true,true,false,true]];
 const out=combineDenseReadings([h,a],[h,a],[h,b],ink,null,null,null,null,[h,symbol]);
 assert.deepEqual(out.rows[1],['1','Side Plank','3x:Max','',':29,:18,:56','45 kg','46x5@8','No','','68,72']);
 const issue=out.issues.find(x=>x.column===4);
 assert.equal(issue.first,':29,:18,:56');
 assert.ok(issue.options.some(o=>o.label==='Cell read'&&o.value===a[4]));
 assert.ok(issue.options.some(o=>o.label==='Pixel symbol read'&&o.value===symbol[4]));
 assert.deepEqual(out.issues.filter(i=>i.options.some(o=>o.label==='Pixel symbol read')).map(i=>i.column),[4]);
 assert.throws(()=>combineDenseReadings([h,a],[h,a],[h,b],ink,null,null,null,null,[h]),/match/);
});

test('complete-line reader decodes repeated glyphs and requires separate corroboration',()=>{
 const L=require('../src/product/screenshot-line-reader');
 const frame=(k)=>Array.from({length:20},(_,i)=>i===k?0:-30);
 // CTC blank between repeated glyphs distinguishes 55 from 5.
 assert.equal(L.decode([frame(6),frame(0),frame(6)])[0].text,'55');
 assert.equal(L.decode([frame(6),frame(6)])[0].text,'5');
 const p=(text,confidence=.99,margin=3)=>[{text,confidence,margin}];
 const prior='88,88,88',views=[prior,prior,'58,85,55',''];
 assert.equal(L.choose(prior,views,'',p('58,85,55'),[]),'58,85,55');
 assert.equal(L.choose(prior,[prior,prior,'',''],'',p('58,85,55'),[]),null);
 assert.equal(L.choose(prior,[prior,prior,'',''],'',p('58,85,55'),[{text:'58,85,55'}]),'58,85,55');
 assert.equal(L.choose(prior,[prior,prior,'',''],'',p('58,85,55',.7),[{text:'58,85,55'}]),null);
 assert.equal(L.chooseViews(prior,views,'',[p('58,85,55'),p('88,85,55')],[{text:'88,85,55'}]),null);
 assert.equal(L.chooseViews(prior,views,'',[p('58,85,55'),p('58,85,55')],[]),'58,85,55');
 for(const protectedValue of ['No','Skip','125 kg','50%','46x5@8','Machine setting 5']){
  assert.equal(L.candidateKind(protectedValue,[prior,prior],'','58,85,55'),'');
  assert.equal(L.candidateKind(prior,[prior,protectedValue,prior],'','58,85,55'),'');
 }
 assert.equal(L.candidateKind('123,456',['123,456','123,456'],'','12,3,456'),'');
 assert.equal(L.candidateKind('123.5',['123.5','123.5'],'','123,5'),'');
 assert.equal(L.candidateKind('46x5',['46x5','46x5'],'','465'),'');
 assert.equal(L.candidateKind('',['','',''],'','55'),'');
});

test('complete-line proposals are scoped to exact physical cells and never accepted without review',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const h=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4','Week 5','Week 6'];
 const a=['1','Squat','3x5','','88,88,88','90%','125 kg','No','','46x5@8'];
 const b=['1','Squat','3x5','','58,85,55','90%','125 kg','No','','46x5@9'];
 const line=['1','','','','58,85,55','90','125','0','25','46x5'];
 const ink=[[true,true,false,true,true,true,true,false,true]];
 const out=combineDenseReadings([h,a],[h,a],[h,b],ink,null,null,null,null,null,[h,line]);
 assert.deepEqual(out.rows[1],['1','Squat','3x5','','58,85,55','90%','125 kg','No','','46x5@8']);
 const issue=out.issues.find(x=>x.column===4);
 assert.ok(issue.options.some(o=>o.label==='Cell read'&&o.value===a[4]));
 assert.ok(issue.options.some(o=>o.label==='Pixel line read'&&o.value===line[4]));
 assert.deepEqual(out.issues.filter(i=>i.options.some(o=>o.label==='Pixel line read')).map(i=>i.column),[4]);
 assert.throws(()=>combineDenseReadings([h,a],[h,a],[h,b],ink,null,null,null,null,null,[h]),/match/);
});

test('a possibly cropped repeated text note is flagged without guessing the missing word',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const h=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2'];
 const r=['1','Chin Up','3x6','','Green band, Green band, Green ba','Green band, Blue band, Green band'];
 const out=combineDenseReadings([h,r],[h,r],[h,r],[[true,true,false,true,true]]);
 assert.deepEqual(out.rows[1],r);
 assert.deepEqual(out.issues.map(i=>i.column),[4]);
 assert.match(out.issues[0].message,/may be cropped/);
 assert.equal(out.issues[0].first,r[4]);
});

test('complete numeric-line models recover synthetic confused digits while preserving genuine 8s and decimals',()=>{
 const L=require('../src/product/screenshot-line-reader'),G=require('../src/product/screenshot-symbol-reader'),samples=require('./fixtures/screenshot-line-synthetic.json');
 for(const cell of samples){
  const paths=L.readViews({...cell,gray:Uint8Array.from(cell.gray)}),glyph=G.recognize(cell);
  assert.deepEqual(paths,L.readViews(cell));
  assert.equal(L.chooseViews(cell.prior,cell.physical,'',paths,glyph),cell.text);
  assert.equal(L.chooseViews(cell.text,[cell.text,cell.text,cell.prior,''],'',paths,glyph),null);
  assert.equal(L.chooseViews(cell.prior,[cell.prior,'No',cell.prior,''],'',paths,glyph),null);
  assert.deepEqual(L.readViews({...cell,ink:false}),[]);
 }
});

test('refined complete-line recognition requires separate model corroboration and abstains on disagreement',()=>{
 const L=require('../src/product/screenshot-line-reader');
 const prior='88,88,88',value='58,85,55',physical=[prior,prior,'',''];
 const path=(text,confidence=.97,margin=1.4)=>[{text,confidence,margin}];
 const agree=[path(value)];
 assert.equal(L.chooseRefined(prior,physical,'',agree,agree,[]),value);
 assert.equal(L.chooseRefined(prior,physical,'',agree,[],[]),null);
 assert.equal(L.chooseRefined(prior,physical,'',agree,[path(prior)],[]),null);
 assert.equal(L.chooseRefined(prior,physical,'',[path(value,.75,.3)],agree,[]),null);
 assert.equal(L.chooseRefined(prior,[prior,'Skip',prior],'',agree,agree,[]),null);
 assert.equal(L.chooseRefined('88.5',['88.5','88.5'],'', [path('885')],[path('885')],[]),null);
 assert.equal(L.chooseRefined('', ['','',''],'',agree,agree,[]),null);
 assert.deepEqual(L.readRefinedViews({ink:false}),[]);
});

test('refined proposals never replace an earlier complete-line proposal or fill blanks',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const h=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4'];
 const r=['1','Curl','3x5','','88,88,88','88,88,88','','No'];
 const line=['1','','','','58,85,55','','',''];
 const refined=['1','','','','55,55,55','58,85,55','58','58'];
 const out=combineDenseReadings([h,r],[h,r],[h,r],[[true,true,false,true,true,false,true]],null,null,null,null,null,[h,line],[h,refined]);
 assert.deepEqual(out.rows[1],['1','Curl','3x5','','58,85,55','58,85,55','','No']);
 const review=out.issues.find(i=>i.column===5);
 assert.ok(review.options.some(o=>o.label==='Refined line read'&&o.value==='58,85,55'));
 assert.ok(review.options.some(o=>o.label==='Cell read'&&o.value===r[5]));
 assert.deepEqual(out.issues.filter(i=>i.options.some(o=>o.label==='Refined line read')).map(i=>i.column),[5]);
 assert.throws(()=>combineDenseReadings([h,r],[h,r],[h,r],[[true,true,false,true,true,false,true]],null,null,null,null,null,[h,line],[h]),/match/);
});

test('refined model reads independently generated compressed cells without replacing already correct values',()=>{
 const L=require('../src/product/screenshot-line-reader'),G=require('../src/product/screenshot-symbol-reader');
 for(const cell of require('./fixtures/screenshot-refined-line-synthetic.json')){
  const base=L.readViews(cell),refined=L.readRefinedViews({...cell,gray:Uint8Array.from(cell.gray)}),glyph=G.recognize(cell);
  assert.deepEqual(refined,L.readRefinedViews(cell));
  assert.equal(L.chooseViews(cell.prior,cell.physical,'',base,glyph),null);
  assert.equal(L.chooseRefined(cell.prior,cell.physical,'',base,refined,glyph),cell.text);
  assert.equal(L.chooseRefined(cell.text,[cell.text,cell.text,cell.prior,cell.prior],'',base,refined,glyph),null);
  assert.equal(L.chooseRefined(cell.prior,[cell.prior,'No',cell.prior],'',base,refined,glyph),null);
 }
});

test('consensus matches individually observed aligned set groups instead of guessing a whole line',()=>{
 const L=require('../src/product/screenshot-line-reader');
 const paths=text=>Array.from({length:4},()=>[{text,confidence:.97,margin:1.4}]);
 const prior='88,68,55',physical=[prior,'58,68,55','88,65,55',prior];
 const a=paths('58,68,55'),b=paths('88,65,55'),c=paths('58,65,55');
 assert.equal(L.chooseConsensus(prior,physical,'',a,b,c,[]),'58,65,55');
 const priorDigits='888,444',digitViews=[priorDigits,'588,444','858,444','885,444'];
 assert.equal(L.chooseConsensus(priorDigits,digitViews,'',paths('558,444'),paths('585,444'),paths('855,444'),[]),'555,444');
 assert.equal(L.chooseConsensus(priorDigits,[priorDigits,'588,444'],'',paths('558,444'),paths('585,444'),paths('855,444'),[]),'588,444');
 assert.equal(L.chooseConsensus(priorDigits,[priorDigits,''],'',paths('558,444'),paths('585,444'),paths('855,444'),[]),null);
 assert.equal(L.chooseConsensus(prior,[prior,'58,68','88,65'],'',a,b,c,[]),null);
 assert.equal(L.chooseConsensus(prior,[prior,'No',prior],'',a,b,c,[]),null);
 assert.equal(L.chooseConsensus('',[prior,prior],'',a,b,c,[]),null);
 assert.equal(L.chooseConsensus(prior,physical,'',paths(prior),paths(prior),paths(prior),[]),null);
 const timed=':38,:48';
 assert.equal(L.chooseConsensus(timed,[timed,timed],'',paths('38,48'),paths('38,48'),paths('38,48'),[]),null);
 assert.equal(L.chooseConsensus('88.5,88.5',['88.5,88.5','88.5,88.5'],'',paths('885,885'),paths('885,885'),paths('885,885'),[]),null);
});

test('consensus proposals preserve already accepted lines, original options, blanks and notes',()=>{
 const {combineDenseReadings}=require('../src/product/screenshot-import');
 const h=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4','Week 5'];
 const r=['1','Curl','3x5','','88,68,55','88,68,55','88,68,55','','No'];
 const line=['1','','','','58,68,55','','','',''];
 const refined=['1','','','','','88,65,55','','',''];
 const consensus=['1','','','','58,65,55','58,65,55','58,65,55','55','55'];
 const out=combineDenseReadings([h,r],[h,r],[h,r],[[true,true,false,true,true,true,false,true]],null,null,null,null,null,[h,line],[h,refined],[h,consensus]);
 assert.deepEqual(out.rows[1],['1','Curl','3x5','','58,68,55','88,65,55','58,65,55','','No']);
 const issue=out.issues.find(i=>i.column===6);
 assert.ok(issue.options.some(o=>o.label==='Consensus detail read'&&o.value==='58,65,55'));
 assert.ok(issue.options.some(o=>o.label==='Cell read'&&o.value===r[6]));
 assert.deepEqual(out.issues.filter(i=>i.options.some(o=>o.label==='Consensus detail read')).map(i=>i.column),[6]);
 assert.throws(()=>combineDenseReadings([h,r],[h,r],[h,r],[[true,true,false,true,true,true,false,true]],null,null,null,null,null,[h,line],[h,refined],[h]),/match/);
});

test('text detail requires two high-confidence direct rereads of an already observed note',()=>{
 const F=require('../src/product/screenshot-import');
 const prior='Light band, handle changed',value='Light band, handle changed.';
 const physical=[prior,prior,value,''];
 const reads=[{value,score:91},{value,score:82}];
 assert.equal(F.chooseNoteDetail(prior,physical,reads),value);
 assert.equal(F.chooseNoteDetail(prior,physical,[{value,score:91},{value:'Light band, handle change.',score:91}]),null);
 assert.equal(F.chooseNoteDetail(prior,[prior,prior,'',''],reads),null);
 assert.equal(F.chooseNoteDetail('No',['No','No',value],reads),null);
 assert.equal(F.chooseNoteDetail(prior,physical,[{value,score:80},{value,score:80}]),null);
 assert.equal(F.noteDetailCandidate('Blue band :45', ['Blue band :45','Blue band :45','Blue band :40'],'Blue band :40'),false);
 assert.equal(F.noteDetailCandidate('Machine 40 kg',['Machine 40 kg','Machine 40 kg','Machine 40'],'Machine 40'),false);
 const h=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2'],p=['1','Curl','3x5','',prior,''],other=['1','Curl','3x5','',value,''];
 const out=F.combineDenseReadings([h,p],[h,p],[h,other],[[true,true,false,true,false]],null,null,null,null,null,null,null,null,[h,['1','','','',value,'Blue band']]);
 assert.equal(out.rows[1][4],value);
 assert.equal(out.rows[1][5],'');
 assert.ok(out.issues.find(i=>i.column===4).options.some(o=>o.label==='Text detail read'&&o.value===value));
});

test('three-model consensus can reject a lone invented OCR operator but keeps corroborated notation',()=>{
 const L=require('../src/product/screenshot-line-reader');
 const paths=text=>Array.from({length:4},()=>[{text,confidence:.98,margin:1.7}]);
 const prior='88,71,88',value='58,71,55',physical=[prior,value,'88&71,88',prior];
 assert.equal(L.candidateKind(prior,physical,'',value),'');
 const proof=L.chooseConsensus(prior,physical,'',paths(value),paths(value),paths(value),[]);
 assert.deepEqual(proof,{value,glyphSupported:false});
 assert.equal(L.chooseConsensus(prior,[prior,value,'88&71,88','88&71,88'],'',paths(value),paths(value),paths(value),[]),null);
 assert.equal(L.chooseConsensus('88&71,88',physical,'',paths(value),paths(value),paths(value),[]),null);
 assert.equal(L.chooseConsensus(prior,[prior,value,'No',prior],'',paths(value),paths(value),paths(value),[]),null);
 assert.equal(L.chooseConsensus(prior,[prior,prior,'88&71,88',prior],'',paths(value),paths(value),paths(value),[]),null);
 const {combineDenseReadings}=require('../src/product/screenshot-import'),h=['Day','Lift','Rep Scheme','Starting Weight','Week 1'];
 const a=['1','Curl','3x5','',prior],b=['1','Curl','3x5','',value],f=['1','','','','88&71,88'];
 const out=combineDenseReadings([h,a],[h,a],[h,b],[[true,true,false,true]],[h,f],null,null,null,null,null,null,[h,['1','','','',proof]]);
 assert.equal(out.rows[1][4],value);
 assert.ok(out.issues.find(i=>i.column===4).options.some(o=>o.label==='Consensus detail read'&&o.value===value));
});

test('wide-only percentage artifact requires three model families and a strong separate glyph path',()=>{
 const L=require('../src/product/screenshot-line-reader'),prior='88,71,88',value='58,71,55';
 const paths=text=>Array.from({length:4},()=>[{text,confidence:.98,margin:1.7}]);
 const glyph=[{text:value,mean:.96,quality:-.25}];
 const physical=[prior,'58,71,85',prior,''],wide='stray 999%';
 const proof=L.chooseConsensus(prior,physical,wide,paths(value),paths(value),paths(value),glyph);
 assert.deepEqual(proof,{value,glyphSupported:true,wideArtifact:true});
 assert.equal(L.chooseConsensus(prior,physical,'88% 71',paths(value),paths(value),paths(value),glyph),null);
 assert.equal(L.chooseConsensus(prior,[prior,'58%,71,55',prior,''],wide,paths(value),paths(value),paths(value),glyph),null);
 assert.equal(L.chooseConsensus(prior,physical,wide,paths(value),paths(value),paths(value),[{text:value,mean:.6,quality:-.8}]),null);
 assert.equal(L.chooseConsensus('88',[ '88','88' ],wide,paths('58'),paths('58'),paths('58'),[{text:'58',mean:.96,quality:-.25}]),null);
 assert.equal(L.chooseConsensus(prior,physical,wide,paths(value),paths(value),paths(prior),glyph),null);
 const {combineDenseReadings}=require('../src/product/screenshot-import'),h=['Day','Lift','Rep Scheme','Starting Weight','Week 1'],r=['1','Curl','3x5','',prior],w=['1','Curl','3x5','',wide];
 const out=combineDenseReadings([h,w],[h,r],[h,r],[[true,true,false,true]],null,null,null,null,null,null,null,[h,['1','','','',proof]]);
 assert.equal(out.rows[1][4],value);
 assert.ok(out.issues.find(i=>i.column===4).options.some(o=>o.label==='Consensus detail read'&&o.value===value));
});

test('wide line model recovers independent synthetic cells without changing genuine values',()=>{
 const L=require('../src/product/screenshot-line-reader'),G=require('../src/product/screenshot-symbol-reader');
 for(const cell of require('./fixtures/screenshot-wide-line-synthetic.json')){
  const base=L.readViews(cell),extra=L.readRefinedViews(cell),third=L.readWideViews({...cell,gray:Uint8Array.from(cell.gray)}),glyph=G.recognize(cell);
  assert.deepEqual(third,L.readWideViews(cell));
  assert.equal(L.chooseViews(cell.prior,cell.physical,'',base,glyph),null);
  assert.equal(L.chooseRefined(cell.prior,cell.physical,'',base,extra,glyph),null);
  assert.equal(L.chooseConsensus(cell.prior,cell.physical,'',base,extra,third,glyph),cell.text);
  assert.equal(L.chooseConsensus(cell.text,[cell.text,cell.text,cell.prior,cell.prior],'',base,extra,third,glyph),null);
 }
});

test('isolated physical edge handling removes only perimeter rules and leaves source pixels intact',()=>{
 const L=require('../src/product/screenshot-line-reader');
 const w=40,h=12,gray=Array(w*h).fill(255);
 for(let x=0;x<w;x++)gray[x]=155;
 for(let y=0;y<h;y++)gray[y*w]=170;
 for(let y=3;y<9;y++)for(let x=15;x<19;x++)gray[y*w+x]=45;
 const cell={w,h,gray,ink:true},original=gray.slice(),repaired=L.isolate(cell);
 assert.equal(repaired.changed,true);
 assert.equal(repaired.cell.w,w-1);assert.equal(repaired.cell.h,h-1);
 assert.equal(repaired.cell.gray.filter(v=>v===45).length,24);
 assert.deepEqual(cell.gray,original);
 assert.equal(L.isolate({...cell,ink:false}),null);
 assert.equal(L.isolate({w:10,h:10,gray:Array(100).fill(255),ink:true}).changed,false);
});

test('isolated detail requires strong corroborated model evidence and preserves notes and notation',()=>{
 const L=require('../src/product/screenshot-line-reader');
 const paths=value=>Array.from({length:4},()=>[{text:value,confidence:.98,margin:2}]);
 const prior='68,38,20',value='60,30,20',physical=[prior,prior,value,''];
 const p=L.chooseIsolated(prior,physical,'',[paths(value),paths(value),paths(value)],[{text:value,mean:.97,quality:-.3}],true,'',[]);
 assert.equal(p.value,value);
 assert.equal(L.chooseIsolated(value,[value,value,prior,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated(prior,[prior,'No',value,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated('68%,38,20',[prior,prior,value,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated(prior,[prior,prior,value,''],'68%',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated('68 kg,38,20',[prior,prior,value,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated('68,38,20 @ 8',[prior,prior,value,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated('68x3,38,20',[prior,prior,value,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated('68-70,38,20',[prior,prior,value,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated('68/70,38,20',[prior,prior,value,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated('68.5,38,20',[prior,prior,value,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated(prior,physical,'',[paths(value),paths(value),paths(prior)],[],true,'',[]),null);
 assert.equal(L.chooseIsolated(prior,physical,'',[paths(value),paths(value),paths(value)],[],false,'',[]).value,value);
 const separated='60,30,20',r=['60,3020','60.30.20','',''];
 const proof=L.chooseIsolated('6O,3O2O',r,'',[paths(separated),paths(separated),paths(separated)],[{text:'60.30,20',mean:.91,quality:-.4}],true,'',[]);
 assert.equal(proof.value,separated);
 assert.equal(L.chooseIsolated('6O,3O2O',['60,3020','60.31.20','',''],'',[paths(separated),paths(separated),paths(separated)],[{text:'60.30,20',mean:.91,quality:-.4}],true,'',[]),null);
});

test('isolated detail stays in mandatory review and cannot populate a blank or replace a timed note',()=>{
 const L=require('../src/product/screenshot-line-reader'),F=require('../src/product/screenshot-import');
 const h=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3'],prior='68,38,20',value='60,30,20';
 const paths=v=>Array.from({length:4},()=>[{text:v,confidence:.98,margin:2}]);const proof=L.chooseIsolated(prior,[prior,value,prior,''],'',[paths(value),paths(value),paths(value)],[],true,'',[]);
 const a=['1','Curl','3x6','',prior,'',':45'],b=['1','Curl','3x6','',value,'',':45'];
 const out=F.combineDenseReadings([h,a],[h,a],[h,b],[[true,true,false,true,false,true]],null,null,null,null,null,null,null,null,null,[h,['1','','','',proof,proof,proof]]);
 assert.deepEqual(out.rows[1],['1','Curl','3x6','',value,'',':45']);
 const review=out.issues.find(i=>i.column===4);
 assert.ok(review.options.some(o=>o.label==='Isolated detail read'&&o.value===value));
 assert.ok(review.options.some(o=>o.label==='Cell read'&&o.value===prior));
 assert.throws(()=>F.combineDenseReadings([h,a],[h,a],[h,b],[[true,true,false,true,false,true]],null,null,null,null,null,null,null,null,null,[h]),/match/);
});

test('actual isolated and extended-width readers recover independent synthetic rasters, not prior correct values',()=>{
 const L=require('../src/product/screenshot-line-reader'),G=require('../src/product/screenshot-symbol-reader');
 for(const cell of require('./fixtures/screenshot-isolated-synthetic.json')){
  const physical=Array(4).fill(cell.prior);
  const z=L.readIsolated(cell,cell.prior,physical,'',cell.prior);
  assert.equal(z.geometry,true);
  const glyph=G.recognize(z.cell);
  assert.equal(L.chooseIsolated(cell.prior,physical,'',z.families,glyph,z.geometry,cell.prior).value,cell.text);
  assert.equal(L.chooseIsolated(cell.text,[cell.text,cell.text,cell.prior,cell.prior],'',z.families,glyph,z.geometry,cell.prior),null);
 }
});

test('dotted or inset rules are isolated without mutating glyphs or the original image',()=>{
 const L=require('../src/product/screenshot-line-reader'),w=48,h=14,gray=Array(w*h).fill(255);
 for(let x=0;x<w;x++)if(x%3!==2)gray[(h-2)*w+x]=175;
 for(let y=3;y<9;y++)for(let x=10;x<15;x++)gray[y*w+x]=40;
 const before=gray.slice(),cell={w,h,gray,ink:true};
 const repaired=L.isolateRuling(cell);
 assert.equal(repaired.dotted,true);assert.equal(repaired.cell.h,h-2);
 assert.equal(repaired.cell.gray.filter(v=>v===40).length,30);assert.deepEqual(cell.gray,before);
 const blank=L.isolateRuling({w,h,gray:Array(w*h).fill(255),ink:true});assert.equal(blank.dotted,false);
});

test('actual dotted rule repair recovers independent synthetic rasters without changing a correct prior',()=>{
 const L=require('../src/product/screenshot-line-reader'),G=require('../src/product/screenshot-symbol-reader');
 for(const cell of require('./fixtures/screenshot-dotted-detail-synthetic.json')){
  const z=L.isolateRuling(cell);assert.equal(z.dotted,true);
  const families=L.readLongViews(z.cell),glyph=G.recognize(z.cell);
  assert.equal(L.chooseIsolated(cell.prior,cell.physical,'',families,glyph,true,cell.numeric,[]).value,cell.text);
  assert.equal(L.chooseIsolated(cell.text,[cell.text,cell.text,cell.prior,cell.prior],'',families,glyph,true,cell.numeric,[]),null);
 }
});

test('note number detail uses physically isolated numeric suffix, preserves text and count',()=>{
 const L=require('../src/product/screenshot-line-reader'),G=require('../src/product/screenshot-symbol-reader');
 for(const cell of require('./fixtures/screenshot-tail-detail-synthetic.json')){
  const crops=L.noteTailCrops(cell,cell.prior,cell.physical);assert.ok(crops.length);
  const parts=crops.map(c=>({families:L.readLongViews(c.cell),glyph:G.recognize(c.cell)})),full=L.readLongViews(cell);
  const p=L.chooseTail(cell.prior,cell.physical,'',parts,full);
  assert.equal(p.value,cell.value);
  assert.equal(L.chooseTail(cell.text,[cell.text,cell.text,cell.prior,cell.prior],'',parts,full),null);
  assert.equal(L.chooseTail(cell.prior,['Different note 35, 40','Changed label 35, 40',cell.prior,''],'',parts,full),null);
  assert.equal(L.chooseTail(cell.prior,[cell.prior,cell.prior,'No',cell.prior],'',parts,full),null);
 }
});

test('unit number detail validates each physical number against a directly observed full alternative',()=>{
 const L=require('../src/product/screenshot-line-reader');
 for(const cell of require('./fixtures/screenshot-unit-detail-synthetic.json')){
  const parts=L.unitCrops(cell,cell.prior,cell.physical).map(c=>L.readLongViews(c));assert.ok(parts.length);
  assert.equal(L.chooseUnit(cell.prior,cell.physical,'',parts).value,cell.value);
  assert.equal(L.chooseUnit(cell.text,[cell.text,cell.text,cell.prior,cell.prior],'',parts),null);
  assert.equal(L.chooseUnit(cell.prior,[cell.prior,cell.prior,cell.value.replace(/kg|lb/g,v=>v==='kg'?'lb':'kg'),cell.prior],'',parts),null);
  assert.equal(L.chooseUnit(cell.prior,[cell.prior,cell.prior,cell.value+'%',cell.prior],'',parts),null);
 }
});

test('notation reader rejects corroborated percentages and may cross-check physically observed durations',()=>{
 const L=require('../src/product/screenshot-line-reader'),paths=v=>Array.from({length:4},()=>[{text:v,confidence:.98,margin:2}]);
 const prior='98, 98, 96%',value='90,90,90',physical=[prior,'98,98,90','90,98,90',''];
 const families=[paths(value),paths(value),paths(value)],glyph=[{text:value,mean:.98,quality:-.3}];
 const p=L.chooseNotation(prior,physical,'',paths(value),families,glyph,['3x10','3x10']);
 assert.equal(p.value,value);
 assert.equal(L.chooseNotation(prior,[prior,'98,98,96%',value,''],'',paths(value),families,glyph,[]),null);
 assert.equal(L.chooseNotation('98,98,90%', ['98,98,90%','98,98,90',value,''],'',paths(value),families,glyph,[]),null);
 assert.equal(L.chooseNotation(prior,physical,'',paths('90,90,90%'),families,glyph,[]),null);
 assert.equal(L.chooseNotation(prior,[prior,'No',value,''],'',paths(value),families,glyph,[]),null);
 const timed=':45,:35,:30',held='145,135,138',tc=[held,'-45,35,1%)','45,39,MW',''];
 const q=L.chooseNotation(held,tc,'',paths(timed),[paths(timed),paths(timed),paths(timed)],[{text:timed,mean:.97,quality:-.3}],['3x:Max','3x:Max']);
 assert.equal(q.value,timed);
 assert.equal(L.chooseNotation(held,tc,'',paths(timed),[paths(timed),paths(timed),paths(timed)],[{text:timed,mean:.97,quality:-.3}],['3x5','3x5']),null);
});

test('actual independently trained notation model distinguishes percent marks from numeric lists',()=>{
 const L=require('../src/product/screenshot-line-reader'),G=require('../src/product/screenshot-symbol-reader');
 for(const cell of require('./fixtures/screenshot-notation-detail-synthetic.json')){
  const z=L.isolateRuling(cell),views=L.readNotationViews(z.cell),families=L.readLongViews(z.cell),glyph=G.recognize(z.cell);
  if(cell.kind==='percent'){
   assert.ok(views.every(p=>p[0].text===cell.text.replace(/\s+/g,'')));
   const stripped=cell.text.replace(/%/g,''),prior=stripped.replace(/[05]/g,'8');
   assert.equal(L.chooseNotation(prior,[prior,stripped,prior.replace(/\d+$/,'999%'),prior],'',views,families,glyph,[]),null);
  }else {
   assert.equal(L.chooseNotation(cell.prior,cell.physical,'',views,families,glyph,cell.scheme).value,cell.value);
   assert.equal(L.chooseNotation(cell.value,[cell.value,cell.value,cell.prior,cell.prior],'',views,families,glyph,cell.scheme),null);
  }
 }
});

test('timed detail corroborates one lost colon but never fills an explicit empty set',()=>{
 const L=require('../src/product/screenshot-line-reader'),paths=(v,n=4)=>Array.from({length:n},()=>[{text:v,confidence:.98,margin:2}]);
 const prior=':25, 125 :2?',value=':25,:25,:25',physical=[prior,'25,125 25','25,:25,:25',''];
 const f=[paths(value),[...paths(':25,:25,,:25',3),...paths(value,1)],[...paths(':25,:25,,:25',2),...paths(value,2)]];
 // The actual OCR view has the exact digits and boundaries. A competing
 // missing-set sequence among model views alone is not an actual set.
 assert.equal(L.chooseNotation(prior,physical,'',paths(value),f,[],['3xMax Time','3xMax Time']).value,value);
 assert.equal(L.chooseNotation(prior,[prior,'25,:25,,:25','25,:25,:25',''],'',paths(value),f,[],['3xMax Time','3xMax Time']),null);
 assert.equal(L.chooseNotation(prior,[prior,'25,125 25','24,:25,:25',''],'',paths(value),f,[],['3xMax Time','3xMax Time']),null);
});

test('new ruling, note, unit and notation proposals are review-only, scoped to original physical cells',()=>{
 const L=require('../src/product/screenshot-line-reader'),F=require('../src/product/screenshot-import');
 const h=['Day','Lift','Rep Scheme','Starting Weight','Week 1','Week 2','Week 3','Week 4','Week 5','Week 6'];
 const r=['1','Curl','3x5','','68,38,20','Blue handle 68,38,20','68 kg,38 kg,20 kg','68,38,90%','','No'];
 const b=['1','Curl','3x5','','60,30,20','Blue handle 60,30,20','60 kg,30 kg,20 kg','68,38,20','','No'];
 const path=v=>Array.from({length:4},()=>[{text:v,confidence:.98,margin:2}]),v='60,30,20';
 const ruling=L.chooseIsolated(r[4],[r[4],b[4],'',''],'', [path(v),path(v),path(v)],[],true,'',[]);
 const tail={value:b[5],tail:true,glyph:true,full:false,allViews:false};
 const unit={value:b[6],unit:true},notation={value:v,notation:true,full:true,numeric:true,glyph:true};
 const noteRow=['1','','','','','','','','',''];
 const rows=F.combineDenseReadings([h,r],[h,r],[h,b],[[true,true,false,true,true,true,true,false,true]], [h,b],null,null,null,null,null,null,null,null,null,[h,['1','','','',ruling,'','','',ruling,ruling]],[h,['1','','','','',tail,'','','','']],[h,['1','','','','','',unit,'','','']],[h,['1','','','','','','',notation,'','']]);
 assert.equal(rows.rows[1][4],v);assert.equal(rows.rows[1][5],b[5]);assert.equal(rows.rows[1][6],b[6]);
 assert.equal(rows.rows[1][7],v);assert.equal(rows.rows[1][8],'');assert.equal(rows.rows[1][9],'No');
 for(const label of ['Ruling detail read','Note number detail','Unit number detail','Notation detail read'])assert.ok(rows.issues.some(i=>i.options.some(o=>o.label===label)));
});

test('an unresolved substitution or tempo label withholds the complete physical week cell, not just its first fragment',()=>{
 const F=require('../src/product/screenshot-import');
 const prefix='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2|Week 3\n';
 const opts={weekStart:'2026-11-02',dayMap:'Mon',unit:'lb',useScheme:true};
 const grid=prefix+'1|Cable Fly|3x12|RPE 8|Different row machine 75, 80, 85|40,40,40|\n1|Bench Press|3x5|RPE 7|3 sec tempo 115, 125, 135|120x5,125x5,130x5|';
 for(const mode of ['history','program']){
  const r=F.convertGrid(grid,mode,opts);
  assert.equal(r.count,mode==='history'?6:4);
  assert.equal(r.weekReview[0].omitted,6);
  assert.equal(r.weekReview[0].included,0);
  assert.equal(r.weekReview[2].blankCells,2);
  assert.equal(r.reviewEvidence.length,2);
  assert.equal(r.reviewEvidence[0].sourceCell,'Different row machine 75, 80, 85');
  assert.equal(r.reviewEvidence[0].sourceExercise,'Cable Fly');
  assert.deepEqual(r.reviewEvidence[0].readableLoads,[]);
  assert.ok(r.issues.every(x=>x.contextual));
  assert.doesNotMatch(r.value,/"80"|"85"|"115"|"135"/);
 }
 // A label anywhere in the list is a whole-cell question, including after
 // valid explicit performed reps. This does not change adjacent weeks.
 for(const cell of ['75x12, Different machine 80, 85x12','75x12,80x12,band assisted','75x12,80x12,drop set 65x12','Machine80,75x12,85x12']){
  const r=F.convertGrid(prefix+'1|Cable Fly|3x12||'+cell+'|40x12|','history',opts);
  assert.equal(r.count,1);
  assert.equal(r.weekReview[0].included,0);
  assert.equal(r.weekReview[0].omitted,3);
 }
 // Valid mixed explicit units, holds, actual effort and isolated numeric
 // corruption keep their existing independent-set pathways.
 const good=F.convertGrid(prefix+'1|Cable Fly|3x12||40 kg x 12, 75 lb x 12 RPE 8, 8O x 12, 13Sx5||\n1|Side Plank|2x:30||30sec, :25||','history',opts);
 assert.equal(good.count,4);
 assert.equal(good.weekReview[0].omitted,2);
 assert.ok(!good.issues.some(i=>i.contextual));
});

test('park readable unresolved loads with source units and set indices, never as completed history',()=>{
 const F=require('../src/product/screenshot-import');
 const grid='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2\n1|Barbell Squat|3x5|RPE 6|125 kg RPE 8, 250, 245x2|';
 const opts={weekStart:'2026-11-02',dayMap:'Mon',unit:'lb'};
 const draft=F.convertGrid(grid,'history',opts);
 assert.equal(draft.count,1);
 assert.equal(draft.reviewEvidence.length,1);
 const item=draft.reviewEvidence[0];
 assert.deepEqual(item.readableLoads,[{set:1,weight:'125',unit:'kg'},{set:2,weight:'250',unit:'lb'}]);
 assert.equal(item.plannedTarget,'RPE 6');
 assert.equal(item.sourceCell,'125 kg RPE 8, 250, 245x2');
 assert.equal(item.date,'2026-11-02');
 assert.doesNotMatch(draft.value,/"125"|"250"|"8"/);
 const values=new Map(),storage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 assert.deepEqual(F.readUnresolvedEvidence(storage),[]);
 const saved=F.saveUnresolvedEvidence(storage,'history',draft.reviewEvidence,'2026-11-03T00:00:00.000Z');
 assert.equal(F.saveUnresolvedEvidence(storage,'history',draft.reviewEvidence,'2026-11-04T00:00:00.000Z').id,saved.id);
 assert.deepEqual(F.readUnresolvedEvidence(storage),[saved]);
 // Reading a draft does not create/import a workout; later explicit
 // completion uses the exact cell and keeps actual target effort separate.
 const fixed=grid.replace('125 kg RPE 8, 250, 245x2','125 kg x 4 RPE 8, 250x3, 245x2');
 const reviewed=F.convertGrid(fixed,'history',opts);
 assert.equal(reviewed.count,3);
 assert.equal(reviewed.reviewEvidence.length,0);
 assert.deepEqual(H.textTable(reviewed.value).slice(1).map(r=>r.slice(2,6)),[['4','125','kg','8'],['3','250','lb',''],['2','245','lb','']]);
 F.removeUnresolvedEvidence(storage,saved.id);
 assert.deepEqual(F.readUnresolvedEvidence(storage),[]);
 values.set('loadnote-screenshot-unresolved-evidence-v1','{corrupt');
 assert.throws(()=>F.saveUnresolvedEvidence(storage,'history',draft.reviewEvidence),/Could not read/);
 assert.equal(values.get('loadnote-screenshot-unresolved-evidence-v1'),'{corrupt');
});

test('explicit reviewed week targets preserve actual effort and future blanks without guessing from starting RPE',()=>{
 const grid='Day|Lift|Rep Scheme|Starting Weight|Week 1|Week 2|Week 3|Week 4\n1|Barbell Squat|1x5|RPE by week: 6.5 / 7 / 7.5 / 8|100x5|105x5 RPE 7.5||\n1|Row|1x8|RPE 8|45x8|50x8||\n1|Side Plank|1x:30|RPE by week: 8 / 9 / 10 / 10|:30|:35||';
 const opts={weekStart:'2026-11-02',dayMap:'Mon',unit:'kg'};
 const r=convertGrid(grid,'history',opts);
 const raw=H.textTable(r.value);
 assert.equal(raw[0].at(-1),'Prescribed RPE');
 assert.equal(r.count,6);
 assert.equal(r.weekReview[2].blankCells,3);
 assert.equal(r.weekReview[3].included,0);
 assert.match(r.groups[0].lines[0],/prescribed RPE 6.5; actual unknown/);
 const review=H.preview(raw,{workouts:[],exerciseCatalog:[]},{today:'2026-11-30'});
 assert.equal(review.kind,'review');
 assert.equal(review.prescribedRpeSets,4);
 assert.equal(review.missingRpe,5);
 assert.deepEqual(review.novel[0].exercises[0].sets,[{reps:5,weight:100,prescribedRpe:6.5,done:true}]);
 assert.deepEqual(review.novel[1].exercises[0].sets,[{reps:5,weight:105,rpe:7.5,prescribedRpe:7,done:true}]);
 assert.equal(review.novel[0].exercises[1].sets[0].prescribedRpe,undefined);
 assert.equal(review.novel[1].exercises[2].sets[0].prescribedRpe,9);
 assert.throws(()=>convertGrid(grid.replace('6.5 / 7 / 7.5 / 8','6.5 / 7 / 8'),'history',opts),/one prescribed RPE/);
 assert.throws(()=>convertGrid(grid.replace('6.5 / 7 / 7.5 / 8','6.5 / 7 / 7.5 / 11'),'history',opts),/one prescribed RPE/);
 assert.equal(convertGrid(grid.replace('6.5 / 7 / 7.5 / 8','- / 7 / 7.5 / 8'),'history',opts).count,6);
});
