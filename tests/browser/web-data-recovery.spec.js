const { test, expect } = require('playwright/test');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { waitForOfflineReady } = require('./helpers/offline-ready');

test.use({ serviceWorkers: 'allow', acceptDownloads: true });
test.describe.configure({ timeout: 90000 });
const root = path.resolve(__dirname, '../..');
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

async function isolatedOrigin() {
  const server = http.createServer(async (request, response) => {
    try {
      const target = new URL(request.url, 'http://localhost').pathname;
      const file = path.resolve(root, '.' + (target === '/' ? '/index.html' : target));
      if (!file.startsWith(root + path.sep)) return response.writeHead(403).end();
      const body = await fs.readFile(file);
      response.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      response.setHeader('Cache-Control', 'no-store');
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    url: 'http://127.0.0.1:' + server.address().port + '/',
    async stop() {
      if (!server.listening) return;
      await new Promise(resolve => {
        server.close(resolve);
        server.closeAllConnections();
      });
    },
  };
}

async function openDataTools(page) {
  const menu = page.locator('#device-status-details');
  if ((await menu.getAttribute('open')) === null) await menu.locator('> summary').click();
  await menu.getByRole('button', { name: 'Manage data', exact: true }).click();
  await expect(page.locator('#tools-data')).toBeVisible();
}

async function assertRestoredHistory(page) {
  await expect(page.locator('.ex-name')).toHaveCount(1);
  await page.locator('#tab-workouts:visible, #mobile-nav [data-tab="workouts"]:visible').click();
  await page.getByRole('button', { name: 'Workout history', exact: true }).click();
  const record = page.locator('#workout-history [data-hist-id]');
  await expect(record).toHaveCount(1);
  await record.getByText('View exercises and notes', { exact: true }).click();
  await expect(record.getByRole('button', { name: 'Goblet Squat', exact: true })).toBeVisible();
  await expect(record.locator('.history-exercise p')).toHaveText('8×22.5lb @RPE7.5');
  await expect(page.locator('#unit-lb')).toHaveClass(/bg-indigo-600/);
}

test('first workout backs up to a real JSON file, then restores and reopens offline in a clean profile', async ({
  page, browser, browserName, viewport, isMobile, hasTouch,
}, testInfo) => {
  const app = await isolatedOrigin();
  const destination = await browser.newContext({ viewport, isMobile, hasTouch, acceptDownloads: true, serviceWorkers: 'allow', timezoneId: 'UTC' });
  try {
    await page.goto(app.url);
    const first = page.getByRole('button', { name: 'Log your first workout', exact: true });
    await first.click();
    const log = page.locator('#workout-log-card');
    await log.getByRole('group', { name: 'Workout weight units' }).getByRole('button', { name: 'lb', exact: true }).click();
    await log.locator('.ex-name').fill('Goblet Squat');
    await log.locator('.set-weight').fill('22.5');
    await log.locator('.set-reps').fill('8');
    await log.locator('.set-rpe').fill('7.5');
    await log.locator('[data-quick-complete]:visible').click();
    await expect(page.locator('#recap-backup-help')).toHaveCount(0);
    await page.locator('[data-cockpit-review]').click();
    await page.locator('#confirm-workout-save').click();
    const help = page.locator('#recap-backup-help');
    await expect(help).toBeVisible();
    await expect(help).not.toHaveAttribute('open', '');
    await help.locator('> summary').click();
    await expect(help).toContainText('A local save is not a separate backup');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      help.getByRole('button', { name: 'Export JSON backup', exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^loadnote-\d{4}-\d\d-\d\d\.json$/);
    expect(await download.failure()).toBe(null);
    const file = testInfo.outputPath('workout-backup.json');
    await download.saveAs(file);
    const json = JSON.parse(await fs.readFile(file, 'utf8'));
    expect(json.unit).toBe('lb');
    expect(json.workouts).toHaveLength(1);
    expect(json.workouts[0].exercises[0].sets[0]).toMatchObject({ weight: 10.21, reps: 8, rpe: 7.5 });

    const clean = await destination.newPage();
    await clean.goto(app.url);
    await expect(clean.getByRole('button', { name: 'Log your first workout', exact: true })).toBeVisible();
    expect(await clean.evaluate(() => data.workouts.length)).toBe(0);
    await waitForOfflineReady(clean);
    await openDataTools(clean);

    const choose = async (name, payload) => {
      const [picker] = await Promise.all([clean.waitForEvent('filechooser'), clean.getByRole('button', { name, exact: true }).click()]);
      await picker.setFiles(payload);
    };
    const corrupt = JSON.parse(JSON.stringify(json));
    corrupt.workouts[0].exercises[0].sets[0].weight = 99;
    await choose('Check saved backup file', {
      name: 'altered.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(corrupt)),
    });
    await expect(clean.locator('#verify-backup-result')).toContainText('Backup check FAILED');
    await choose('Check saved backup file', file);
    await expect(clean.locator('#verify-backup-result')).toContainText('fingerprint VERIFIED');
    await expect(clean.locator('#verify-backup-result')).toContainText(/1 workout · \d+ PR records? · lb display units/);
    expect(await clean.evaluate(() => data.workouts.length)).toBe(0);

    await choose('Import JSON backup', file);
    const review = clean.locator('#import-review');
    await expect(review).toBeVisible();
    await expect(review.locator('[data-import-check="migration"]')).toContainText('Recorded history preserved');
    await expect(review.locator('.import-review-row').filter({ hasText: /^Workouts/ })).toContainText('0 → 1');
    await clean.locator('#cancel-import-review').click();
    expect(await clean.evaluate(() => data.workouts.length)).toBe(0);
    await choose('Import JSON backup', file);
    await clean.locator('#confirm-import-review').click();
    await expect(review).not.toBeVisible();
    await assertRestoredHistory(clean);
    expect(await clean.evaluate(() => data.prs.length)).toBe(json.prs.length);
    expect(await clean.evaluate(() => data.recoverySnapshots.length)).toBeGreaterThan(0);

    // WebKit cannot emulate network-off when intercepted by a worker. Stop
    // only this test's private loopback origin; other projects stay untouched.
    if (browserName === 'webkit') await app.stop();
    else await destination.setOffline(true);
    const reopened = await clean.reload();
    expect(reopened.fromServiceWorker()).toBe(true);
    await assertRestoredHistory(clean);
    expect(await clean.evaluate(() => data.prs.length)).toBe(json.prs.length);
    expect(await page.evaluate(() => data.workouts.length)).toBe(1);
  } finally {
    await destination.close();
    await app.stop();
  }
});

test('spreadsheet history survives a JSON backup and a clean offline restore', async ({
  page, browser, browserName, viewport, isMobile, hasTouch,
}, testInfo) => {
  const app = await isolatedOrigin();
  const destination = await browser.newContext({ viewport, isMobile, hasTouch, serviceWorkers: 'allow', timezoneId: 'UTC' });
  const past = '2025-11-09';
  const sheet = 'Date,Workout ID,Exercise,Reps,Weight,Unit,Actual RPE,Status\n'+past+',Session A,Goblet Squat,8,22.5,lb,7.5,Completed\n';
  const openHistory = async p => {
    await p.locator('#tab-workouts:visible, #mobile-nav [data-tab="workouts"]:visible').click();
    await p.getByRole('button', { name: 'Workout history', exact: true }).click();
  };
  try {
    await page.goto(app.url);
    await page.getByRole('button', { name: 'Log your first workout', exact: true }).click();
    await openHistory(page);
    await page.getByRole('button', { name: 'Import completed workouts', exact: true }).click();
    const dialog = page.locator('#workout-history-import-dialog');
    await dialog.getByLabel('Or paste spreadsheet cells').fill(sheet);
    await dialog.getByRole('button', { name: 'Preview completed workouts' }).click();
    const confirm = dialog.getByRole('button', { name: 'Add 1 workout', exact: true });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('checkbox').check();
    await confirm.click();
    await expect(dialog).not.toBeVisible();
    await expect(page.locator('#workout-history')).toContainText('Spreadsheet import');
    const manage = page.locator('#history-manage');
    if (await manage.isVisible() && (await manage.getAttribute('open')) === null) await manage.locator('> summary').click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Back up JSON', exact: true }).click(),
    ]);
    const backupPath = testInfo.outputPath('spreadsheet-history-backup.json');
    await download.saveAs(backupPath);
    const backup = JSON.parse(await fs.readFile(backupPath, 'utf8'));
    expect(backup.workouts).toHaveLength(1);
    expect(backup.scheduledSessions).toHaveLength(0);
    expect(backup.customPrograms).toHaveLength(0);
    expect(backup.workouts[0]).toMatchObject({ date: past, historyImport: { kind: 'spreadsheet', session: 'Session A' } });
    expect(backup.workouts[0].exercises[0].sets[0]).toMatchObject({ weight: 10.21, reps: 8, rpe: 7.5, done: true });

    const clean = await destination.newPage();
    await clean.goto(app.url);
    await waitForOfflineReady(clean);
    await openDataTools(clean);
    const [picker] = await Promise.all([clean.waitForEvent('filechooser'), clean.getByRole('button', { name: 'Import JSON backup', exact: true }).click()]);
    await picker.setFiles(backupPath);
    await expect(clean.locator('#import-review [data-import-check="migration"]')).toContainText('Recorded history preserved');
    await clean.locator('#confirm-import-review').click();
    await expect(clean.locator('#import-review')).not.toBeVisible();
    if (browserName === 'webkit') await app.stop();
    else await destination.setOffline(true);
    expect((await clean.reload()).fromServiceWorker()).toBe(true);
    await openHistory(clean);
    await expect(clean.locator('#workout-history')).toContainText('Spreadsheet import');
    expect(await clean.evaluate(() => ({
      workouts: data.workouts.length,
      scheduled: data.scheduledSessions.length,
      set: data.workouts[0]?.exercises[0]?.sets[0],
    }))).toMatchObject({ workouts: 1, scheduled: 0, set: { weight: 10.21, reps: 8, rpe: 7.5, done: true } });
  } finally {
    await destination.close();
    await app.stop();
  }
});
