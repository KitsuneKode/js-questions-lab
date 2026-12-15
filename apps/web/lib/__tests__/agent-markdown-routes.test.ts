import { describe, expect, it } from 'vitest';
import { GET as getHomeMarkdown } from '@/app/api/markdown/home/[locale]/route';
import { GET as getQuestionMarkdown } from '@/app/api/markdown/questions/[locale]/[id]/route';
import { GET as getQuestionsMarkdown } from '@/app/api/markdown/questions/[locale]/route';

const request = new Request('https://jsquestionslab.kitsunekode.in/test');

describe('Markdown route handlers', () => {
  it('serves homepage Markdown', async () => {
    const response = await getHomeMarkdown(request, { params: Promise.resolve({ locale: 'en' }) });

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(response.headers.get('Vary')).toBe('Accept');
    await expect(response.text()).resolves.toContain('## When to use this');
  });

  it('serves question index Markdown', async () => {
    const response = await getQuestionsMarkdown(request, {
      params: Promise.resolve({ locale: 'en' }),
    });

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toContain('[Question 1:');
  });

  it('serves a question Markdown representation', async () => {
    const response = await getQuestionMarkdown(request, {
      params: Promise.resolve({ locale: 'en', id: '1' }),
    });

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toContain('## Correct answer');
  });
});
