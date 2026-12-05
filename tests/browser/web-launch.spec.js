const path = require('node:path');
const { test, expect } = require('playwright/test');

const homepage = 'https://loadnote-7cf.pages.dev/';
const app = 'https://klow1931.github.io/fitness-tracker/';
const fixture = path.join(__dirname, '..', 'fixtures', 'web-launch-homepage.html');

async function enterFromHomepage(page) {
  await page.goto(homepage);
  const entry = page.getByRole('link', { name: 'Try Loadnote', exact: true });
  await expect(entry).toHaveAttribute('href', app);
  await expect(page.getByRole('link', { name: 'App privacy', exact: true })).toHaveAttribute('href', app + 'privacy.html');
  await expect(page.getByRole('link', { name: 'Support', exact: true })).toHaveAttribute('href', app + 'support.html');
  await entry.click();
  await expect(page).toHaveURL(app);
}

for (const [unit, entered, stored] of [['lb', '22.5', 10.21], ['kg', '22.5', 22.5]]) {
  test(`first web visitor saves one manual ${unit} set from the homepage and finds it after reopening`, async ({ context, page, baseURL }) => {
    // Separate actual public origins with the deployed homepage snapshot and the
    // candidate app served locally. Never read from or write to the live app.
    await context.route('**/*', route => route.abort());
    await context.route(homepage, route => route.fulfill({ path: fixture, contentType: 'text/html; charset=utf-8' }));
    await context.route(app + '**', async route => {
      const publicURL = new URL(route.request().url());
      const local = new URL(baseURL);
      local.pathname = '/' + publicURL.pathname.slice(new URL(app).pathname.length);
      local.search = publicURL.search;
      await route.fulfill({ response: await route.fetch({ url: local.href }) });
    });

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
