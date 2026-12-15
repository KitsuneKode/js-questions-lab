import { expect, test } from '@playwright/test';

test('question HTML omits the full discovery index', async ({ request }) => {
  const response = await request.get('/en/questions/1');
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain('questionIndex');
  expect(html).not.toContain('searchText');
  // Only the three related cards need code previews. Navigation uses compact rows.
  expect(html.match(/previewCode/g) ?? []).toHaveLength(3);
});

test('the library serves previews without the full search index', async ({ request }) => {
  const response = await request.get('/en/questions');
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain('previewCode');
  expect(html).not.toContain('searchText');
});

test('guest builds keep the dashboard private', async ({ request }) => {
  test.skip(!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.includes('placeholder'));
  const response = await request.get('/en/dashboard', { maxRedirects: 0 });
  expect(response.status()).toBe(404);
});

test('library search opens the matching question and preserves the next result', async ({
  page,
}) => {
  await page.goto('/en/questions?q=promise');
  const result = page.locator('a[href="/en/questions/45?q=promise"]');
  await result.click();
  await expect(page).toHaveURL(/\/en\/questions\/45\?q=promise$/);
  await expect(page.getByTestId('question-source')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Next', exact: true })).toHaveAttribute(
    'href',
    '/en/questions/73?q=promise',
  );
});

test('tracing preserves browser global var behavior in question 82', async ({ page }) => {
  await page.goto('/en/questions/82');
  await page.getByRole('button', { name: /🥑.*😎/ }).click();
  await expect(page.getByTestId('question-terminal')).toContainText(/🥑.*😎/s);
});

test('ordinary navigation avoids the search request until quick search opens', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/question-search/')) requests.push(request.url());
  });
  await page.goto('/en/questions/2');
  await expect(page.getByRole('link', { name: 'Next', exact: true })).toHaveAttribute(
    'href',
    '/en/questions/3',
  );
  expect(requests).toHaveLength(0);
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Type a keyword, concept, or question number...').fill('PrOmIsE');
  await expect(page.getByRole('option').first()).toContainText('#45');
  expect(requests).toHaveLength(1);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/en\/questions\/45$/);
});

test('text and progress filters hold navigation until results arrive', async ({ page }) => {
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/question-search/en', async (route) => {
    await ready;
    await route.continue();
  });
  await page.goto('/en/questions/45?q=promise&status=unanswered', {
    waitUntil: 'domcontentloaded',
  });
  const next = page.getByRole('link', { name: 'Next', exact: true });
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  await expect(next).toHaveCount(0);
  release();
  await expect(next).toHaveAttribute('href', '/en/questions/73?q=promise&status=unanswered');
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/en\/questions\/73\?q=promise&status=unanswered$/);
});

test.describe('static question source', () => {
  test.use({ javaScriptEnabled: false });
  test('shows highlighted JavaScript and escaped HTML without hydration', async ({ page }) => {
    await page.goto('/en/questions/30');
    const snippet = page.getByTestId('question-source');
    await expect(snippet).toBeVisible();
    await expect(snippet.locator('pre code')).toContainText('const foo');
    await expect(snippet.locator('span[style]').first()).toBeVisible();
    await page.goto('/en/questions/31');
    await expect(snippet).toContainText('onclick');
    await expect(snippet.locator('[onclick]')).toHaveCount(0);
  });
});

test('practice, replay and debugger work without the Monaco CDN', async ({ page }) => {
  const urls: string[] = [];
  await page.route('https://cdn.jsdelivr.net/**', (route) => {
    urls.push(route.request().url());
    return route.abort();
  });
  await page.goto('/en/questions/30');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  await expect(page.getByTestId('question-source')).toContainText('const foo');
  await page.getByRole('button', { name: /First.*Third.*Second/ }).click();
  await expect(page.getByTestId('question-terminal')).toContainText(/First.*Third.*Second/s);
  await expect(
    page.locator('.markdown').filter({ hasText: 'function and invoked it first' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Event Loop Replay/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Call Stack', { exact: true }).first()).toBeVisible();
  await dialog.getByRole('button', { name: 'Open Visual Debugger' }).click();
  const debuggerSource = dialog.getByTestId('debugger-source');
  await expect(debuggerSource).toContainText('const foo');
  await dialog.getByTitle('Next step').click();
  await expect(debuggerSource.locator('[aria-current="step"]')).toBeVisible();
  expect(urls.filter((url) => url.includes('monaco'))).toEqual([]);
});

test('library browsing skips search text until the learner opens search', async ({ page }) => {
  let downloads = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/question-search/')) downloads++;
  });
  const response = await page.goto('/en/questions');
  expect(await response?.text()).not.toContain('searchText');
  await expect(page.locator('a[href="/en/questions/2"]').first()).toBeVisible();
  expect(downloads).toBe(0);
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Type a keyword, concept, or question number...').fill('promise');
  await expect(page.getByRole('option').first()).toContainText('#45');
  await expect(page).toHaveURL(/q=promise/);
  await page.keyboard.press('Escape');
  await expect(page.locator('a[href="/en/questions/45?q=promise"]')).toBeVisible();
  expect(downloads).toBe(1);
});

test('library retries a failed lookup without showing unfiltered results', async ({ page }) => {
  let first = true;
  await page.route('**/api/question-search/en', (route) => {
    if (!first) return route.continue();
    first = false;
    return route.fulfill({ status: 503, body: 'unavailable' });
  });
  await page.goto('/en/questions?q=promise');
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await expect(page.locator('a[href="/en/questions/2?q=promise"]')).toHaveCount(0);
  await retry.click();
  await expect(page.locator('a[href="/en/questions/45?q=promise"]')).toBeVisible();
});
