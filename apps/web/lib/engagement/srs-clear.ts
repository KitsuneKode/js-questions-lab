import type { ProgressItem } from '@/lib/progress/storage';

export function clearsDueReviews(items: ProgressItem[], questionId: number, now: number): boolean {
  const due = items.filter((item) => {
    const review = item.srsData?.nextReviewDate;
    return review && Date.parse(review) <= now;
  });
  return due.length === 1 && due[0].questionId === questionId && due[0].attempts.length > 0;
}

export function srsClearSubmissionId(todayIsoDate: string): string {
  return `srs-clear:${todayIsoDate}`;
}
