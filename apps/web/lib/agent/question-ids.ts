import questionIndex from '../../../../content/generated/locales/en/question-index.v1.json';

export function isPublishedQuestionId(id: number): boolean {
  return Object.hasOwn(questionIndex.byId, String(id));
}
