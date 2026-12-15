import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IntentPrefetchLink } from '@/components/intent-prefetch-link';

const router = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

describe('navigation prefetch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    router.prefetch.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('ignores a brief hover and prefetches a focused link only once', () => {
    render(<IntentPrefetchLink href="/en/questions">Questions</IntentPrefetchLink>);
    const link = screen.getByRole('link');
    fireEvent.mouseEnter(link);
    fireEvent.mouseLeave(link);
    vi.advanceTimersByTime(200);
    expect(router.prefetch).not.toHaveBeenCalled();
    fireEvent.focus(link);
    vi.advanceTimersByTime(200);
    fireEvent.blur(link);
    fireEvent.mouseEnter(link);
    vi.advanceTimersByTime(200);
    expect(router.prefetch.mock.calls).toEqual([['/en/questions']]);
  });

  it('cancels pending navigation when the target changes or unmounts', () => {
    const { rerender, unmount } = render(<IntentPrefetchLink href="/en">Home</IntentPrefetchLink>);
    fireEvent.mouseEnter(screen.getByRole('link'));
    rerender(<IntentPrefetchLink href="/fr">Accueil</IntentPrefetchLink>);
    vi.advanceTimersByTime(200);
    fireEvent.focus(screen.getByRole('link'));
    unmount();
    vi.advanceTimersByTime(200);
    expect(router.prefetch).not.toHaveBeenCalled();
  });
});
