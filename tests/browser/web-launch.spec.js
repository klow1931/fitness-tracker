const path = require('node:path');
const fs = require('node:fs/promises');
const { test, expect } = require('playwright/test');

const homepage = 'https://loadnote-7cf.pages.dev/';
const app = 'https://klow1931.github.io/fitness-tracker/';
const fixture = path.join(__dirname, '..', 'fixtures', 'web-launch-homepage.html');
const root = path.resolve(__dirname, '..', '..');
const appPrefix = new URL(app).pathname;

async function enterFromHomepage(page) {
  await page.goto(homepage);
  const entry = page.getByRole('link', { name: 'Try Loadnote', exact: true });
  await expect(entry).toHaveAttribute('href', app);
  await expect(page.getByRole('link', { name: 'App privacy', exact: true })).toHaveAttribute('href', app + 'privacy.html');
  await expect(page.getByRole('link', { name: 'Support', exact: true })).toHaveAttribute('href', app + 'support.html');
  await entry.click();
  await expect(page).toHaveURL(app);
}

async function routeCandidate(context) {
  // Separate actual public origins with the deployed homepage snapshot and the
  // candidate app served locally. Never read from or write to the live app.
  await context.route('**/*', route => route.abort());
  await context.route(homepage, route => route.fulfill({ path: fixture, contentType: 'text/html; charset=utf-8' }));
  await context.route(app + '**', async route => {
    const relative = new URL(route.request().url()).pathname.slice(appPrefix.length);
    const file = path.resolve(root, relative || 'index.html');
    if (!file.startsWith(root + path.sep)) return route.fulfill({ status: 404 });
    try {
      if (!(await fs.stat(file)).isFile()) return route.fulfill({ status: 404 });
    } catch (error) {
      if (error.code === 'ENOENT') return route.fulfill({ status: 404 });
      throw error;
    }
    await route.fulfill({ path: file });
  });
}

for (const [unit, entered, stored] of [['lb', '22.5', 10.21], ['kg', '22.5', 22.5]]) {
  test(`first web visitor saves one manual ${unit} set from the homepage and finds it after reopening`, async ({ context, page }) => {
    await routeCandidate(context);

    await enterFromHomepage(page);
    const start = page.getByRole('button', { name: 'Log your first workout', exact: true });
    await expect(start).toBeVisible();
    await start.click();
    const log = page.locator('#workout-log-card');
    await expect(log).toBeVisible();
    const units = log.getByRole('group', { name: 'Workout weight units' });
    await units.getByRole('button', { name: unit, exact: true }).click();

    const exercise = log.locator('.ex-name');
    await expect(exercise).toHaveCount(1);
    await exercise.fill('Goblet Squat');
    await log.locator('.set-weight').fill(entered);
    await log.locator('.set-reps').fill('8');
    await log.locator('.set-rpe').fill('7.5');
    await log.locator('[data-quick-complete]:visible').click();
    await expect(log.locator('.set-done-check')).toBeChecked();
    await page.locator('[data-cockpit-review]').click();
    await page.locator('#confirm-workout-save').click();
    await expect(page.locator('#workout-recap')).toContainText('Workout saved');
    await expect(units).toBeHidden();

    await page.close();
    const reopened = await context.newPage();
    await enterFromHomepage(reopened);
    await expect(reopened.locator('.ex-name')).toHaveCount(1);
    await expect(reopened.getByRole('button', { name: 'Log your first workout', exact: true })).toBeHidden();
    await reopened.locator('#tab-workouts:visible, #mobile-nav [data-tab="workouts"]:visible').click();
    await reopened.getByRole('button', { name: 'Workout history', exact: true }).click();

    const record = reopened.locator('#workout-history [data-hist-id]');
    await expect(record).toHaveCount(1);
    await expect(record).toContainText('Manual');
    await record.getByText('View exercises and notes', { exact: true }).click();
    await expect(record.getByRole('button', { name: 'Goblet Squat', exact: true })).toBeVisible();
    await expect(record.locator('.history-exercise p')).toHaveText(`8×${entered}${unit} @RPE7.5`);

    // Assert exact stored values and rule out accidental duplicate records/plans.
    expect(await reopened.evaluate(() => ({
      unit: data.unit,
      records: data.workouts.map(w => w.exercises.map(ex => ({
        name: ex.name,
        sets: ex.sets.map(({ weight, reps, rpe }) => ({ weight, reps, rpe })),
      }))),
      plans: data.customPrograms.length,
      sessions: data.scheduledSessions.length,
    }))).toEqual({
      unit,
      records: [[{ name: 'Goblet Squat', sets: [{ weight: stored, reps: 8, rpe: 7.5 }] }]],
      plans: 0,
      sessions: 0,
    });
  });
}

