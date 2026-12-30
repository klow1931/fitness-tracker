const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const projects=['mobile-chromium','mobile-webkit'];
const files=['v61-live-history.spec.js','v64-verified-history.spec.js','v4-adaptive-loop.spec.js','v41-evidence-integrity.spec.js','v42-next-session-context.spec.js'];
const listed=spawnSync(process.execPath,[path.join(path.dirname(require.resolve('playwright/package.json')),'cli.js'),'test','--config=playwright.mobile-review.config.js','--list','--reporter=json'],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024});
assert.equal(listed.status,0,listed.stderr||listed.stdout);
const report=JSON.parse(listed.stdout),selected=[];
function visit(suites){for(const suite of suites||[]){for(const spec of suite.specs||[])for(const test of spec.tests)selected.push({file:path.basename(spec.file),project:test.projectName,title:spec.title});visit(suite.suites);}}
visit(report.suites);
for(const project of projects)for(const file of files)assert(selected.some(test=>test.file===file&&test.project===project),project+' must actually discover '+file);
const journeyCoverage={
 'Screenshot import review':['screenshot-import.spec.js'],
 'Completed workout imports':['workout-history-import.spec.js'],
 'Reviewed program imports':['custom-program.spec.js'],
 'Coach and research':['coach-clarity.spec.js'],
 'Workout logging and rest':['v67-draft-checkpoint-health.spec.js'],
 'Exercise graphs and goal journeys':['v741-coach-progress.spec.js'],
};
for(const project of projects)for(const [area,areaFiles] of Object.entries(journeyCoverage))for(const file of areaFiles)
 assert(selected.some(test=>test.file===file&&test.project===project),project+' must actually discover '+file+' for '+area);
const requiredJourneys=[
 'decimal pounds and effort survive recovery without writing history before confirmation',
 'v6.7 recovery-only checkpoint is accurately reported and reload restores checked sets',
 'v6.7 primary-only checkpoint is recoverable and retry repairs redundancy',
 'v6.7 when both writes fail warn about unsaved work and allow retry',
 'v6.1 last time uses saved kg-to-lb evidence, separate from checked draft performance',
 'early Progress opens exact saved session and protects an unfinished workout',
 'reads a local screenshot into reviewed workout history without guessing effort or overwriting history',
 'reads a screenshot into Program Studio without scheduling, preserving a correction and allowing cancel',
 'autosave keeps import pagination targets stable with enlarged text false',
 'autosave keeps import pagination targets stable with enlarged text true',
 'Google Sheets paste previews actual sets, appends after confirmation and skips full repeat after reload',
 'Excel first-sheet date serial and labeled unit review locally, while an invalid CSV date blocks saving',
 'a full 23-week spreadsheet becomes dated training evidence for offline Coach',
 'spreadsheet design asks for an unknown unit before reviewing explicit sets',
 'offline Coach explains spreadsheet notation and separates split from periodization without writing training',
];
for(const project of projects)for(const title of requiredJourneys)
 assert(selected.some(test=>test.project===project&&test.title===title),project+' must discover the integrity journey: '+title);
const config=require('../playwright.mobile-review.config');
const [,options]=config.reporter.find(([name])=>name.includes('mobile-review-reporter'));
for(const [area,areaFiles] of Object.entries(journeyCoverage))for(const file of areaFiles)
 assert(options.areas[area]?.includes(file),'Grouped report must map '+file+' to '+area);
