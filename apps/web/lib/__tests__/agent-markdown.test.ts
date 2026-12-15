import { describe, expect, it } from 'vitest';
import {
  buildHomeMarkdown,
  buildQuestionMarkdown,
  buildQuestionsIndexMarkdown,
  createMarkdownResponse,
} from '@/lib/agent/markdown';
import { buildAgentNotFoundMarkdown } from '@/lib/agent/not-found-markdown';

describe('agent Markdown builders', () => {
  it('builds a substantive homepage Markdown representation', () => {
    const markdown = buildHomeMarkdown('en');

    expect(markdown).toContain('# JS Questions Lab — JavaScript Interview Practice');
    expect(markdown).toContain('## When to use this');
    expect(markdown).toContain('Practice JavaScript interview questions');
    expect(markdown).toContain(
      '[llms.txt agent instructions](https://jsquestionslab.kitsunekode.in/llms.txt)',
    );
    expect(markdown).toContain('](https://jsquestionslab.kitsunekode.in/en/questions/1)');
    expect(markdown.length).toBeGreaterThan(500);
  });

  it('builds a question index with links to every question', () => {
    const markdown = buildQuestionsIndexMarkdown('en');

    expect(markdown).toContain('# Question Library | JS Questions Lab');
    expect(markdown).toContain('[Question 1:');
    expect(markdown).toContain('[Question 155:');
    expect(markdown).toContain('https://jsquestionslab.kitsunekode.in/en/questions/155');
  });

  it('builds a complete question Markdown representation', () => {
    const markdown = buildQuestionMarkdown('en', 1);

    expect(markdown).not.toBeNull();
    expect(markdown).toContain('# Question 1:');
    expect(markdown).toContain('## Correct answer\n\nD.');
    expect(markdown).toContain('temporal dead zone');
    expect(markdown).toContain('https://jsquestionslab.kitsunekode.in/en/questions/1');
  });

  it('returns null for a missing question', () => {
    expect(buildQuestionMarkdown('en', 999999)).toBeNull();
  });

  it('builds an explanatory Markdown 404 body with agent links', () => {
    const markdown = buildAgentNotFoundMarkdown(
      '/missing',
      'https://jsquestionslab.kitsunekode.in',
    );

    expect(markdown.length).toBeGreaterThan(20);
    expect(markdown).toContain('does not exist');
    expect(markdown).toContain('/llms.txt');
    expect(markdown).toContain('/sitemap.xml');
  });
});

describe('createMarkdownResponse', () => {
  it('returns Markdown content type with Vary Accept', async () => {
    const response = createMarkdownResponse('# Hello\n');

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(response.headers.get('Vary')).toBe('Accept');
    expect(response.headers.get('Link')).toContain('rel="describedby"');
    await expect(response.text()).resolves.toBe('# Hello\n');
  });
});
