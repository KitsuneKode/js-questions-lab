type Namespace = keyof typeof import('../../messages/en.json');

const shared = [
  'banner',
  'common',
  'footer',
  'nav',
  'questions',
  'scratchpad',
  'shortcuts',
] as const;
const namespaces = {
  app: [
    ...shared,
    'accountDashboard',
    'paths',
    'dashboard',
    'debugger',
    'hints',
    'ide',
    'leaderboard',
    'progress',
    'question',
  ],
  site: [...shared, 'contact', 'landing'],
} as const satisfies Record<string, readonly Namespace[]>;

export function clientMessages<T>(messages: Record<string, T>, group: keyof typeof namespaces) {
  return Object.fromEntries(namespaces[group].map((name) => [name, messages[name]]));
}
