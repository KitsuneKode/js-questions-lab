import { describe, expect, it } from 'vitest';
import { assertClerkKeySafeForEnvironment } from '@/lib/auth/clerk-key';
import { assertCurrentDomains } from '@/lib/auth/deployment-domains';
import { siteConfig } from '@/lib/site-config';

function publishableKey(host: string) {
  return `pk_live_${Buffer.from(`${host}$`).toString('base64')}`;
}

describe('deployment domains', () => {
  it('rejects placeholder credentials for production deployments', () => {
    expect(() =>
      assertClerkKeySafeForEnvironment('production', 'pk_test_placeholder', 'false'),
    ).toThrow(/NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY/);
  });
  it('rejects a retired frontend API even with a current canonical URL', () => {
    expect(() =>
      assertCurrentDomains(siteConfig.url, publishableKey('clerk.jsquestionslab.kitsunelabs.xyz')),
    ).toThrow(/Clerk/);
  });
  it('rejects the retired site domain', () => {
    expect(() => assertCurrentDomains('https://jsquestionslab.kitsunelabs.xyz/')).toThrow(
      /SITE_URL/,
    );
  });
  it('allows the new domain and guest builds', () => {
    expect(() =>
      assertCurrentDomains(siteConfig.url, publishableKey('clerk.jsquestionslab.kitsunekode.in')),
    ).not.toThrow();
    expect(() =>
      assertCurrentDomains('http://localhost:3000', 'pk_test_placeholder'),
    ).not.toThrow();
  });
});
