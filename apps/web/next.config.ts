import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

import { assertClerkKeySafeForEnvironment } from './lib/auth/clerk-key';
import { assertCurrentDomains } from './lib/auth/deployment-domains';

if (process.env.VERCEL_ENV === 'production') {
  assertClerkKeySafeForEnvironment(
    'production',
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    'false',
  );
}

assertCurrentDomains(
  process.env.NEXT_PUBLIC_SITE_URL,
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
);

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const nextConfig: NextConfig = {
  // Enable gzip/Brotli compression for better performance and SEO
  compress: true,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "worker-src 'self' blob: https://cdn.jsdelivr.net",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/',
        destination: '/en',
        permanent: true,
      },
      {
        source: '/:locale/about',
        destination: '/:locale/credits',
        permanent: true,
      },
    ];
  },
  experimental: {
    viewTransition: true,
  },
};

export default withNextIntl(nextConfig);
