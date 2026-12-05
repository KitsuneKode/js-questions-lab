import {
  getManifest,
  getQuestionById,
  getQuestionDiscoveryIndex,
  getQuestions,
} from '@/lib/content/loaders';
import type { QuestionRecord } from '@/lib/content/types';
import { DEFAULT_LOCALE, type LocaleCode } from '@/lib/i18n/config';
import { getBaseUrl, getCanonicalUrl } from '@/lib/seo/config';
import { siteConfig } from '@/lib/site-config';

import deMessages from '@/messages/de.json';
import enMessages from '@/messages/en.json';
import esMessages from '@/messages/es.json';
import frMessages from '@/messages/fr.json';
import jaMessages from '@/messages/ja.json';
import ptBRMessages from '@/messages/pt-BR.json';

const MESSAGES = {
  en: enMessages,
  es: esMessages,
  fr: frMessages,
  de: deMessages,
  ja: jaMessages,
  'pt-BR': ptBRMessages,
} as const;

const MARKDOWN_CACHE_CONTROL = 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400';

function messagesFor(locale: LocaleCode) {
  return MESSAGES[locale] ?? MESSAGES[DEFAULT_LOCALE];
}

function escapeMarkdownLinkText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\[/g, '\\[').replace(/\]/g, '\\]');
}

function markdownLink(label: string, href: string): string {
  return `[${escapeMarkdownLinkText(label)}](${href})`;
}

function joinSections(sections: Array<string | null | false>): string {
  return `${sections.filter(Boolean).join('\n\n')}\n`;
}

export function createMarkdownResponse(
  body: string,
  {
    status = 200,
    cacheControl = MARKDOWN_CACHE_CONTROL,
  }: { status?: number; cacheControl?: string } = {},
): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
      Link: '</llms.txt>; rel="describedby"',
    },
  });
}

