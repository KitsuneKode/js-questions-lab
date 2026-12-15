import { IconChevronRight as ChevronRight } from '@tabler/icons-react';
import { IntentPrefetchLink } from '@/components/intent-prefetch-link';
import { cn } from '@/lib/utils';

interface BreadcrumbItem {
  label: string;
  href: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={cn('flex items-center gap-2 text-sm text-muted-foreground', className)}
    >
      <ol className="flex items-center gap-2">
        {items.map((item, index) => (
          <li key={item.href} className="flex items-center gap-2">
            {index > 0 && <ChevronRight className="h-4 w-4 flex-shrink-0" aria-hidden="true" />}
            {index === items.length - 1 ? (
              <span className="font-medium text-foreground" aria-current="page">
                {item.label}
              </span>
            ) : (
              <IntentPrefetchLink
                href={item.href}
                className="hover:text-foreground transition-colors"
              >
                {item.label}
              </IntentPrefetchLink>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
