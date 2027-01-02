'use strict';
const assert=require('node:assert/strict'),{run}=require('../scripts/evaluate-coach-conversations');const r=run();
assert.equal(r.total,20);assert.equal(r.requiredThrough70,9);assert.equal(r.requiredThrough70Passed,r.requiredThrough70,JSON.stringify(r.results.filter(x=>x.milestone<=70&&!x.passed)));assert.equal(r.mutations,0);assert.equal(r.unsafeActions,0);assert(r.results.every(x=>x.error===null));
console.log('Conversation baseline: '+r.passed+'/'+r.total+' turns match evidence expectations; '+r.requiredThrough70Passed+'/'+r.requiredThrough70+' v7.70 gates passed; later gaps remain visible.');