const workflow=fs.readFileSync(path.join(root,'.github/workflows/mobile-review.yml'),'utf8');
assert(workflow.split('steps:')[0].includes('LOADNOTE_SOURCE_COMMIT: ${{ github.event.pull_request.head.sha || github.sha }}'),'All regular and repeated PR reviews must receive source identity separately from tested checkout');
const area='Verified history and adaptation evidence';
for(const file of files)assert(options.areas[area]?.includes(file),'Grouped report must map '+file+' to the training evidence area');
for(const project of projects)assert(selected.some(test=>test.file==='v78-exercise-goals.spec.js'&&test.project===project),'Discover exercise/goal acceptance in '+project);
assert(options.areas['Exercise graphs and goal journeys'].includes('v78-exercise-goals.spec.js'));
// Exercise the real reporter with synthetic results: evidence failures and retries
// must remain visible per profile, rather than looking like completed coverage.
const Reporter=require('../scripts/mobile-review-reporter');
const outcomes=['expected','flaky','unexpected','skipped'];
const reportAreas=[area,...Object.keys(journeyCoverage)];
const tests=projects.flatMap(project=>reportAreas.flatMap(currentArea=>outcomes.map((outcome,index)=>({
 title:'Synthetic '+currentArea+' '+index,location:{file:options.areas[currentArea][index%options.areas[currentArea].length],line:1},parent:{project:()=>({name:project})},
 outcome:()=>outcome,expectedStatus:'passed',
 results:index===3?[]:[{status:index===0?'passed':'failed',errors:[{message:'Synthetic evidence mismatch'}]}]
}))));
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'loadnote-review-')),before=process.cwd(),summary=process.env.GITHUB_STEP_SUMMARY,source=process.env.LOADNOTE_SOURCE_COMMIT;
try{
 process.chdir(directory);delete process.env.GITHUB_STEP_SUMMARY;
 process.env.LOADNOTE_SOURCE_COMMIT='a'.repeat(40);
 const reporter=new Reporter(options);reporter.onBegin({projects:projects.map(name=>({name,use:{baseURL:'http://127.0.0.1:8000'}}))},{allTests:()=>tests});reporter.onEnd({status:'failed'});
 const markdown=fs.readFileSync('test-results/mobile-review.md','utf8');
 for(const currentArea of reportAreas)assert(markdown.includes('| '+currentArea+' | 1 passed, 1 flaky, 1 failed, 1 skipped | 1 passed, 1 flaky, 1 failed, 1 skipped |'));
 assert(markdown.includes('**Passed on retry** · iPhone-style WebKit'));
 assert(markdown.includes('**Failed** · Android-style Chromium'));
 assert(markdown.includes('Synthetic evidence mismatch'));
 assert(markdown.includes('Source commit | '+ 'a'.repeat(40)));
 const gitHead=spawnSync('git',['-c','safe.directory='+root,'rev-parse','HEAD'],{cwd:root,encoding:'utf8'});
 assert.equal(gitHead.status,0,gitHead.stderr);
 const head=gitHead.stdout.trim();assert.match(head,/^[a-f0-9]{40}$/);
 assert(markdown.includes('Tested checkout commit | '+head),'Report the actual checkout, not the PR source SHA');
 assert(markdown.includes('Tracked changes present; commit alone does not identify this run') || markdown.includes('No tracked changes'));
 assert(markdown.includes('Build | '+require('../release.json').buildNumber));
 assert(markdown.includes('http://127.0.0.1:8000'));
 assert(markdown.includes('Served-build browser profiles'));
 assert(markdown.includes('Offline acceptance is not evaluated by this report'));
 assert(markdown.includes('../playwright-report/offline-release/index.html'));
 assert(markdown.includes('not deployed-site or physical-phone acceptance'));
 // An absent target and malformed source must remain unknown, even on a green
 // regular review; separate offline evidence may be missing, failed or stale.
 process.env.LOADNOTE_SOURCE_COMMIT='not-a-commit';
 const unknown=new Reporter(options);unknown.onBegin({projects:projects.map(name=>({name,use:{}}))},{allTests:()=>[]});unknown.onEnd({status:'passed'});
 const missing=fs.readFileSync('test-results/mobile-review.md','utf8');
 assert(missing.includes('Source commit | Unavailable'));
 assert(missing.includes('Target | Not reported'));
 assert(missing.includes('No cases selected'));
 assert(missing.includes('Offline acceptance is not evaluated by this report'));
 delete process.env.LOADNOTE_SOURCE_COMMIT;
 const local=new Reporter(options);local.onBegin({projects:projects.map(name=>({name,use:{baseURL:'http://127.0.0.1:8000/?fixture=a|b'}}))},{allTests:()=>[]});local.onEnd({status:'interrupted'});
 const localReport=fs.readFileSync('test-results/mobile-review.md','utf8');
 assert(localReport.includes('Source commit | '+head),'A local review falls back to the actual checkout');
 assert(localReport.includes('Browser run **interrupted**'));
 assert(localReport.includes('fixture=a\\|b'),'Provenance must not break the Markdown table');
 // Reproduce Git's container ownership boundary without changing any file
 // ownership or global configuration. Only the reporter's exact-root trust
 // should allow metadata access; a missing Git executable remains unknown.
 const childScript=`const Reporter=require(${JSON.stringify(path.join(root,'scripts/mobile-review-reporter.js'))});const r=new Reporter({areas:{}});r.onBegin({projects:[]},{allTests:()=>[]});r.onEnd({status:'passed'});`;
 const ownership=spawnSync(process.execPath,['-e',childScript],{cwd:directory,encoding:'utf8',env:{...process.env,GIT_TEST_ASSUME_DIFFERENT_OWNER:'1',GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'safe.directory',GIT_CONFIG_VALUE_0:''}});
 assert.equal(ownership.status,0,ownership.stderr);
 assert(fs.readFileSync('test-results/mobile-review.md','utf8').includes('Tested checkout commit | '+head),'Container ownership must not erase actual checkout identity');
 const noGit=spawnSync(process.execPath,['-e',childScript],{cwd:directory,encoding:'utf8',env:{...process.env,PATH:path.join(directory,'no-git')}});
 assert.equal(noGit.status,0,noGit.stderr);
 const unavailable=fs.readFileSync('test-results/mobile-review.md','utf8');
 assert(unavailable.includes('Tested checkout commit | Unavailable'));
 assert(unavailable.includes('Checkout state | Unavailable'));
}finally{
 process.chdir(before);if(summary===undefined)delete process.env.GITHUB_STEP_SUMMARY;else process.env.GITHUB_STEP_SUMMARY=summary;
 if(source===undefined)delete process.env.LOADNOTE_SOURCE_COMMIT;else process.env.LOADNOTE_SOURCE_COMMIT=source;
 fs.rmSync(directory,{recursive:true,force:true});
}
console.log('Weekly review discovers history/adaptation cases in both mobile profiles and reports honest grouped outcomes');

