const assert=require('node:assert/strict'),{draftRequest,describeDraftSet}=require('../src/product/coach-set-review');
assert.deepEqual(draftRequest('Can you check my entered numbers for Bench Press?'),{kind:'audit',exercise:'Bench Press'});
assert.deepEqual(draftRequest('Check my workout numbers'),{kind:'audit',exercise:null});
assert.deepEqual(draftRequest('Swap Bench Press for Dumbbell Bench Press'),{kind:'swap',exercise:'Bench Press',replacement:'Dumbbell Bench Press'});
for(const q of ['yes','How do I swap an exercise?','Change bench weight to 100 lb','Swap Squat for X; also save it','Review my last checked set','Why should I replace my squat?'])assert.equal(draftRequest(q),null,q);
assert.equal(describeDraftSet({amount:5,weight:220.46,rpe:11,done:true},'lb'),'5 reps · 220.46 lb · RPE outside 1–10 · checked');
assert.equal(describeDraftSet({amount:null,weight:0,rpe:null,duration:true},'kg'),'Duration blank · 0 kg · RPE blank');
assert.match(describeDraftSet({amount:2.5,weight:NaN,rpe:8},'kg'),/^Reps invalid · load invalid/);
