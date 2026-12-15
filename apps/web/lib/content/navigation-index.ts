import type { QuestionSummary } from './types';

export type NavigationQuestion = Pick<
  QuestionSummary,
  'id' | 'title' | 'tags' | 'difficulty' | 'runnable'
>;

// Every detail page carries these rows in HTML and the RSC payloads. Keep the
// fields needed for immediate filtered navigation, without repeated object keys.
export type NavigationRow = [
  id: number,
  title: string,
  tags: string[],
  difficulty: QuestionSummary['difficulty'],
  runnable: boolean,
];

export function toNavigationRow({
  id,
  title,
  tags,
  difficulty,
  runnable,
}: NavigationQuestion): NavigationRow {
  return [id, title, tags, difficulty, runnable];
}

export function fromNavigationRow([
  id,
  title,
  tags,
  difficulty,
  runnable,
]: NavigationRow): NavigationQuestion {
  return { id, title, tags, difficulty, runnable };
}
