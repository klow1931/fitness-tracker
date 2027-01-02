/* Loadnote — app-shell service worker */
const CACHE = 'loadnote-v7.70.0';
const ASSETS = [
  './src/product/coach-workspace.js',
  './src/product/coach-workspace-ui.js',
  './assets/vendor/local-coach-runtime.mjs',
  './assets/vendor/local-coach-manifest.json',
  './src/local-ai/coach-worker.mjs',
  './src/product/custom-program.js',
  './src/product/custom-program-weekly-review.js',
  './src/product/custom-program-coach.js',
  './src/product/custom-program-import.js',
  './src/product/workout-history-import.js',
  './src/product/screenshot-digit-model.js',
  './src/product/screenshot-digit-reader.js',
  './src/product/screenshot-symbol-model.js',
  './src/product/screenshot-symbol-reader.js',
  './src/product/screenshot-line-model.js', './src/product/screenshot-refined-line-model.js', './src/product/screenshot-wide-line-model.js', './src/product/screenshot-notation-model.js',
  './src/product/screenshot-line-reader.js',
  './src/product/screenshot-import.js',
  './src/product/screenshot-import-ui.js',
  './src/product/training-week-start.js',
  './assets/vendor/tesseract.min.js',
  './assets/vendor/ocr-worker.min.js',
  './assets/vendor/ocr-core.wasm.js',
  './assets/vendor/ocr-lang/eng.traineddata.gz',
  './src/product/workout-history-import-ui.js',
  './src/product/custom-program-ui.js',
  './assets/vendor/jszip.min.js',
  './assets/vendor/pdf.mjs',
  './assets/vendor/pdf.worker.mjs',
  './appearance.css',
  './src/product/appearance.js',
  './src/product/appearance-ui.js',
  './src/product/coach-model-evaluation.js',
  './src/product/coach-reference-retrieval.js',
  './src/product/coach-followthrough.js',
  './src/product/coach-followthrough-ui.js',
  './src/product/offline-planner.js',
  './src/product/offline-planner-ui.js',
  './src/product/calendar-day-actions-ui.js',
  './src/product/program-usability.js',
  './src/product/program-designer.js',
  './src/product/program-designer-ui.js',
  './src/product/program-usability-ui.js',
  './src/product/edit-undo-ui.js',
  './src/product/draft-recovery.js',
  './src/product/beginner-experience.js',
  './src/product/beginner-program.js',
  './src/product/beginner-program-ui.js',
  './src/product/ui-flow.js',
  './src/product/home-goal-ui.js',
  './src/product/simple-home.js',
  './src/product/simple-home-ui.js',
  './src/product/beginner-experience-ui.js',
  './src/product/starting-units-ui.js',
  './src/product/history-clarity-ui.js',
  './src/product/beginner-training-ui.js',
  './src/product/beginner-first-week.js',
  './src/product/beginner-first-week-ui.js',
  './privacy.html', './support.html', './delete-account.html', './src/product/plate-calculator.js', './src/product/decision-boundaries.js',
  './src/product/training-week.js',
  './src/product/training-hub.js',
  './src/product/training-hub-ui.js',
  './src/product/session-options-ui.js',
  './src/product/exercise-library.js',
  './src/product/exercise-library-ui.js',
  './src/product/coach-knowledge-application.js',
  './src/product/coaching-library.js',
  './src/product/local-coach-models.js',
  './src/product/local-coach-tools.js',
  './src/product/local-coach-ai.js',
  './src/product/local-coach-context.js',
  './src/product/coach-research.js',
  './src/product/coach-research-ui.js',
  './src/product/coaching-library-ui.js',
  './src/product/reviewed-planning-ui.js',
  './src/product/athlete-intake.js',
  './src/product/athlete-intake-ui.js',
  './src/product/program-edit.js',
  './src/product/program-edit-ui.js',
  './src/product/cardio-planner.js',
  './src/product/cardio-planner-ui.js',

  './src/product/adaptive-session.js',
  './src/product/adaptive-session-ui.js',
  './src/product/movement-guidance.js',
  './src/product/movement-guidance-ui.js',
  './src/product/guided-plan.js',
  './src/product/guided-plan-ui.js',
  './src/product/mobile-accessibility.js',
  './src/product/beta-onboarding.js',
  './src/product/native-backup.js',
  './src/product/program-review.js',
  './src/product/program-review-ui.js',
  './src/product/cycle-observability.js',
  './src/product/program-quality-gate.js',
  './src/product/program-planning-decision.js',
  './src/product/starting-prescription.js',
  './src/product/phase-builder.js',
  './src/product/lift-workload.js',
  './src/product/workload-review.js',
  './src/product/lift-performance.js',
  './src/product/meet-preparation.js',
  './src/product/meet-peak.js',
  './src/product/meet-cycle.js',
  './src/product/meet-cycle-ui.js',
  './src/product/phase-guidance.js',
  './src/product/phase-guidance-ui.js',
  './src/product/cycle-phase-policy.js',
  './src/product/cycle-review.js',
  './src/product/cycle-review-ui.js',
  './src/product/cycle-response.js',
  './src/product/adaptive-history-guardrail.js',
  './src/product/cycle-adaptive-controller.js',
  './src/product/program-adoption.js',
  './src/product/program-adoption-ui.js',
  './src/product/cycle-response-ui.js',
  './src/product/cycle-observability-ui.js',
  './src/product/mock-meet.js',
  './src/product/mock-meet-ui.js',
  './src/product/program-setup-policy.js',
  './src/product/phase-review-brief.js',
  './src/product/phase-builder-ui.js',
  './src/product/programming-workspace-ui.js',
  './src/product/phase-review.js',
  './src/product/phase-transition.js',
  './src/product/phase-review-ui.js',
  './src/product/accessory-review.js',
  './src/product/accessory-follow-up.js',
  './src/product/accessory-follow-up-ui.js',
  './src/product/coach-turn-context.js',
  './src/product/workout-brief.js',
  './src/product/workout-brief-ui.js',
  './src/product/weekly-evidence.js',
  './src/product/primary-follow-up.js',
  './src/product/weekly-coaching.js',
  './src/product/weekly-coaching-insights.js',
  './src/product/progress-highlights.js',
  './src/product/coach-performance-insights.js',
  './src/product/weekly-coaching-ui.js',
  './src/product/accessory-review-ui.js',
  './src/product/phase-outcomes.js',
  './src/product/phase-outcomes-ui.js',
  './src/product/phase-feedback.js',
  './src/product/set-guidance.js',
  './src/product/set-guidance-ui.js',
  './src/product/training-targets.js',
  './src/product/training-targets-ui.js',
  './src/product/programming-profile.js',
  './src/product/sport-planner.js',
  './src/product/sport-planner-ui.js',
  './src/product/hypertrophy-builder.js',
  './src/product/hypertrophy-builder-ui.js',
  './src/product/programming-workspace.js',
  './src/product/programming-profile-ui.js',
  './src/product/goal-programming.js',
  './src/product/block-objectives.js',
  './src/product/goal-cycle.js',
  './src/product/transition-baseline.js',
  './src/product/next-block-handoff.js',
  './src/product/transition-baseline-ui.js',
  './src/product/next-block-handoff-ui.js',
  './src/product/program-outcomes.js',
  './src/product/program-outcomes-ui.js',
  './src/product/exercise-reference.js',
  './src/product/exercise-explanation.js',
  './src/product/accessory-programming.js',
  './src/product/accessory-programming-ui.js',
  './src/product/program-builder.js',
  './src/product/program-builder-ui.js',
  './src/product/sport-context.js',
  './src/product/athlete-goals.js',
  './src/product/athlete-goals-ui.js',
  './',
  './index.html',
  './styles.css',
  './energy.css',
  './app.js',
  './assets/tailwind.css',
  './assets/chart.umd.js',
  './src/product/platform-runtime.js',
  './src/product/app-lifecycle.js',
  './src/product/app-version.js',
  './src/product/data-integrity.js',
  './src/product/sync-model.js',
  './src/product/account-session.js',
  './src/product/coach-client.js',
  './src/product/coach-companion.js',
  './src/product/training-knowledge.js',
  './src/product/muscle-workload-review.js',
  './src/product/muscle-workload-review-ui.js',
  './src/product/sport-training.js',
  './src/product/sport-training-ui.js',
  './src/product/training-knowledge-ui.js',
  './src/product/coaching-context.js',
  './src/product/coaching-review.js',
  './src/product/coaching-review-ui.js',
  './src/product/coach-support.js',
  './src/product/coach-support-dialogue.js',
  './src/product/coach-conversation-preferences.js',
  './src/product/coach-memory-recall.js',
  './src/product/coach-memory.js',
  './src/product/coach-live-conversation.js',
  './src/product/coach-set-review.js',
  './src/product/coach-conversation-preferences-ui.js',
  './src/product/coach-memory-ui.js',
  './src/product/coach-training-profile.js',
  './src/product/coach-training-history.js',
  './src/product/coach-training-conversation.js',
  './src/product/coach-nutrition.js',
  './src/product/coach-block-review.js',
  './src/product/coach-live-history.js',
  './src/product/cockpit-verified-history.js',
  './src/product/cockpit-fill-undo.js',
  './src/product/coach-text-features.js',
  './src/product/coach-intent-model.js',
  './src/product/coach-understanding.js',
  './src/product/coach-open-dialogue.js',
  './src/product/coach-conversation-flow.js',
  './src/product/coach-knowledge-links.js',
  './src/product/coach-language.js',
  './src/product/coach-intent-router.js',
  './src/product/coach-evidence-brief.js',
  './src/product/coach-longitudinal.js',
  './src/product/coach-longitudinal-ui.js',
  './src/product/coach-evidence-options.js',
  './src/product/coach-reasoning.js',
  './src/product/coach-outcome-review.js',
  './src/product/coach-lift-comparison.js',
  './src/product/coach-dialogue.js',
  './src/product/coach-personal-next.js',
  './src/product/coach-conversation.js',
  './src/product/companion-intelligence.js',
  './src/product/companion-intelligence-ui.js',
  './src/product/coach-app-help.js',
  './src/product/coach-companion-ui.js',
  './src/product/coach-voice.js',
  './src/product/voice-workout-logging.js',
  './src/product/proactive-coach.js',
  './src/product/proactive-coach-ui.js',
  './src/product/coach-voice-ui.js',
  './src/product/remote-sync.js',
  './src/product/sync-coordinator.js',
  './src/product/account-ui.js',
  './src/product/profile-ui.js',
  './src/product/session-intent.js',
  './src/product/schedule.js',
  './src/product/program-cancellation.js',
  './src/product/program-cancellation-ui.js',
  './src/product/smart-coach.js',
  './src/product/smart-coach-ui.js',

  './src/product/schedule-ui.js',
  './src/product/data-integrity-ui.js',
  './src/product/history-reliability.js',
  './src/product/history-view.js',
  './src/core/ui-utils.js',
  './src/product/navigation.js',
  './src/product/home-activity.js',
  './src/product/today-training.js',
  './src/product/adaptation-explanation.js',
  './src/product/adaptation-explanation-ui.js',
  './src/product/training-continuity.js',
  './src/product/training-continuity-ui.js',
  './src/product/program-lifecycle.js',
  './src/product/adaptive-handoff.js',
  './src/product/adaptive-handoff-ui.js',
  './src/product/program-workout-viewer.js',
  './src/product/program-workout-viewer-ui.js',
  './src/product/program-lifecycle-ui.js',
  './src/product/today-training-ui.js',
  './src/product/nutrition-model.js',
  './src/product/nutrition-ui.js',
  './src/product/nutrition-forms.js',
  './src/product/device-records.js',
  './src/product/state-store.js',
  './src/product/save-diagnostics.js',
  './src/product/save-diagnostics-ui.js',
  './src/product/units.js',
  './src/product/workout-form.js',
  './src/product/session-intent-ui.js',
  './src/product/workout-templates.js',
  './src/product/training-execution.js',
  './src/product/rest-timer.js',
  './src/product/training-flow.js',
  './src/product/gym-floor.js',
  './src/product/training-cockpit.js',
  './src/product/logger-quick-entry.js',
  './src/product/logger-quick-entry-ui.js',
  './src/product/gym-floor-ui.js',
  './src/product/workout-continuation-ui.js',
  './src/product/training-cockpit-ui.js',
  './src/product/training-execution-ui.js',
  './src/product/data-transfer.js',
  './src/product/workout-events.js',
  './src/product/workout-session.js',
  './src/product/progress-model.js',
  './src/product/progress-analytics.js',
  './src/product/progress-story.js',
  './src/product/progress-analytics-ui.js',
  './src/product/training-blocks.js',
  './src/product/decision-readiness.js',
  './src/product/block-decision-context.js',
  './src/product/decision-engine.js',
  './src/product/decision-explanation.js',
  './src/product/decision-backtest.js',
  './src/product/decision-feedback.js',
  './src/product/decision-performance.js',
  './src/product/adaptive-outcome-learning.js',
  './src/product/adaptive-outcome-learning-ui.js',
  './src/product/decision-context-analysis.js',
  './src/product/decision-performance-ui.js',
  './src/product/decision-use-review.js',
  './src/product/decision-use-ui.js',
  './src/product/history-cleanup.js',
  './src/product/history-cleanup-ui.js',
  './src/product/training-review.js',
  './src/product/workout-feedback.js',
  './src/product/training-review-ui.js',
  './src/product/training-blocks-ui.js',
  './src/product/decision-readiness-ui.js',
  './src/product/progress-ui.js',
  './src/product/goal-progress.js',
  './src/product/goal-progress-ui.js',
  './src/product/saved-records-ui.js',
  './src/product/workout-review-sets.js',
  './src/product/workout-review-sets-ui.js',
  './src/product/session-ui.js',
  './src/product/workout-history.js',
  './src/product/persistence.js',
  './src/product/draft-model.js',
  './src/programming-mesocycle.js',
  './src/programming-adaptive.js',
  './src/programming-athlete.js',
  './src/release.js',
  './src/product/workout-logger.js',
  './src/core/loadnote-core.js',
  './src/training/exercises.js',
  './src/training/analytics.js',
  './src/training/progression.js',
  './src/training/fatigue.js',
  './src/training/adaptive.js',
  './src/coach/coach-engine.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];
const SCOPE = self.registration.scope;
const assetURLs = new Set(ASSETS.map(path => new URL(path, SCOPE).href));
// Cache each file independently: one failed response must not discard other
// successful downloads. Retries only fetch missing files, with bounded concurrency.
let offlineWarming=null,offlineProgress=null;
async function offlineStatus(cache){
  let cached=0;
  for(const url of assetURLs)if(await cache.match(url))cached++;
  return {type:'OFFLINE_CACHE_STATUS',ready:cached===assetURLs.size,cached,total:assetURLs.size,failed:assetURLs.size-cached};
}
async function warmOffline(cache,notify){
  if(offlineWarming){if(offlineProgress)await notify(offlineProgress);return offlineWarming;}
  offlineWarming=(async()=>{
    const missing=[];let cached=0,failed=0,completed=0;
    for(const url of assetURLs){if(await cache.match(url))cached++;else missing.push(url);}
    const report=async()=>{offlineProgress={type:'OFFLINE_CACHE_PROGRESS',cached,total:assetURLs.size,failed};await notify(offlineProgress);};
    await report();
    let cursor=0;
    await Promise.all(Array.from({length:Math.min(4,missing.length)},async()=>{
      while(cursor<missing.length){
        const url=missing[cursor++],controller=new AbortController();
        const timeout=setTimeout(()=>controller.abort(),20000);
        try{
          const response=await fetch(new Request(url,{cache:'reload',signal:controller.signal}));
          if(!response.ok)throw Error('Offline asset unavailable');
          await cache.put(url,response);cached++;
        }catch(error){failed++;}
        finally{clearTimeout(timeout);}
        completed++;if(completed%8===0||completed===missing.length)await report();
      }
    }));
    return offlineStatus(cache);
  })();
  try{return await offlineWarming;}finally{offlineWarming=null;offlineProgress=null;}
}
async function broadcastOffline(message){
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of clients.filter(client=>client.url.startsWith(SCOPE))){try{client.postMessage(message);}catch(error){/* Closed window. */}}
}
// Install a small entry point first. Previous releases cached the entire shell
// before an update could reach "waiting", which could fail on storage-constrained
// Home Screen apps retaining several older version caches.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(['./index.html'])));
});
self.addEventListener('message', event => {
  if(event.data?.type==='CHECK_OFFLINE_CACHE'||event.data?.type==='REPAIR_OFFLINE_CACHE'){
    event.waitUntil((async()=>{
      const send=message=>{try{event.source?.postMessage(message);}catch(error){/* Closed window. */}};
      try{
        const cache=await caches.open(CACHE);
        if(event.data.type==='CHECK_OFFLINE_CACHE'&&offlineWarming){if(offlineProgress)send(offlineProgress);return;}
        const result=event.data.type==='REPAIR_OFFLINE_CACHE'?await warmOffline(cache,send):await offlineStatus(cache);
        // A check can start just before activation begins warming. Do not report
        // a moving partial snapshot as a finished failure while that work runs.
        if(event.data.type==='CHECK_OFFLINE_CACHE'&&offlineWarming){send(offlineProgress||{type:'OFFLINE_CACHE_PROGRESS',cached:0,total:assetURLs.size,failed:0});return;}
        send(result);
      }catch(error){send({type:'OFFLINE_CACHE_STATUS',ready:false,cached:0,total:assetURLs.size,failed:assetURLs.size});}
    })());
    return;
  }
  if(event.data?.type !== 'APPLY_UPDATE')return;
  event.waitUntil((async()=>{const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});const appClients=clients.filter(client=>client.url.startsWith(SCOPE));if(appClients.length>1){event.source?.postMessage({type:'UPDATE_BLOCKED'});return;}await self.skipWaiting();})());
});
// Once the athlete has approved activation (or on a first install), it is safe
// to retire only Loadnote's old *asset* caches. Do not touch IndexedDB,
// localStorage, workout drafts, other app caches, or the current cache.
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    try{
      const names=await caches.keys();
      await Promise.all(names.filter(name=>name.startsWith('loadnote-v')&&name!==CACHE).map(name=>caches.delete(name)));
    }catch(error){/* Retaining old asset caches does not by itself make the current cache incomplete. */}
    // Control the online page promptly; readiness is reported independently.
    await self.clients.claim();
    let result;
    try{result=await warmOffline(await caches.open(CACHE),broadcastOffline);}
    catch(error){result={type:'OFFLINE_CACHE_STATUS',ready:false,cached:0,total:assetURLs.size,failed:assetURLs.size};}
    await broadcastOffline(result.ready?result:{...result,type:'OFFLINE_CACHE_INCOMPLETE'});
  })());
});
self.addEventListener('fetch', event => {
  const req=event.request;if(req.method!=='GET')return;const url=new URL(req.url);url.hash='';url.search='';
  // A version check must reach the server. Never certify a cached release as live.
  if(url.href===new URL('./release.json',SCOPE).href){event.respondWith(fetch(req));return;}
  if(url.origin!==self.location.origin||!assetURLs.has(url.href))return;
  event.respondWith(caches.open(CACHE).then(async cache=>{
    const cached=await cache.match(url.href);if(cached)return cached;
    // Recover missing files from a partially warmed cache when back online.
    const response=await fetch(req);
    if(response.ok){try{await cache.put(url.href,response.clone());}catch(error){/* Storage may be full; keep the online response. */}}
    return response;
  }));
});
