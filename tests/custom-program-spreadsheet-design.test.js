const assert=require('node:assert/strict');
const Import=require('../src/product/custom-program-import');
const Custom=require('../src/product/custom-program');

const pasted=Import.pasted([
 'Autumn strength plan',
 'Microcycle\tTraining Day\tMovement Name\tSets × Reps\tPlanned Load (lbs)\tPhase\tSet Role\tTempo\tCoach Notes',
 'Week #1\tMonday\tCompetition Squat\t4 × 5–7\t315 lb\tAccumulation\tBackoff\t3-1-1\tStay controlled',
].join('\n'));
assert.equal(pasted.source,'tsv');
assert.deepEqual(pasted.rows[0],{
 week:'1',day:'Monday',exercise:'Competition Squat',sets:'4',reps:'5-7',weight:'315',unit:'lb',
 notes:'Stay controlled | Block: Accumulation | Set role: Backoff | Tempo: 3-1-1'
});
assert.match(pasted.warnings[0],/Skipped 1 line/);
const build=rows=>Custom.build({scheduledSessions:[],exerciseCatalog:[]},{name:'Plan',weeks:1,startDate:'2026-12-14',rows,unit:''});
const percent=Import.csv('Week,Session Day,Lift Name,Sets x Reps,% of TM,Training Max (lb),Plate Increment\n1,Monday,Bench Press,4x5,80%,225,5').rows[0];
assert.equal(percent.percent,'80');
assert.equal(percent.percentBasis,'training-max');
assert.equal(percent.referenceUnit,'lb');
assert.equal(build([percent]).entries[0].weightKg,81.65);
const tested=Import.csv('Week,Day,Exercise,Sets,Reps,Load,Tested 1RM (kg),Round To\n1,Monday,Bench,2,5,75% of 1RM,200,2.5').rows[0];
assert.equal(tested.percentBasis,'tested-1rm');
assert.equal(tested.referenceUnit,'kg');
assert.equal(build([tested]).entries[0].weightKg,150);
const ambiguousBasis=Import.csv('Week,Day,Exercise,Sets,Reps,Percentage,Training Max (lb),Round To\n1,Monday,Bench,3,6,75,200,5').rows[0];
assert.equal(ambiguousBasis.percentBasis,undefined);
assert.throws(()=>build([ambiguousBasis]),/Choose percentage basis/);
const missingUnit=Import.csv('Week,Day,Exercise,Sets,Reps,Target Load\n1,Monday,Bench,3,6,200');
assert.equal(missingUnit.rows[0].unit,undefined);
assert.match(missingUnit.warnings.join(' '),/no explicit unit/);
assert.throws(()=>build(missingUnit.rows),/explicitly reviewed/);
assert.throws(()=>Import.csv('Week,Day,Exercise,Sets,Reps,Weight (kg),Unit\n1,Monday,Squat,1,3,185 lb,kg'),/conflicting load unit/);
assert.throws(()=>Import.csv('Week,Day,Exercise,Sets,Reps,% TM,Percent Basis\n1,Monday,Squat,3,3,80,tested-1rm'),/conflicting percentage basis/);
assert.throws(()=>Import.csv('Week,Day,Exercise,Sets,Reps,% TM,Tested 1RM (lb)\n1,Monday,Squat,3,3,80,315'),/reference max column/);
assert.throws(()=>Import.csv('Week,Day,Exercise,Sets,Reps,Load,Percent\n1,Monday,Squat,1,3,185 lb,80'),/not both/);
assert.throws(()=>Import.csv('Week,Day,Exercise,Sets,Reps,Sets x Reps\n1,Monday,Squat,1,3,3x5'),/conflicting Sets or Reps/);
assert.throws(()=>Import.csv('Week,Day,Exercise,Sets,Reps,Estimated load range\n1,Monday,Squat,1,3,135-155'),/Unrecognized training target/);
const mixed=Import.csv('Week,Day,Exercise,Sets,Reps,Top Set,Back-off Sets,Notes\n1,Monday,Squat,1,3,1x3 @ RPE 8,3x6 @ 10% less,Pause at depth');
assert.equal(mixed.rows[0].sets,'');
assert.equal(mixed.rows[0].reps,'');
assert.match(mixed.rows[0].notes,/Pause at depth.*1x3 @ RPE 8.*3x6 @ 10% less/);
assert.match(mixed.warnings.join(' '),/unresolved prescriptions/);
assert.throws(()=>build(mixed.rows),/Sets is required/);
const combined=Import.csv('Week,Day,Exercise,Sets x Reps\n1,Monday,Deadlift,1x3 + 3x6').rows[0];
assert.equal(combined.sets,'');
assert.match(combined.notes,/1x3 \+ 3x6/);
const fraction=Import.csv('Week,Day,Lift,Sets x Reps,%TM,TM (lb)\n1,Monday,Deadlift,3x5,.8,200');
assert.equal(fraction.rows[0].percent,'.8');
assert.match(fraction.warnings.join(' '),/not scaled/);
assert.equal(fraction.rows[0].sets,'3');
assert.throws(()=>build(fraction.rows),/Percentage must be/);
const split=Import.csv('Week,Day,Exercise,Sets x Reps,Load,Set Role\n1,Monday,Squat,1x3,315 lb,Top\n1,Monday,Squat,3x6,275 lb,Backoff');
assert.deepEqual(build(split.rows).sessions[0].exercises.map(e=>[e.sets.length,e.sets[0].reps,e.notes]),[[1,3,'Set role: Top'],[3,6,'Set role: Backoff']]);
const ordinal=Import.csv('Week,Training Day,Exercise,Sets x Reps\n1,Day 1,Bench,3x5');
assert.throws(()=>build(ordinal.rows),/Day must be Monday/);
console.log('Program spreadsheet aliases, explicit load units/max bases, safe advanced notation and reviewed targets passed');
