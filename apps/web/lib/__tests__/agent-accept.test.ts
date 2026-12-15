import { describe, expect, it } from 'vitest';
import { preferredType } from '@/lib/agent/accept';

describe('preferredType', () => {
  it.each([
    ['text/markdown', 'text/markdown'],
    ['text/markdown, text/html;q=0.8', 'text/markdown'],
    ['text/markdown, text/html, */*', 'text/markdown'],
    ['text/markdown, */*', 'text/markdown'],
    ['*/*, text/markdown', 'text/markdown'],
    ['text/*, text/markdown', 'text/markdown'],
    ['*/*, text/html', 'text/html'],
    ['text/html, text/markdown', 'text/html'],
    ['text/markdown, text/html', 'text/markdown'],
    ['text/html;q=1.0, text/markdown;q=0.5', 'text/html'],
    ['text/html', 'text/html'],
    ['text/markdown;q=0, text/html', 'text/html'],
    ['text/html;q=0, */*;q=1', 'text/markdown'],
    ['TEXT/MARKDOWN;Q=1', 'text/markdown'],
  ])('chooses %s as %s', (accept, expected) => {
    expect(preferredType(accept)).toBe(expected);
  });

  it.each([
    ['text/markdown;q=0'],
    ['application/pdf'],
    ['application/json, text/markdown;q=0'],
  ])('returns null when nothing is acceptable: %s', (accept) => {
    expect(preferredType(accept)).toBeNull();
  });

  it('uses HTML as the default for missing or wildcard-only constraints', () => {
    expect(preferredType(null)).toBe('text/html');
    expect(preferredType('')).toBe('text/html');
    expect(preferredType('*/*')).toBe('text/html');
  });

  it('can negotiate an HTML-only resource', () => {
    expect(preferredType('text/html', ['text/html'])).toBe('text/html');
    expect(preferredType('text/markdown', ['text/html'])).toBeNull();
  });
});
