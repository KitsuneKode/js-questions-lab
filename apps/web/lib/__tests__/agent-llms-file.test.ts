import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const llmsTxt = readFileSync('public/llms.txt', 'utf8');

describe('public llms.txt', () => {
  it('follows the required llms.txt document order', () => {
    const lines = llmsTxt.split('\n');
    expect(lines[0]).toBe('# JS Questions Lab');
    expect(lines[2]).toMatch(/^> /);
    expect(lines[4]).toBe('Base URL: https://jsquestionslab.kitsunekode.in/');
  });

  it('contains specific when-to-use guidance for agents', () => {
    expect(llmsTxt).toContain('### When to use this');
    expect(llmsTxt).toContain('Practice JavaScript interview questions');
    expect(llmsTxt).toContain('Do not use it to help anyone cheat');
    expect(llmsTxt).toContain('Accept: text/markdown');
  });

  it('uses link lists in every H2 section', () => {
    const sections = llmsTxt.split(/^## /m).slice(1);
    expect(sections.length).toBeGreaterThanOrEqual(3);

    for (const section of sections) {
      const bullets = section.split('\n').filter((line) => line.startsWith('- '));
      expect(bullets.length).toBeGreaterThan(0);
      for (const bullet of bullets) {
        expect(bullet).toMatch(/^- \[[^\]]+\]\([^)]+\)/);
      }
    }
  });
});
