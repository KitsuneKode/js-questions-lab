import { isPublishedQuestionId } from '@/lib/agent/question-ids';
import { DEFAULT_LOCALE, isValidLocale, type LocaleCode } from '@/lib/i18n/config';

export type MarkdownClassification =
  | { type: 'home'; locale: LocaleCode }
  | { type: 'questions-index'; locale: LocaleCode }
  | { type: 'question'; locale: LocaleCode; id: number }
  | { type: 'known-html-only' }
  | { type: 'unknown' };

const STATIC_SITE_PAGES = new Set(['contact', 'credits', 'release-notes']);
const APP_PAGES = new Set(['dashboard', 'leaderboard', 'progress', 'paths', 'review']);
const AUTH_PAGES = new Set(['sign-in', 'sign-up']);

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export function markdownSourcePathname(pathname: string): string | null {
  if (pathname === '/index.md') return '/';
  if (pathname.endsWith('/index.md')) {
    return pathname.slice(0, -'/index.md'.length) || '/';
  }
  if (pathname.endsWith('.md')) {
    return pathname.slice(0, -'.md'.length) || '/';
  }
  return null;
}

export function markdownPathForClassification(
  classification: Exclude<MarkdownClassification, { type: 'known-html-only' | 'unknown' }>,
): string {
  switch (classification.type) {
    case 'home':
      return `/api/markdown/home/${classification.locale}`;
    case 'questions-index':
      return `/api/markdown/questions/${classification.locale}`;
    case 'question':
      return `/api/markdown/questions/${classification.locale}/${classification.id}`;
  }
}

export function classifyPathname(pathname: string): MarkdownClassification {
  const normalized = normalizePathname(pathname);
  if (normalized === '/') return { type: 'home', locale: DEFAULT_LOCALE };

  const [maybeLocale, ...segments] = normalized.split('/').filter(Boolean);
  if (!maybeLocale || !isValidLocale(maybeLocale)) return { type: 'unknown' };
  const locale = maybeLocale as LocaleCode;

  if (segments.length === 0) return { type: 'home', locale };

  const [section, second, ...rest] = segments;

  if (section === 'questions') {
    if (!second) return { type: 'questions-index', locale };
    if (rest.length === 0) {
      const id = Number.parseInt(second, 10);
      if (Number.isFinite(id) && isPublishedQuestionId(id)) {
        return { type: 'question', locale, id };
      }
    }
    return { type: 'unknown' };
  }

  if (AUTH_PAGES.has(section ?? '')) return { type: 'known-html-only' };
  if (
    segments.length === 1 &&
    (STATIC_SITE_PAGES.has(section ?? '') || APP_PAGES.has(section ?? ''))
  ) {
    return { type: 'known-html-only' };
  }

  return { type: 'unknown' };
}

export function isUnprefixedKnownPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  const segments = normalized.split('/').filter(Boolean);
  if (segments.length === 0) return true;

  const [section, second, ...rest] = segments;
  if (section === 'questions') {
    if (!second) return true;
    if (rest.length > 0) return false;
    const id = Number.parseInt(second, 10);
    return Number.isFinite(id) && isPublishedQuestionId(id);
  }

  if (AUTH_PAGES.has(section ?? '')) return true;
  return (
    segments.length === 1 && (STATIC_SITE_PAGES.has(section ?? '') || APP_PAGES.has(section ?? ''))
  );
}

export function supportsMarkdownRepresentation(
  classification: MarkdownClassification,
): classification is Exclude<MarkdownClassification, { type: 'known-html-only' }> {
  return classification.type !== 'known-html-only';
}
