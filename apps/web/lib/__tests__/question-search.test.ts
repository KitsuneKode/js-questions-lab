import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET, generateStaticParams } from '@/app/api/question-search/[locale]/route';
import {
  getQuestionDiscoveryIndex,
  getQuestionPreviews,
  getQuestionSummaries,
  getQuestions,
  getRelatedQuestions,
} from '@/lib/content/loaders';
import { fromNavigationRow, toNavigationRow } from '@/lib/content/navigation-index';
import { applyServerFilters } from '@/lib/content/query';
import { useQuestionSearch } from '@/lib/content/use-question-search';
import { SUPPORTED_LOCALES } from '@/lib/i18n/config';

afterEach(() => vi.unstubAllGlobals());

describe('question detail search', () => {
  it('rejects unknown locale requests', async () => {
    const response = await GET(new Request('https://example.org'), {
      params: Promise.resolve({ locale: 'xx' }),
    });
    expect(response.status).toBe(404);
  });

  it('preserves library matches and locale fallback with a smaller navigation payload', async () => {
    expect(generateStaticParams().map((p) => p.locale)).toEqual(SUPPORTED_LOCALES);
    for (const locale of SUPPORTED_LOCALES) {
      const response = await GET(new Request('https://example.org'), {
        params: Promise.resolve({ locale }),
      });
      const texts = await response.json();
      const original = getQuestionDiscoveryIndex(locale);
      const summaries = getQuestionSummaries(locale);
      const related = getRelatedQuestions(locale, getQuestions(locale)[0]);
      expect(related).toHaveLength(3);
      for (const item of related) {
        expect(item).toEqual(getQuestionPreviews(locale).find((q) => q.id === item.id));
        expect(item).not.toHaveProperty('explanationMarkdown');
        expect(item.previewCode.split('\n').length).toBeLessThanOrEqual(3);
      }
      expect(getQuestionPreviews(locale)).toEqual(
        original.map(({ searchText: _, ...item }) => item),
      );
      expect(JSON.stringify(summaries).length).toBeLessThan(JSON.stringify(original).length / 3);
      expect(texts).toEqual(Object.fromEntries(original.map((q) => [q.id, q.searchText])));
      const rows = summaries.map(toNavigationRow);
      const navigation = rows.map(fromNavigationRow);
      expect(navigation).toEqual(
        summaries.map(({ id, title, tags, difficulty, runnable }) => ({
          id,
          title,
          tags,
          difficulty,
          runnable,
        })),
      );
      expect(JSON.stringify(rows).length).toBeLessThan(JSON.stringify(summaries).length / 2);
      const index = navigation.map((s) => ({ ...s, searchText: texts[s.id] }));
      for (const filters of [{ q: 'promise' }, { q: 'var', tags: ['scope'], runnable: true }]) {
        expect(applyServerFilters(index, filters).map((q) => q.id)).toEqual(
          applyServerFilters(original, filters).map((q) => q.id),
        );
      }
    }
  });

  it('loads on demand, retries failure and shares results only within a locale', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ 1: 'closure' }))
      .mockResolvedValueOnce(Response.json({ 1: 'fermeture' }));
    vi.stubGlobal('fetch', request);
    const { result, rerender } = renderHook(
      ({ locale, enabled }) => useQuestionSearch(locale, enabled),
      { initialProps: { locale: 'en', enabled: false } },
    );
    expect(request).not.toHaveBeenCalled();
    rerender({ locale: 'en', enabled: true });
    await waitFor(() => expect(result.current.text).toBeNull());
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.text?.[1]).toBe('closure'));
    rerender({ locale: 'fr', enabled: true });
    expect(result.current.text).toBeUndefined();
    await waitFor(() => expect(result.current.text?.[1]).toBe('fermeture'));
    rerender({ locale: 'en', enabled: true });
    await waitFor(() => expect(result.current.text?.[1]).toBe('closure'));
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      '/api/question-search/en',
      '/api/question-search/en',
      '/api/question-search/fr',
    ]);
  });
});
