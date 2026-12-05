import { describe, expect, it } from 'vitest';
import {
  classifyPathname,
  isUnprefixedKnownPath,
  markdownPathForClassification,
  markdownSourcePathname,
  supportsMarkdownRepresentation,
} from '@/lib/agent/paths';

describe('classifyPathname', () => {
  it.each([
    ['/', { type: 'home', locale: 'en' }],
    ['/en', { type: 'home', locale: 'en' }],
    ['/en/', { type: 'home', locale: 'en' }],
    ['/pt-BR', { type: 'home', locale: 'pt-BR' }],
    ['/en/questions', { type: 'questions-index', locale: 'en' }],
    ['/en/questions/1', { type: 'question', locale: 'en', id: 1 }],
    ['/ja/questions/155', { type: 'question', locale: 'ja', id: 155 }],
    ['/en/contact', { type: 'known-html-only' }],
    ['/en/dashboard', { type: 'known-html-only' }],
    ['/en/sign-in/factor-one', { type: 'known-html-only' }],
    ['/en/questions/999999', { type: 'unknown' }],
    ['/en/questions/1/extra', { type: 'unknown' }],
    ['/xx', { type: 'unknown' }],
    ['/__ora-404-probe-yxafggel', { type: 'unknown' }],
  ])('classifies %s', (pathname, expected) => {
    expect(classifyPathname(pathname)).toEqual(expected);
  });

  it('marks content pages and unknown 404s as markdown-capable', () => {
    expect(supportsMarkdownRepresentation(classifyPathname('/en'))).toBe(true);
    expect(supportsMarkdownRepresentation(classifyPathname('/en/questions/1'))).toBe(true);
    expect(supportsMarkdownRepresentation(classifyPathname('/nope'))).toBe(true);
    expect(supportsMarkdownRepresentation(classifyPathname('/en/contact'))).toBe(false);
  });
});

describe('markdownSourcePathname', () => {
  it.each([
    ['/en.md', '/en'],
    ['/en/questions.md', '/en/questions'],
    ['/en/questions/1.md', '/en/questions/1'],
    ['/en/index.md', '/en'],
    ['/index.md', '/'],
    ['/en', null],
  ])('maps %s to %s', (pathname, expected) => {
    expect(markdownSourcePathname(pathname)).toBe(expected);
  });
});

describe('markdownPathForClassification', () => {
  it('builds internal markdown route paths', () => {
    expect(markdownPathForClassification({ type: 'home', locale: 'en' })).toBe(
      '/api/markdown/home/en',
    );
    expect(markdownPathForClassification({ type: 'questions-index', locale: 'fr' })).toBe(
      '/api/markdown/questions/fr',
    );
    expect(markdownPathForClassification({ type: 'question', locale: 'en', id: 42 })).toBe(
      '/api/markdown/questions/en/42',
    );
  });
});

describe('isUnprefixedKnownPath', () => {
  it.each([
    ['/', true],
    ['/questions', true],
    ['/questions/1', true],
    ['/contact', true],
    ['/dashboard', true],
    ['/questions/999999', false],
    ['/definitely-not-a-page', false],
  ])('returns %s => %s', (pathname, expected) => {
    expect(isUnprefixedKnownPath(pathname)).toBe(expected);
  });
});
