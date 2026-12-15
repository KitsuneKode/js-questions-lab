'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { FilterLoadingOverlay } from '@/components/filter-loading-overlay';
import { FiltersBar } from '@/components/filters-bar';
import { QuestionsResults } from '@/components/questions-results';
import { Button } from '@/components/ui/button';
import { applyServerFilters, parseQuestionScope } from '@/lib/content/query';
import type { QuestionPreview, QuestionsManifest } from '@/lib/content/types';
import { useQuestionSearch } from '@/lib/content/use-question-search';
import { FilterPendingProvider } from '@/lib/filters/filter-pending-context';
import type { LocaleCode } from '@/lib/i18n/config';

const PAGE_SIZE = 18;

interface QuestionsClientWrapperProps {
  allQuestions: QuestionPreview[];
  manifest: QuestionsManifest;
  locale: LocaleCode;
}

export function QuestionsClientWrapper({
  allQuestions,
  manifest,
  locale,
}: QuestionsClientWrapperProps) {
  const searchParams = useSearchParams();

  const scope = useMemo(() => parseQuestionScope(searchParams), [searchParams]);
  const t = useTranslations('common');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchIndex = useQuestionSearch(locale, searchOpen || Boolean(scope.q));
  const { text } = searchIndex;
  const filtered = useMemo(() => {
    if (!scope.q) return applyServerFilters(allQuestions, scope);
    if (!text) return null;
    return applyServerFilters(
      allQuestions.map((item) => ({ ...item, searchText: text[item.id] })),
      scope,
    );
  }, [allQuestions, scope, text]);

  return (
    <FilterPendingProvider>
      <FiltersBar
        tags={manifest.tags}
        selectedTags={scope.tags}
        search={scope.q}
        open={searchOpen}
        setOpen={setSearchOpen}
        searchIndex={searchIndex}
        runnable={scope.runnable ? 'true' : ''}
        status={scope.status}
        difficulties={scope.difficulties}
        allQuestions={allQuestions}
        locale={locale}
      />

      <FilterLoadingOverlay>
        {filtered ? (
          <QuestionsResults
            questions={filtered}
            scope={scope}
            locale={locale}
            pageSize={PAGE_SIZE}
          />
        ) : text === null ? (
          <Button onClick={searchIndex.retry}>{t('retry')}</Button>
        ) : (
          <p role="status">{t('loading')}</p>
        )}
      </FilterLoadingOverlay>
    </FilterPendingProvider>
  );
}
