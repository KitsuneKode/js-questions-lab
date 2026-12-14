import { useEffect, useState } from 'react';

type SearchText = Record<number, string>;

const requests = new Map<string, Promise<SearchText>>();

function loadSearchText(locale: string) {
  const cached = requests.get(locale);
  if (cached) return cached;

  const request = fetch(`/api/question-search/${encodeURIComponent(locale)}`)
    .then(async (response) => {
      if (!response.ok) throw new Error('Unable to load question search');
      const data = await response.json();
      if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data) ||
        !Object.values(data).every((value) => typeof value === 'string')
      ) {
        throw new Error('Invalid question search response');
      }
      return data as SearchText;
    })
    .catch((error) => {
      requests.delete(locale);
      throw error;
    });
  requests.set(locale, request);
  return request;
}

export function useQuestionSearch(locale: string, enabled: boolean) {
  const [result, setResult] = useState<{ locale: string; text: SearchText | null }>();
  const text = result?.locale === locale ? result.text : undefined;
  useEffect(() => {
    if (!enabled || text !== undefined) return;
    let active = true;
    loadSearchText(locale).then(
      (text) => {
        if (active) setResult({ locale, text });
      },
      () => {
        if (active) setResult({ locale, text: null });
      },
    );
    return () => {
      active = false;
    };
  }, [locale, enabled, text]);

  return { text, retry: () => setResult(undefined) };
}
