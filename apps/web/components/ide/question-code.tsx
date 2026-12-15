import { createHighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import html from 'shiki/langs/html.mjs';
import javascript from 'shiki/langs/javascript.mjs';
import githubDark from 'shiki/themes/github-dark.mjs';
import type { QuestionRecord } from '@/lib/content/types';
import styles from './question-code.module.css';

const highlighter = createHighlighterCore({
  langs: [javascript, html],
  themes: [githubDark],
  engine: createJavaScriptRegexEngine(),
});

export async function QuestionCode({ question }: { question: QuestionRecord }) {
  const block =
    question.runtime.kind === 'javascript'
      ? question.codeBlocks.find(({ language }) => language === 'javascript' || language === 'js')
      : question.codeBlocks[0];
  if (!block) return null;

  const markup = (await highlighter).codeToHtml(block.code, {
    lang:
      block.language === 'html'
        ? 'html'
        : block.language === 'js' || block.language === 'javascript'
          ? 'javascript'
          : 'text',
    theme: 'github-dark',
  });
  return (
    <div
      data-testid="question-source"
      className={styles.source}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
