'use strict';
const {profiles,runProfile}=require('./helpers/annual-lifter-replay');
for(const profile of profiles)console.log('v7.69 annual scenario:',JSON.stringify(runProfile(profile)));