export function buildHomeMarkdown(locale: LocaleCode): string {
  const messages = messagesFor(locale);
  const manifest = getManifest(locale);
  const questions = getQuestions(locale);
  const featured = getQuestionDiscoveryIndex(locale).slice(0, 6);
  const baseUrl = getBaseUrl();
  const canonicalUrl = getCanonicalUrl(locale);

  const tagCounts = Object.entries(
    questions
      .flatMap((question) => question.tags)
      .reduce<Record<string, number>>((acc, tag) => {
        acc[tag] = (acc[tag] ?? 0) + 1;
        return acc;
      }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  return joinSections([
    `# ${siteConfig.name} — JavaScript Interview Practice`,
    messages.landing.headline,
    messages.landing.subline,
    `Canonical page: ${markdownLink(canonicalUrl, canonicalUrl)}`,
    `## Overview\n\n${siteConfig.name} is a free, open-source JavaScript interview practice platform built on Lydia Hallie's javascript-questions repository. It currently includes ${manifest.totals.questions} questions, ${manifest.totals.runnable} runnable snippets, and ${manifest.tags.length} topic areas. The practice loop asks learners to commit to an answer, inspect the correct answer, run the snippet in an isolated worker, and review event-loop behavior when relevant.`,
    `## When to use this\n\nUse ${siteConfig.name} when you need to:\n\n- Practice JavaScript interview questions with immediate feedback.\n- Verify the output of tricky JavaScript snippets involving scope, closures, hoisting, coercion, prototypes, promises, or the event loop.\n- Give a learner an interactive question library rather than a long static README.\n- Fetch question content programmatically for educational explanations, study plans, or interview preparation guidance.\n\nDo not use it to cheat during a live interview or assessment. For normative language behavior, confirm details against the ECMAScript specification or MDN.`,
    `## Featured questions\n\n${featured
      .map((question) => {
        const url = `${baseUrl}/${locale}/questions/${question.id}`;
        return `- ${markdownLink(`Question ${question.id}: ${question.title}`, url)} — ${question.tags.join(', ')}; ${question.difficulty}`;
      })
      .join('\n')}`,
    `## Topics\n\n${tagCounts.map(([tag, count]) => `- ${tag}: ${count} questions`).join('\n')}`,
    `## Machine-readable resources\n\n- ${markdownLink('Question library', `${baseUrl}/${locale}/questions`)}\n- ${markdownLink('llms.txt agent instructions', `${baseUrl}/llms.txt`)}\n- ${markdownLink('Complete plain-text question dump', `${baseUrl}/llms-full.txt`)}\n- ${markdownLink('Questions JSON API', `${baseUrl}/api/questions`)}\n- ${markdownLink('XML sitemap', `${baseUrl}/sitemap.xml`)}`,
    `## Attribution\n\nOriginal questions and explanations by ${markdownLink(siteConfig.source.creatorName, siteConfig.source.websiteUrl)} from ${markdownLink(siteConfig.source.name, siteConfig.source.repoUrl)}. Platform by ${markdownLink(siteConfig.creator.name, siteConfig.creator.githubUrl)}. Content is available under the MIT license with attribution.`,
  ]);
}

export function buildQuestionsIndexMarkdown(locale: LocaleCode): string {
  const messages = messagesFor(locale);
  const questions = getQuestions(locale);
  const baseUrl = getBaseUrl();

  return joinSections([
    `# ${messages.questions.title} | ${siteConfig.name}`,
    messages.questions.description,
    `Canonical page: ${markdownLink(getCanonicalUrl(locale, 'questions'), getCanonicalUrl(locale, 'questions'))}`,
    `## Questions\n\n${questions
      .map((question) => {
        const url = `${baseUrl}/${locale}/questions/${question.id}`;
        return `- ${markdownLink(`Question ${question.id}: ${question.title}`, url)} — ${question.tags.join(', ')}; ${question.difficulty}${question.runnable ? '; runnable' : ''}`;
      })
      .join('\n')}`,
    `## Machine-readable resources\n\n- ${markdownLink('llms.txt agent instructions', `${baseUrl}/llms.txt`)}\n- ${markdownLink('Complete plain-text question dump', `${baseUrl}/llms-full.txt`)}\n- ${markdownLink('Questions JSON API', `${baseUrl}/api/questions`)}`,
  ]);
}

function formatCodeBlocks(question: QuestionRecord): string | null {
  if (question.codeBlocks.length === 0) return null;
  if (question.promptMarkdown.includes(question.codeBlocks[0]?.code ?? '')) return null;

  return question.codeBlocks
    .map((block) => `\`\`\`${block.language}\n${block.code}\n\`\`\``)
    .join('\n\n');
}

export function buildQuestionMarkdown(locale: LocaleCode, id: number): string | null {
  const question = getQuestionById(locale, id);
  if (!question) return null;

  const baseUrl = getBaseUrl();
  const canonicalUrl = getCanonicalUrl(locale, `questions/${question.id}`);
  const correctOption = question.options.find((option) => option.key === question.correctOption);
  const codeBlocks = formatCodeBlocks(question);

  return joinSections([
    `# Question ${question.id}: ${question.title}`,
    `Canonical page: ${markdownLink(canonicalUrl, canonicalUrl)}`,
    `- Difficulty: ${question.difficulty}\n- Tags: ${question.tags.join(', ')}\n- Runnable: ${question.runnable ? 'yes' : 'no'}`,
    `## Prompt\n\n${question.promptMarkdown.trim()}`,
    codeBlocks ? `## Code\n\n${codeBlocks}` : null,
    `## Options\n\n${question.options.map((option) => `- ${option.key}. ${option.text}`).join('\n')}`,
    `## Correct answer\n\n${question.correctOption ?? 'Not recorded'}${correctOption ? `. ${correctOption.text}` : ''}`,
    `## Explanation\n\n${question.explanationMarkdown.trim()}`,
    question.resources?.length
      ? `## Further resources\n\n${question.resources
          .map(
            (resource) =>
              `- ${markdownLink(resource.title, resource.url)}${resource.author ? ` — ${resource.author}` : ''}`,
          )
          .join('\n')}`
      : null,
    `## Attribution\n\nOriginal question and explanation by ${markdownLink(siteConfig.source.creatorName, siteConfig.source.websiteUrl)} from ${markdownLink(siteConfig.source.name, siteConfig.source.repoUrl)}. Fetch the same question as JSON at ${markdownLink(`${baseUrl}/api/questions/${question.id}`, `${baseUrl}/api/questions/${question.id}`)}.`,
  ]);
}
