'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const INTENT_PREFETCH_DELAY_MS = 80;

type IntentPrefetchLinkProps = Omit<
  React.ComponentPropsWithoutRef<typeof Link>,
  'href' | 'prefetch'
> & {
  href: string;
};

export function IntentPrefetchLink({
  href,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  ...props
}: IntentPrefetchLinkProps) {
  const router = useRouter();
  const [intent, setIntent] = useState<string | null>(null);
  const lastPrefetch = useRef<string | null>(null);

  useEffect(() => {
    if (intent !== href || lastPrefetch.current === href) return;
    const timer = window.setTimeout(() => {
      lastPrefetch.current = href;
      router.prefetch(href);
    }, INTENT_PREFETCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [href, intent, router]);

  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        setIntent(href);
      }}
      onMouseLeave={(event) => {
        onMouseLeave?.(event);
        setIntent(null);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        setIntent(href);
      }}
      onBlur={(event) => {
        onBlur?.(event);
        setIntent(null);
      }}
    />
  );
}
