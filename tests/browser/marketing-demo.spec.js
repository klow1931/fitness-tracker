const { test, expect } = require('playwright/test');

const app = 'https://klow1931.github.io/fitness-tracker/';

test('marketing demo explains a sample set without reading or writing a real workout', async ({ page, context, baseURL }) => {
  const site = new URL('/marketing/index.html', baseURL);
  const external = [];
  const interactions = [];
  const errors = [];
  await page.addInitScript(() => {
    window.demoStorageAccess = [];
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (...args) {
        window.demoStorageAccess.push(method);
        return original.apply(this, args);
      };
    }
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === site.origin) return route.continue();
    external.push(url.href);
    if (url.href === app) return route.fulfill({ contentType: 'text/html', body: '<main><h1>Workout app destination</h1></main>' });
    await route.abort();
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(site.href);
  await page.waitForLoadState('load');
  page.on('request', request => interactions.push(request.url()));
  await page.evaluate(() => { document.documentElement.style.fontSize = '20px'; });

  await expect(page.getByRole('link', { name: 'Try Loadnote', exact: true })).toHaveAttribute('href', app);
  await expect(page.getByRole('link', { name: 'App privacy' })).toHaveAttribute('href', app + 'privacy.html');
  await expect(page.getByRole('link', { name: 'Support' })).toHaveAttribute('href', app + 'support.html');
  await page.getByRole('link', { name: 'Try the 30-second demo' }).click();
  await expect(page).toHaveURL(site.href + '#sample-effort');
  await expect(page.locator('#demo-result')).toBeHidden();

  const effort = page.getByRole('radio', { name: /8\/10/ });
  await expect(effort).toBeChecked();
  await expect(page.locator('#demo-fallback')).toBeHidden();
  await effort.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: /9\/10/ })).toBeChecked();
  const submit = page.getByRole('button', { name: 'Log the sample set' });
  await submit.focus();
  await page.keyboard.press('Enter');
  const title = page.getByRole('heading', { name: 'Review the next load before increasing' });
  await expect(title).toBeVisible();
  await expect(title).toBeFocused();
  await expect(page.locator('#result-evidence')).toContainText('185 lb × 5 at 9/10 effort');

  await page.getByRole('radio', { name: /7\/10/ }).check();
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Keep the planned 185 lb' })).toBeFocused();
  await expect(page.locator('#result-reason')).toContainText('One easier set is not enough');
  expect(await page.evaluate(() => ({
    noOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
    storage: [localStorage.length, sessionStorage.length, document.cookie],
    storageCalls: window.demoStorageAccess,
  }))).toEqual({ noOverflow: true, storage: [0, 0, ''], storageCalls: [] });
  await effort.check();
  await submit.click();
  await expect(page.locator('#result-reason')).toContainText('at the target effort');
  expect(external).toEqual([]);
  expect(interactions).toEqual([]);
  expect(errors).toEqual([]);

  await page.getByRole('link', { name: 'Open the workout app' }).click();
  await expect(page).toHaveURL(app);
  expect(external).toEqual([app]);
});

test.describe('without script', () => {
  test.use({ javaScriptEnabled: false });
  test('demo degrades to a working app link', async ({ page }) => {
    await page.goto('/marketing/index.html');
    await expect(page.locator('#demo-fallback')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log the sample set' })).toBeDisabled();
    await expect(page.getByRole('link', { name: 'Try Loadnote', exact: true })).toHaveAttribute('href', app);
  });
});
