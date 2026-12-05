import { buildQuestionsIndexMarkdown, createMarkdownResponse } from '@/lib/agent/markdown';
import { isValidLocale, SUPPORTED_LOCALES } from '@/lib/i18n/config';

export const dynamic = 'force-static';
export const dynamicParams = false;

interface RouteParams {
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    return createMarkdownResponse(
      '# Not found\n\nThe requested Markdown representation does not exist.\n',
      {
        status: 404,
        cacheControl: 'no-store',
      },
    );
  }

  return createMarkdownResponse(buildQuestionsIndexMarkdown(locale));
}
