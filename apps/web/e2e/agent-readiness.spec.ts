import { expect, test } from '@playwright/test';

test.describe('agent readiness', () => {
  test('serves Markdown for the homepage through content negotiation', async ({ request }) => {
    const response = await request.get('/en', {
      headers: { Accept: 'text/markdown' },
    });

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/markdown');
    expect(response.headers().vary).toContain('Accept');
    const body = await response.text();
    expect(body).toContain('# JS Questions Lab — JavaScript Interview Practice');
    expect(body).toContain('## When to use this');
  });

  test('keeps serving HTML for HTML clients', async ({ request }) => {
    const response = await request.get('/en', {
      headers: { Accept: 'text/html' },
    });

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
    expect(await response.text()).toContain('<h1');
  });

  test('honors Accept q-values and returns 406 when no representation matches', async ({
    request,
  }) => {
    const htmlFirst = await request.get('/en', {
      headers: { Accept: 'text/html, text/markdown' },
    });
    expect(htmlFirst.headers()['content-type']).toContain('text/html');

    const markdownFirst = await request.get('/en', {
      headers: { Accept: 'text/markdown, text/html, */*' },
    });
    expect(markdownFirst.headers()['content-type']).toContain('text/markdown');

    const unacceptable = await request.get('/en', {
      headers: { Accept: 'application/pdf' },
    });
    expect(unacceptable.status()).toBe(406);
    expect(unacceptable.headers().vary).toContain('Accept');
  });

  test('serves Markdown 404s for missing paths', async ({ request }) => {
    const response = await request.get('/__missing-agent-probe', {
      headers: { Accept: 'text/markdown' },
      maxRedirects: 0,
    });

    expect(response.status()).toBe(404);
    expect(response.headers()['content-type']).toContain('text/markdown');
    const body = await response.text();
    expect(body.length).toBeGreaterThan(20);
    expect(body).toContain('/llms.txt');
  });

  test('serves advertised .md alternates without requiring Accept negotiation', async ({
    request,
  }) => {
    for (const path of ['/en.md', '/en/questions.md', '/en/questions/1.md']) {
      const response = await request.get(path, {
        headers: { Accept: 'text/html' },
      });
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/markdown');
    }
  });

  test('keeps machine-readable files at their root URLs', async ({ request }) => {
    for (const path of ['/llms.txt', '/llms-full.txt', '/api/questions']) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(200);
    }
  });

  test('homepage raw HTML starts with an H1 before deeper headings', async ({ request }) => {
    const response = await request.get('/en', {
      headers: { Accept: 'text/html' },
    });
    const html = await response.text();
    const firstH1 = html.indexOf('<h1');
    const firstH2 = html.indexOf('<h2');

    expect(firstH1).toBeGreaterThan(-1);
    expect(firstH2).toBeGreaterThan(-1);
    expect(firstH1).toBeLessThan(firstH2);

    const withoutScripts = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '');
    const text = withoutScripts
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    expect(html).toContain('<noscript>');
    expect(text.length).toBeGreaterThan(500);
    expect(text.length / withoutScripts.length).toBeGreaterThan(0.05);
  });
});
