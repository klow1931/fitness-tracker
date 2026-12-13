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