for(const project of projects)assert(selected.some(test=>test.file==='v781-simple-home.spec.js'&&test.project===project),'Discover touch preference regression in '+project);
assert(options.areas['Accessibility and layout'].includes('v781-simple-home.spec.js'));

for(const project of projects)assert(selected.some(test=>test.file==='v79-focused-home.spec.js'&&test.project===project),'Discover useful Simple Home actions in '+project);
assert(options.areas['Onboarding and first workout'].includes('v79-focused-home.spec.js'));

for(const project of projects)assert(selected.some(test=>test.file==='v710-ui-flow.spec.js'&&test.project===project),'Discover flow, goals, pins and keyboard regressions in '+project);

for(const project of projects)assert(selected.some(test=>test.file==='v711-program-designer.spec.js'&&test.project===project),'Discover equipment recovery, lb entry and beginner designer regressions in '+project);

for(const project of projects)assert(selected.some(test=>test.file==='web-launch.spec.js'&&test.project===project),'Discover the public-web first-workout journey in '+project);
assert(options.areas['Onboarding and first workout'].includes('web-launch.spec.js'));

for(const file of ['marketing-demo.spec.js','web-data-recovery.spec.js','bring-program.spec.js']){
 for(const project of projects)assert(selected.some(test=>test.file===file&&test.project===project),'Discover '+file+' in '+project);
 assert(options.areas['Onboarding and first workout'].includes(file));
}
