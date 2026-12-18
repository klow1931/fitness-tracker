const assert=require('node:assert/strict');
const Week=require('../src/product/training-week-start');
assert.equal(Week.get(),0);
assert.equal(Week.onOrAfter('2026-12-18',6),'2026-12-20');
assert.equal(Week.onOrAfter('2026-12-21',6),'2026-12-27');
assert.equal(Week.onOrAfter('2026-12-20',6),'2026-12-20');
assert.equal(Week.onOrAfter('2024-02-28',3),'2024-02-29');
assert.equal(Week.onOrAfter('2026-02-30',6),'');
assert.equal(Week.onOrAfter('2026-12-31',4),'2027-01-01');
for(let first=0;first<7;first++){
 const offsets=Week.days.map((_,i)=>Week.offset(i,first));
 assert.equal(offsets[first],0);
 assert.deepEqual([...offsets].sort(),[0,1,2,3,4,5,6]);
 assert.equal(Week.dayIndex(Week.onOrAfter('2026-12-20',first)),first);
}
console.log('Training week preference: all seven date anchors, invalid dates, leap day and year rollover passed');
