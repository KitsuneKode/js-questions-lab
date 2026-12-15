import { describe, expect, it } from 'vitest';
import { clientMessages } from '@/lib/i18n/client-messages';
import { SUPPORTED_LOCALES } from '@/lib/i18n/config';

describe('client translation payloads', () => {
  it.each(SUPPORTED_LOCALES)('limits %s messages to the active shell', async (locale) => {
    const messages = (await import(`../../messages/${locale}.json`)).default;
    const app = clientMessages(messages, 'app');
    const site = clientMessages(messages, 'site');
    for (const shell of [app, site]) {
      expect(Object.values(shell)).not.toContain(undefined);
      expect(shell.nav).toEqual(messages.nav);
      expect(shell.questions).toEqual(messages.questions);
      expect(shell).not.toHaveProperty('meta');
      expect(shell).not.toHaveProperty('credits');
    }
    expect(app.ide).toEqual(messages.ide);
    expect(app.ide).toMatchObject({
      previousGrade: expect.stringContaining('{grade}'),
      reviewGradeHint: expect.any(String),
      tryAgain: expect.any(String),
    });
    expect(app.dashboard).toMatchObject({
      xpLevelRequirement: expect.stringContaining('{count}'),
      xpLevelMax: expect.any(String),
      dailyReviewTitle: expect.any(String),
      dailyReviewEmpty: expect.any(String),
      dailyReviewCta: expect.any(String),
      browseAll: expect.any(String),
    });
    expect(app).not.toHaveProperty('landing');
    expect(site.landing).toEqual(messages.landing);
    expect(site).not.toHaveProperty('ide');
  });
});
