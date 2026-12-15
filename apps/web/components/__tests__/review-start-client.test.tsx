import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QuestionSummary } from '@/lib/content/types';
import messages from '@/messages/en.json';

const analyticsState = vi.hoisted(() => ({
  ready: true,
  reviewQueue: [] as QuestionSummary[],
}));

vi.mock('@/lib/progress/use-analytics', () => ({
  useAnalytics: () => analyticsState,
}));

vi.mock('@/components/intent-prefetch-link', () => ({
  IntentPrefetchLink: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

import { ReviewStartClient } from '@/components/dashboard/review-start-client';

const questions: QuestionSummary[] = [
  {
    id: 1,
    title: 'First question',
    difficulty: 'beginner',
    tags: ['scope'],
    slug: 'first-question',
    locale: 'en',
    runnable: true,
  },
  {
    id: 2,
    title: 'Second question',
    difficulty: 'intermediate',
    tags: ['closures'],
    slug: 'second-question',
    locale: 'en',
    runnable: true,
  },
];

function renderReview() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <ReviewStartClient locale="en" questions={questions} />
    </NextIntlClientProvider>,
  );
}

describe('ReviewStartClient', () => {
  beforeEach(() => {
    analyticsState.ready = true;
    analyticsState.reviewQueue = [];
  });

  it('shows empty state when review queue is empty', () => {
    renderReview();

    expect(screen.getByText(messages.dashboard.dailyReviewTitle)).toBeInTheDocument();
    expect(screen.getByText(messages.dashboard.dailyReviewEmpty)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: messages.dashboard.browseAll })).toHaveAttribute(
      'href',
      '/en/questions',
    );
  });

  it('shows start review CTA when queue has items', () => {
    const first = questions[0];
    const second = questions[1];
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (!first || !second) return;
    analyticsState.reviewQueue = [first, second];

    renderReview();

    expect(
      screen.getByText(messages.dashboard.reviewsDueDesc.replace('{count}', '2')),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: messages.dashboard.dailyReviewCta })).toHaveAttribute(
      'href',
      '/en/questions/1?status=review',
    );
    expect(screen.getByRole('link', { name: /#2 Second question/ })).toHaveAttribute(
      'href',
      '/en/questions/2?status=review',
    );
  });

  it('shows loading state when analytics is not ready', () => {
    analyticsState.ready = false;

    renderReview();

    expect(screen.getByText(messages.dashboard.loading)).toBeInTheDocument();
  });
});
