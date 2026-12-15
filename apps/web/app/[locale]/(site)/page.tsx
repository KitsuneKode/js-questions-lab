import { IconArrowRight } from '@tabler/icons-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Container } from '@/components/container';
import { ContinueLearningShelf } from '@/components/continue-learning-shelf';
import { IntentPrefetchLink } from '@/components/intent-prefetch-link';
import { ReactBentoSection } from '@/components/landing/react-bento-section';
import { LandingHero } from '@/components/landing-hero';
import { LandingSections } from '@/components/landing-sections';
import { QuestionCard } from '@/components/question-card';
import { getManifest, getQuestionPreviews, getQuestionSummaries } from '@/lib/content/loaders';
import type { LocaleCode } from '@/lib/i18n/config';
import { getAlternateLanguages, getCanonicalUrl } from '@/lib/seo/config';
import { siteConfig } from '@/lib/site-config';

export const dynamic = 'force-static';

interface HomePageProps {
  params: Promise<{ locale: LocaleCode }>;
}

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  const canonicalUrl = getCanonicalUrl(locale);
  const alternateLanguages = getAlternateLanguages();

  return {
    title: t('title'),
    description: t('description'),
    alternates: {
      canonical: canonicalUrl,
      languages: alternateLanguages,
      types: {
        'text/markdown': `${canonicalUrl}.md`,
      },
    },
    openGraph: {
      title: t('title'),
      description: t('description'),
      url: canonicalUrl,
      siteName: siteConfig.name,
      locale: locale,
      type: 'website',
    },
  };
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'landing' });

  const manifest = getManifest(locale);
  const questions = getQuestionSummaries(locale);
  const questionRefs = questions.map(({ id, title }) => ({ id, title }));
  const featured = getQuestionPreviews(locale).slice(0, 6);

  const tagCounts = Object.entries(
    questions
      .flatMap((question) => question.tags)
      .reduce<Record<string, number>>((acc, tag) => {
        acc[tag] = (acc[tag] ?? 0) + 1;
        return acc;
      }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 9)
    .map(([tag, count]) => ({ tag, count }));

  return (
    <main className="bg-void min-h-screen">
      <Container>
        <LandingHero
          total={manifest.totals.questions}
          runnable={manifest.totals.runnable}
          tagCount={manifest.tags.length}
          locale={locale}
        />

        <noscript>
          <section className="mx-auto mb-16 max-w-4xl rounded-xl border border-border bg-surface p-6 text-secondary">
            <h2 className="mb-4 font-display text-3xl text-foreground">
              {t('workflow.sectionTitle')}
            </h2>
            <p className="mb-4 leading-relaxed">{t('subline')}</p>
            <p className="mb-4 leading-relaxed">
              JS Questions Lab is a free, open-source JavaScript interview practice library with{' '}
              {manifest.totals.questions} questions, {manifest.totals.runnable} runnable snippets,
              and {manifest.tags.length} topic areas. It is built on Lydia Hallie&apos;s original
              questions and adds answer-first practice, detailed explanations, isolated snippet
              execution, event-loop review, and progress tracking.
            </p>
            <ol className="mb-4 list-decimal space-y-2 pl-5 leading-relaxed">
              <li>
                <strong className="text-foreground">{t('workflow.step1Title')}:</strong>{' '}
                {t('workflow.step1Desc')}
              </li>
              <li>
                <strong className="text-foreground">{t('workflow.step2Title')}:</strong>{' '}
                {t('workflow.step2Desc')}
              </li>
              <li>
                <strong className="text-foreground">{t('workflow.step3Title')}:</strong>{' '}
                {t('workflow.step3Desc')}
              </li>
              <li>
                <strong className="text-foreground">{t('workflow.step4Title')}:</strong>{' '}
                {t('workflow.step4Desc')}
              </li>
            </ol>
            <p className="mb-4 leading-relaxed">
              Core topics include{' '}
              {tagCounts.map(({ tag, count }) => `${tag} (${count} questions)`).join(', ')}.
              Featured starting points include{' '}
              {featured.map((question) => `Question ${question.id}: ${question.title}`).join('; ')}.
            </p>
            <p className="leading-relaxed">
              <a
                className="text-primary underline underline-offset-4"
                href={`/${locale}/questions`}
              >
                {t('viewAll', { count: questions.length })}
              </a>{' '}
              to read every question, answer, and explanation. The interactive runner requires
              JavaScript, but the practice library index and question explanations remain readable
              without it.
            </p>
          </section>
        </noscript>

        <ContinueLearningShelf questionRefs={questionRefs} locale={locale} />

        <ReactBentoSection />

        <LandingSections tagCounts={tagCounts} locale={locale} />

        {/* Featured questions */}
        <section className="py-24 max-w-6xl mx-auto px-4 border-t border-border">
          <div className="mb-10 flex items-center justify-between">
            <div>
              <h2 className="font-display text-4xl text-foreground tracking-tight">
                {t('featuredTitle')}
              </h2>
              <p className="mt-2 text-lg text-muted-foreground">{t('featuredSubline')}</p>
            </div>
            <IntentPrefetchLink
              href={`/${locale}/questions`}
              className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
            >
              {t('viewAll', { count: questions.length })}
              <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </IntentPrefetchLink>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((question) => (
              <QuestionCard key={question.id} question={question} locale={locale} />
            ))}
          </div>
        </section>
      </Container>
    </main>
  );
}
