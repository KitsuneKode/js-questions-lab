import { getQuestionDiscoveryIndex } from '@/lib/content/loaders';
import { isValidLocale, SUPPORTED_LOCALES } from '@/lib/i18n/config';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isValidLocale(locale)) return new Response(null, { status: 404 });

  const entries = getQuestionDiscoveryIndex(locale).map(({ id, searchText }) => [id, searchText]);
  return Response.json(Object.fromEntries(entries), {
    headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' },
  });
}