test('web setup help is readable from the homepage without leaving an unfinished workout', async ({ context, page }) => {
  await routeCandidate(context);
  await enterFromHomepage(page);
  await page.getByRole('button', { name: 'Log your first workout', exact: true }).click();
  const log = page.locator('#workout-log-card');
  await log.locator('.ex-name').fill('Goblet Squat');
  await log.locator('.set-weight').fill('22.5');
  await log.locator('.set-reps').fill('8');
  const before = await page.evaluate(() => {
    const draft = captureLoggerDraft();
    delete draft.updatedAt;
    return draft;
  });

  await page.setViewportSize({ width: 320, height: 700 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '20px'; });
  await page.locator('#device-status-details > summary').click();
  const guide = page.locator('#web-setup-help');
  await expect(guide.locator('> summary')).toBeVisible();
  await guide.locator('> summary').press('Enter');
  await expect(guide).toHaveAttribute('open', '');
  await expect(guide.getByText('iPhone (Safari):', { exact: true })).toBeVisible();
  await expect(guide.getByText('Android (Chrome):', { exact: true })).toBeVisible();
  await expect(guide).toContainText('Offline app files are ready.');
  await expect(guide).toContainText("Don't clear site data");
  await expect(page.getByRole('button', { name: 'Export backup', exact: true })).toBeVisible();
  expect(await guide.evaluate(el => ({
    width: document.documentElement.scrollWidth <= innerWidth + 1,
    target: el.firstElementChild.getBoundingClientRect().height >= 44,
  }))).toEqual({ width: true, target: true });
  await guide.locator('> summary').click();
  await expect(guide).not.toHaveAttribute('open', '');
  await expect(page).toHaveURL(app);
  expect(await page.evaluate(() => {
    const draft = captureLoggerDraft();
    delete draft.updatedAt;
    return draft;
  })).toEqual(before);
  expect(await page.evaluate(() => data.workouts.length)).toBe(0);

  const support = await context.newPage();
  await support.goto(app + 'support.html#home-screen');
  await expect(support.getByRole('heading', { name: 'Use Loadnote on your Home Screen or offline' })).toBeVisible();
  await support.getByRole('link', { name: 'the Loadnote workout app' }).click();
  await expect(support).toHaveURL(app);
});

for (const surface of ['installed-web', 'native']) {
  test(`setup help matches the ${surface} surface`, async ({ page, context }) => {
    await routeCandidate(context);
    await page.addInitScript(surface => {
      if (surface === 'installed-web') {
        Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
      } else {
        window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
      }
    }, surface);
    await page.goto(app);
    await expect(page.locator('html')).toHaveAttribute('data-loadnote-surface', surface);
    await page.locator('#device-status-details > summary').click();
    const guide = page.locator('#web-setup-help');
    if (surface === 'native') {
      await expect(guide).toBeHidden();
    } else {
      await guide.locator('> summary').click();
      await expect(guide.getByText('iPhone (Safari):', { exact: true })).toBeHidden();
      await expect(guide.getByText(/wait for “Offline app files are ready/)).toBeVisible();
    }
  });
}

test('marketing sample never becomes a real entry when opening the candidate app', async ({ page, context }) => {
  await routeCandidate(context);
  const marketing = path.join(root, 'marketing');
  // Use the proposed page on the marketing origin, and the existing candidate
  // mapping on the workout-app origin. In production neither shares storage.
  for (const [url, file] of [
    [homepage, 'index.html'],
    [homepage + 'site.css', 'site.css'],
    [homepage + 'demo.js', 'demo.js'],
  ]) {
    await context.route(url, route => route.fulfill({ path: path.join(marketing, file) }));
  }
  await page.goto(homepage);
  await page.getByRole('link', { name: 'Try the 30-second demo' }).click();
  await page.getByRole('button', { name: 'Log the sample set' }).click();
  await expect(page.getByText('Nothing in your program was changed.')).toBeVisible();
  await page.getByRole('link', { name: 'Open the workout app' }).click();
  await expect(page).toHaveURL(app);
  await expect(page.getByRole('button', { name: 'Log your first workout', exact: true })).toBeVisible();
  expect(await page.evaluate(() => ({
    workouts: data.workouts.length,
    programs: data.customPrograms.length,
    sessions: data.scheduledSessions.length,
  }))).toEqual({ workouts: 0, programs: 0, sessions: 0 });
});
