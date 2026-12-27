const test=require('node:test');
const assert=require('node:assert/strict');
const {answer}=require('../src/product/coach-app-help');

test('app questions use the controls in the shipped interface',()=>{
 for(const [question,expected] of [
  ['How do I navigate Loadnote?',/Home.*Train.*Progress.*Coach.*Profile/],
  ['Where do I find my past workouts?',/Train → Workout history/],
  ['How do I log my first workout?',/Review workout → Save workout/],
  ['Can I import a photo of my workout program screenshot?',/Spreadsheet screenshot/],
  ['How do I import my workout history from Excel?',/Import completed workouts/],
  ['How do I upload my Google Sheets program?',/Import training → Import a future program/],
  ['How can I change from kg to lb?',/Profile.*Weight display/],
  ['How do I make a backup?',/Export JSON backup/],
  ['How do I verify my backup?',/Check saved backup file/],
  ['How do I restore a backup after getting a new phone?',/Import JSON backup/],
  ['Can I use Loadnote offline?',/Device & backup/],
  ['How does the rest timer work?',/rest timer/],
  ['Which tab has the trophy shelf?',/Which feature/]
 ])assert.match(answer(question)??'',expected,question);
});

test('training analysis and action commands stay with the training coach',()=>{
 for(const question of ['How do I increase my squat to 423 lb?','How do I beat my PR?','How many sets should I log today?','Compare my last set to last time','Summarize my workout history','How long should I rest between sets?','Start a 90 second rest timer','Build a powerlifting program for me','How should I change my bench setup?','Can you list my best deadlift in pounds?'])
  assert.equal(answer(question),null,question);
});
