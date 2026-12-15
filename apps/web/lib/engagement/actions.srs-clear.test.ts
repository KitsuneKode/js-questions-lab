import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.fn();
const userFrom = vi.fn();
const writerFrom = vi.fn();
const revalidateLeaderboardCaches = vi.fn();

vi.mock('@clerk/nextjs/server', () => ({
  auth: () => auth(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: () => ({ from: userFrom }),
}));

vi.mock('@/lib/supabase/service-role', () => ({
  createServiceRoleSupabaseClient: () => ({ from: writerFrom }),
}));

vi.mock('@/lib/engagement/leaderboard-cache', () => ({
  revalidateLeaderboardCaches: () => revalidateLeaderboardCaches(),
}));

vi.mock('@/lib/content/loaders', () => ({
  getQuestionById: vi.fn(),
}));

import * as actions from '@/lib/engagement/actions';

function selectChain(data: unknown) {
  return {
    select: () => ({
      eq: () => ({
        order: async () => ({ data, error: null }),
      }),
    }),
  };
}

const progressWrite = vi.fn();
const eventWrite = vi.fn();

function row(question_id: number, nextReviewDate = '2023-01-01T00:00:00Z') {
  return {
    question_id,
    attempts: [{ status: 'correct', attemptedAt: new Date().toISOString() }],
    srs_data: { repetition: 1, interval: 1, easeFactor: 2.5, nextReviewDate },
  };
}

function progress(rows: ReturnType<typeof row>[]) {
  userFrom.mockReturnValue({
    select: () => ({ eq: async () => ({ data: rows, error: null }) }),
    upsert: progressWrite,
  });
}

describe('review queue grading', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    progressWrite.mockResolvedValue({ error: null });
    eventWrite.mockResolvedValue({ error: null });
    progress([row(12)]);
    auth.mockResolvedValue({ userId: 'user_1' });
  });

  it('does not export a generic XP injector', () => {
    expect('appendXPEvents' in actions).toBe(false);
    expect('awardSrsClearBonus' in actions).toBe(false);
  });

  it('does not award a bonus with another due item or a future review', async () => {
    progress([row(12), row(13)]);
    await actions.applyServerSelfGrade(12, 'good');
    progress([row(12, '2099-01-01T00:00:00Z')]);
    await actions.applyServerSelfGrade(12, 'good');
    expect(writerFrom).not.toHaveBeenCalled();
  });

  it('skips XP when saving the grade fails', async () => {
    progressWrite.mockResolvedValue({ error: new Error('write failed') });
    await expect(actions.applyServerSelfGrade(12, 'good')).rejects.toThrow('write failed');
    expect(writerFrom).not.toHaveBeenCalled();
  });

  it('rebuilds totals from persisted events so duplicate same-day awards cannot inflate XP', async () => {
    const persisted = [
      {
        question_id: 12,
        event_type: 'srs_clear',
        xp_delta: 25,
        created_at: '2026-09-10T00:00:00.000Z',
      },
    ];

    let totalsPayload: { total_xp?: number } | undefined;
    writerFrom.mockImplementation((table: string) => {
      if (table === 'xp_events') {
        return {
          upsert: eventWrite,
          ...selectChain(persisted),
        };
      }
      if (table === 'user_xp_totals') {
        return {
          upsert: async (row: { total_xp: number }) => {
            totalsPayload = row;
            return { error: null };
          },
        };
      }
      throw new Error(`unexpected writer table ${table}`);
    });

    const next = await actions.applyServerSelfGrade(12, 'good');

    expect(next?.xpState?.totalXP).toBe(25);
    expect(next?.progressItem.questionId).toBe(12);
    expect(eventWrite).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          submission_id: `srs-clear:${next?.progressItem.updatedAt.slice(0, 10)}`,
          user_id: 'user_1',
          xp_delta: 25,
        }),
      ],
      { onConflict: 'user_id,submission_id,event_index', ignoreDuplicates: true },
    );
    expect(totalsPayload?.total_xp).toBe(25);
    expect(revalidateLeaderboardCaches).toHaveBeenCalled();
  });

  it('returns null when signed out', async () => {
    auth.mockResolvedValue({ userId: null });
    await expect(actions.applyServerSelfGrade(12, 'good')).resolves.toBeNull();
    expect(writerFrom).not.toHaveBeenCalled();
  });
});
