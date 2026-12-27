/* Versioned help for controls that actually ship. No user data or side effects. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.LoadnoteCoachAppHelp=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const overview='Loadnote logs strength workouts and uses your recorded results to explain what to try next. Home starts or resumes a workout. Train is for logging, history and templates. Progress shows records and trends. Coach answers training and app questions. Profile is for preferences. To start without a program, choose Home → Log your first workout.';
 const topics=[
  ['restore', /\b(?:restore|import|open)\b.{0,45}\b(?:backup|json)\b|\b(?:migrate|mov\w*|transfer)\b.{0,80}\b(?:phone|device|new app|address|history|workouts)\b/, 'On the old device or app address, open Device & backup → Manage data → Export JSON backup. On the new one, open Manage data → Import JSON backup, choose the file and review the counts before confirming. Check Train → Workout history before removing the old app or clearing its data.'],
  ['backup', /\b(?:backups?|back up|export\b.{0,45}\b(?:data|history|workouts?|json))\b/, 'Open Device & backup → Manage data → Export JSON backup. Save the file outside the app, for example in Files or iCloud Drive. A workout saved on this device is not a separate backup. Use Check saved backup file in Manage data to verify a copy without importing it.'],
  ['history-import', /\b(?:import|upload|bring|transfer|add)\b.{0,50}\b(?:workout history|completed workouts?|past workouts?|training history|training logs?|training data|(?:old|logged) workouts?)\b|\b(?:workout history|completed workouts?)\b.{0,45}\b(?:import|upload|screenshot|spreadsheet)\b/, 'Open Train → Workout history → Import completed workouts. Upload a supported file, paste cells, or use Paste spreadsheet grid for week-by-week training; for a picture, choose Import from screenshot. Check dates, actual weights and units, and possible duplicates before saving. This is for what you lifted, not a future plan.'],
  ['screenshot', /\b(?:screenshots?|screen shots?|photos? of (?:my|a) (?:workout|spreadsheet|program))\b/, 'Open Home → Import training. Choose Import completed workouts for training you already did, or Import a future program for planned training. Then choose Import from screenshot. Saved plans are under Coach → Your program → Custom Program Studio. Saved completed sessions are under Train → Workout history on the dates you trained. For a table, choose Spreadsheet screenshot if it was not detected. Compare the preview to the picture, especially weights and units. When correcting an unfamiliar photo exercise name, opt into Remember this corrected name on this device. Future exact matches are offered for review, never applied automatically. Open Remembered screenshot names to forget them. Nothing saves or schedules automatically.'],
  ['program-import', /\b(?:bring my program|spreadsheets?|excel|google sheets|csv|xlsx|program import)\b|\b(?:import|upload|bring|paste)\b.{0,55}\b(?:program|plan)\b/, 'On Home, choose Import training → Import a future program. Upload an Excel or CSV file, paste spreadsheet cells, or choose Paste spreadsheet grid for a week-by-week table without a photo. For Google Sheets, copy cells or export a file; it is not a live link. Review the draft before scheduling. For workouts already done, use Train → Workout history → Import completed workouts instead.'],
  ['history', /\b(?:workout history|training history|past workouts?|saved workouts?|previous workouts?|old workouts?|workouts? (?:i|i've|i have) logged)\b/, 'Open Train → Workout history. Open a saved workout and expand View exercises and notes for sets and effort. If you came from the old web address, your local history stays there until you export and restore a backup.'],
  ['offline', /\b(?:offline|airplane mode|wi-fi|wifi|without (?:internet|a connection)|locally|local storage)\b/, 'Open Loadnote online first and check Device & backup for offline readiness. When the app files are ready, you can log and save on that device without a connection. If offline files are incomplete, use Repair offline cache in Device & backup when online. Export a JSON backup before clearing browser data.'],
  ['save', /\b(?:save|finish|record|log|start)\b.{0,27}\b(?:my |a |first |this |the )?workout\b|\b(?:workout|session)\b.{0,25}\b(?:save|logging)\b|\b(?:add|log|record|mark)\b.{0,12}\b(?:a|my|this) set\b/, 'On Home, tap Log your first workout or Start workout. If a workout is open, tap Resume workout. Pick lb or kg, add an exercise, enter weight and reps, and mark the set done. Tap Review workout → Save workout. After saving, tap View workout in the recap to open that exact saved entry, or find it under Train → Workout history.'],
  ['units', /\b(?:units?|kg|kgs|lbs?|kilos|pounds|kilograms)\b/, 'Tap kg or lb in Train → Start or Resume workout → Weight units. You can also use Profile → Weight display. Switching converts the weights shown in your draft; it does not change saved workouts. For an import, check the file’s units in the preview instead of assuming they match your display setting.'],
  ['calendar', /\b(?:calendar|schedule (?:a |my |the )?(?:workouts?|program|plan)|scheduled (?:workout|session))\b/, 'On Home, tap Open calendar or Training calendar. Pick a date to review the session or use Log workout this day for a past session. A plan import creates a draft; review it before scheduling.'],
  ['progress', /\b(?:progress tab|charts?|graphs?|personal records?|prs?|progress trends?|lift trends?)\b/, 'Open Progress for personal records and lift trends. Select an exercise in the progress view. If you’re looking for the sets from one session rather than a trend, use Train → Workout history.'],
  ['coach', /\b(?:coach tab|coach companion|coach options|coach settings|talk it through|coach chat|coach feature|use (?:the )?coach|ask (?:the )?coach)\b/, 'Open Coach in the main navigation, or tap the Coach Companion shortcut when it is visible. Type a question and send it. Built-in app help is available offline; optional online chat lives in Coach options.'],
  ['profile', /\b(?:profile tab|profile settings|preferences|appearance|gym mode|simple home)\b/, 'Open Profile to find your preferences, including units, appearance and Gym mode. To show more on Home, turn off Simple Home in Profile.'],
  ['templates', /\b(?:workout templates?|workout template|training templates?|templates tab)\b/, 'Open Train → Templates to find saved workout templates. Templates are reusable starting points, not saved training history. For completed sessions, open Train → Workout history.'],
  ['timer', /\b(?:rest timer|timer controls)\b/, 'In Train, open an active workout and look for the rest timer in your workout controls. A completed set can start the timer. Use the displayed controls to pause, resume, or add time.'],
 ];
 function answer(text){
  const q=String(text??'').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().slice(0,500);
  const overviewAsk=/^(?:app help|navigation help|quick start|help (?:me )?(?:use|navigate) (?:the app|loadnote)|(?:how (?:do i|can i|to) (?:use|navigate)|how does|what is|what does|what's) (?:this app|the app|loadnote)(?: do| work)?)[.!?]*$/.test(q);
  if(overviewAsk)return overview;
  // Feature nouns alone must not reroute training analysis or coaching requests.
  const how=/\b(?:how (?:do|does|can|should|would|to)|where (?:is|are|do|can|should)|which (?:tab|screen|button)|what (?:tab|screen|button)|(?:can|could) (?:i|you)|show me (?:how|where)|i (?:want|need) to|is there a way|can't (?:find|see)|cannot (?:find|see)|(?:does|can) loadnote)\b/.test(q);
  const featureVerb=/\b(?:import|upload|export|back up|restore|navigate|find|change|switch|turn (?:on|off)|use|open|save|log|start|schedule|check|see|view|work|mov\w*|transfer|add|finish|record|interpret|read|make|verify|take|create|edit|enable|disable)\b/.test(q);
  const terse=/^(?:backup|restore backup|export backup|import a program|workout history|spreadsheet screenshot|rest timer|offline mode|change units|calendar|workout templates|coach options)[.!?]*$/.test(q);
  const declarative=/^(?:please )?(?:import|export|upload|restore|switch|change|where's|where are|help me find)\b/.test(q);
  const explicitApp=/\b(?:in (?:the app|loadnote)|on (?:the app|loadnote)|app (?:navigation|help)|which tab|which screen|what tab)\b/.test(q);
  if(!terse&&!declarative&&!(how&&(featureVerb||explicitApp||/^(?:where (?:is|are)|which |what (?:tab|screen|button))/.test(q))))return null;
  // Performance questions belong to the training coach even when they mention records or a unit.
  if(/\b(?:how (?:strong|heavy|many)|what (?:weight|load|should i lift)|(?:improve|increase|hit|beat) (?:my |a |the )?(?:pr|personal record)|how long (?:should i|to) rest)\b/.test(q)&&!explicitApp)return null;
  // Changing a display unit is not the same as asking for a training load.
  for(const [id,pattern,reply] of topics){
   if(!pattern.test(q))continue;
   if(id==='units'&&!/\b(?:display|units?|change|switch|select|set|convert|choose|toggle)\b/.test(q))continue;
   if(id==='progress'&&!/\b(?:find|see|view|show|track|where|open|tab|screen|chart|graph)\b/.test(q))continue;
   return reply;
  }
  return explicitApp?'Which feature are you looking for? I can walk you through logging a workout, finding history, importing a program or screenshot, changing units, or making a backup.':null;
 }
 return {answer};
});
