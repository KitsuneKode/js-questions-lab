import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { LiteSiteShell } from '@/app/provider';
import { clientMessages } from '@/lib/i18n/client-messages';
import { getAppVersion } from '@/lib/releases/loaders';

export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const messages = clientMessages(await getMessages(), 'site');
  return (
    <NextIntlClientProvider messages={messages}>
      <LiteSiteShell appVersion={getAppVersion()}>{children}</LiteSiteShell>
    </NextIntlClientProvider>
  );
}
