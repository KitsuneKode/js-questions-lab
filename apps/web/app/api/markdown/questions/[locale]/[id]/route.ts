import { buildQuestionMarkdown, createMarkdownResponse } from '@/lib/agent/markdown';
import { getQuestions } from '@/lib/content/loaders';
import { DEFAULT_LOCALE, isValidLocale, SUPPORTED_LOCALES } from '@/lib/i18n/config';

export const dynamic = 'force-static';
export const dynamicParams = false;

interface RouteParams {
  params: Promise<{ locale: string; id: string }>;
}

export function generateStaticParams() {
  return SUPPORTED_LOCALES.flatMap((locale) =>
    getQuestions(DEFAULT_LOCALE).map((question) => ({ locale, id: String(question.id) })),
  );
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { locale, id: rawId } = await params;
  const id = Number.parseInt(rawId, 10);
  const markdown =
    isValidLocale(locale) && Number.isFinite(id) ? buildQuestionMarkdown(locale, id) : null;

  if (!markdown) {
    return createMarkdownResponse(
      '# Not found\n\nThe requested question Markdown representation does not exist.\n',
      {
        status: 404,
        cacheControl: 'no-store',
      },
    );
  }

  return createMarkdownResponse(markdown);
}
