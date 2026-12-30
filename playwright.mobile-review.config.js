const { defineConfig } = require('playwright/test');

process.env.LOADNOTE_WEBKIT = '1';
const base = require('./playwright.config');

const areas = {
  'Onboarding and first workout': ['web-launch.spec.js','marketing-demo.spec.js','web-data-recovery.spec.js','bring-program.spec.js','v711-program-designer.spec.js','v710-ui-flow.spec.js','v79-focused-home.spec.js','v71-beginner-training.spec.js', 'v72-history-setup.spec.js'],
  'Navigation and History': ['mobile-navigation.spec.js', 'v73-history-return.spec.js'],
  'Verified history and adaptation evidence': ['v61-live-history.spec.js', 'v64-verified-history.spec.js', 'v4-adaptive-loop.spec.js', 'v41-evidence-integrity.spec.js', 'v42-next-session-context.spec.js'],
  'Screenshot import review': ['screenshot-import.spec.js'],
  'Completed workout imports': ['workout-history-import.spec.js'],
  'Reviewed program imports': ['custom-program.spec.js'],
  'Exercise graphs and goal journeys': ['v741-coach-progress.spec.js', 'v78-exercise-goals.spec.js'],
  'Workout logging and rest': ['v67-draft-checkpoint-health.spec.js', 'v70-workout-review.spec.js', 'v75-rest-entry.spec.js', 'v76-workout-continuation.spec.js'],
  'Coach and research': ['coach-clarity.spec.js','coach-research.spec.js','v68-mobile-coach-ux.spec.js', 'v69-coach-continuity.spec.js'],
  'Accessibility and layout': ['iphone-interface.spec.js','v781-simple-home.spec.js'],
  'Offline Coach, updates and cache repair': ['v44-offline-dialogue.spec.js', 'v72-offline-repair.spec.js', 'v77-update-status.spec.js'],
};

module.exports = defineConfig({
  ...base,
  workers: 2,
  projects: base.projects
    .filter(project => project.name.startsWith('mobile-'))
    .map(project => ({
      ...project,
      testMatch: Object.values(areas).flat(),
      use: { ...project.use, screenshot: 'only-on-failure' },
    })),
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['./scripts/mobile-review-reporter.js', { areas }],
  ],
});
