export function isValidClerkKey(key?: string): boolean {
  return (
    !!key &&
    key.startsWith('pk_') &&
    !key.includes('REPLACE') &&
    !key.toLowerCase().includes('placeholder')
  );
}

export function assertCurrentDomains(siteUrl?: string, publishableKey?: string) {
  const retired = /(^|\.)kitsunelabs\.xyz\.?$/i;
  if (siteUrl && retired.test(new URL(siteUrl).hostname)) {
    throw new Error('NEXT_PUBLIC_SITE_URL points at the retired domain. Update the site URL.');
  }
  if (!isValidClerkKey(publishableKey)) return;

  const encoded = publishableKey?.replace(/^pk_(live|test)_/, '') ?? '';
  const host = Buffer.from(encoded, 'base64').toString('utf8').replace(/\$$/, '');
  if (retired.test(host)) {
    throw new Error(
      'Clerk still uses the retired domain. Migrate the production instance and update NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY before deploying.',
    );
  }
}
