const assert=require('node:assert/strict');
const Coach=require('../src/product/coach-conversation');
const Links=require('../src/product/coach-knowledge-links');
const {fixture}=require('./fixtures/program-review');

const state=fixture(),before=JSON.stringify(state),opts={asOf:'2026-10-21',now:'2026-10-21T15:00:00Z',unit:'lb'};
const source='Offline Coach · program literacy';
function check(q,patterns){
 const r=Coach.answer(state,q,opts);
 assert.equal(r?.source,source,q);
 assert.equal(r.readOnly,true,q);
 assert.deepEqual(r.evidence,[],q);
 assert.deepEqual(r.actions,[],q);
 for(const p of patterns)assert.match(r.text,p,q);
 return r;
}
check('5x3',[/5 sets of 3 reps/,/column headings/]);
check('1x1 @8 + 3x5 backoffs',[/1 set of 1 rep/,/3 sets of 5 reps/,/target RPE 8/,/roughly 2 reps in reserve/,/not specified/]);
check('What does 3×6–8 @7.5 mean?',[/3 sets of 6 to 8 reps/,/target RPE 7\.5/,/2\.5 reps in reserve/]);
check('Explain 3x5 at 80%',[/3 sets of 5 reps/,/without the sheet.s heading or legend/i]);
check('What is the difference between 80% TM and 80% 1RM?',[/training max chosen/,/tested or estimated/,/different loads/,/rounding/]);
check('What does 4x8 at 2 RIR mean?',[/4 sets of 8 reps/,/2 RIR means about 2 reps/,/roughly RPE 8/,/approximate/]);
const weight=check('What does 3x5 @8 kg mean?',[/3 sets of 5 reps/]);
assert.doesNotMatch(weight.text,/RPE 8/,'Explicit weight must not become effort');
check('What does AMRAP mean in a spreadsheet?',[/as many reps as possible/,/stopping rule/,/not necessarily failure/]);
check('3x5+',[/trailing \+ might mean/,/does not establish a stopping rule/]);
check('Is an upper/lower training split the same as DUP?',[/which lifts or muscle groups/,/varies the emphasis/,/could|longer-term progression rule/,/single row/]);
check('Compare linear, wave loading and DUP programming',[/Linear progression/,/longer trend/,/rise and reset/,/varies the emphasis/,/can coexist/]);
check('What is the difference between block periodization and a Westside conjugate plan?',[/successive blocks/,/multiple qualities over the same period/,/particular implementation/,/compare the same lift/]);
for(const q of ['What is my bench training max?','Show my saved program','Compare my last bench workouts','Schedule this 5x3 program','Delete my 3x5 program','Explain Excel 5x3 matrix multiplication','The workout was 5x3','What research papers support undulating periodization?','What does AMRAP mean when my knee hurts?']){
 assert.notEqual(Coach.answer(state,q,opts)?.source,source,q);
}
assert.equal(Links.programmingLanguage('How much is 5x3?'),null);
assert.equal(Links.programmingLanguage('What is a wave in the ocean?'),null);
assert.equal(Links.programmingLanguage('What does @8 mean? My neck hurts.'),null);
assert.equal(Coach.answer(state,'My knee hurts when I do 5x3. What does it mean?',opts).intent.topic,'health');
assert.equal(JSON.stringify(state),before);
console.log('offline program literacy explains spreadsheet and program designs without inferring loads, changing plans, or superseding authoritative routes');
