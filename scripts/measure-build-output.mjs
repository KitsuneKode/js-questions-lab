import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PILOT_LOCALES } from './locale-config.mjs';

// Count logical file bytes, including repeated RSC representations. Vercel
// packaging, retention, and billable storage cannot be inferred from these totals.
const root = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL('../apps/web/.next/', import.meta.url));
const locales = new Set(PILOT_LOCALES.map(({ code }) => code));
const questions = { pages: 0, html: 0, rsc: 0, fullSegments: 0, otherSegments: 0, other: 0 };

function countQuestionFile(path, bytes) {
  const [locale, section, file, ...segments] = path.split('/');
  if (!locales.has(locale) || section !== 'questions' || !/^\d+\./.test(file)) return;
  if (file.endsWith('.segments')) {
    if (segments[0] === '_full.segment.rsc') questions.fullSegments += bytes;
    else questions.otherSegments += bytes;
  } else if (file.endsWith('.html')) {
    questions.pages++;
    questions.html += bytes;
  } else if (file.endsWith('.rsc')) {
    questions.rsc += bytes;
  } else {
    questions.other += bytes;
  }
}

function measure(directory, onFile, prefix = '') {
  let total = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      total += measure(path, onFile, `${prefix}${entry.name}/`);
    } else if (entry.isFile()) {
      const bytes = statSync(path).size;
      onFile?.(prefix + entry.name, bytes);
      total += bytes;
    }
  }
  return total;
}

const app = measure(join(root, 'server/app'), countQuestionFile);
if (!questions.pages) throw new Error('No static question pages found. Run bun run build first.');
const { pages, ...questionBytes } = questions;
console.log(
  JSON.stringify(
    {
      questionPages: pages,
      bytes: {
        serverApp: app,
        questionSubset: Object.values(questionBytes).reduce((sum, n) => sum + n, 0),
        questionBreakdown: questionBytes,
        staticAssets: measure(join(root, 'static')),
        serverChunks: measure(join(root, 'server/chunks')),
      },
    },
    null,
    2,
  ),
);
