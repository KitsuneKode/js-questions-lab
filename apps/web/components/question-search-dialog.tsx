'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import type { NavigationQuestion } from '@/lib/content/navigation-index';
import type { useQuestionSearch } from '@/lib/content/use-question-search';

interface QuestionSearchDialogProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  inputValue: string;
  setInputValue: (query: string) => void;
  allQuestions: NavigationQuestion[];
  searchIndex: ReturnType<typeof useQuestionSearch>;
  onSelect: (id: number) => void;
}

export default function QuestionSearchDialog({
  open,
  setOpen,
  inputValue,
  setInputValue,
  allQuestions,
  searchIndex,
  onSelect,
}: QuestionSearchDialogProps) {
  const t = useTranslations('questions.filters');
  const tCommon = useTranslations('common');
  const { text, retry } = searchIndex;
  const query = inputValue.trim().toLowerCase();
  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title={t('search')}
      description={t('searchPlaceholder')}
    >
      <Command
        shouldFilter={false}
        className="flex h-full flex-col overflow-hidden rounded-xl border border-border-subtle bg-popover shadow-2xl"
      >
        <CommandInput
          placeholder={t('searchPlaceholder')}
          value={inputValue}
          onValueChange={setInputValue}
        />
        <CommandList className="h-[400px]">
          {text === null ? (
            <Button onClick={retry}>{tCommon('retry')}</Button>
          ) : text === undefined ? (
            <CommandEmpty>{tCommon('loading')}</CommandEmpty>
          ) : (
            <>
              <CommandEmpty>{t('noResults')}</CommandEmpty>
              <CommandGroup heading={t('groupQuestions')}>
                {allQuestions
                  .filter((q) => text[q.id]?.includes(query) || q.id === Number(query))
                  .slice(0, 10)
                  .map((q) => (
                    <CommandItem
                      key={q.id}
                      onSelect={() => {
                        setOpen(false);
                        onSelect(q.id);
                      }}
                      className="flex cursor-pointer items-center justify-between py-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[10px] text-tertiary">#{q.id}</span>
                        <span className="text-sm font-medium text-foreground">{q.title}</span>
                      </div>
                      <div className="flex gap-2">
                        {q.tags.slice(0, 2).map((t) => (
                          <span
                            key={t}
                            className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-tertiary"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </CommandItem>
                  ))}
              </CommandGroup>
            </>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
