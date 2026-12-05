export interface AcceptEntry {
  type: string;
  q: number;
  specificity: number;
  index: number;
}

const DEFAULT_PRODUCES = ['text/html', 'text/markdown'] as const;

function specificityFor(type: string): number {
  if (type === '*/*') return 0;
  if (type.endsWith('/*')) return 1;
  return 2;
}

export function parseAccept(header: string): AcceptEntry[] {
  return header
    .split(',')
    .map((raw, index) => {
      const parts = raw
        .trim()
        .split(';')
        .map((part) => part.trim());
      const type = parts[0]?.toLowerCase() ?? '';
      let q = 1;

      for (const param of parts.slice(1)) {
        const [rawName, rawValue] = param.split('=').map((part) => part.trim());
        if (rawName?.toLowerCase() !== 'q') continue;
        const parsed = Number(rawValue);
        if (!Number.isNaN(parsed)) q = Math.max(0, Math.min(1, parsed));
      }

      return { type, q, specificity: specificityFor(type), index };
    })
    .filter((entry) => entry.type.length > 0);
}

function matches(entry: AcceptEntry, candidate: string): boolean {
  if (entry.type === '*/*') return true;
  if (entry.type.endsWith('/*')) {
    return candidate.startsWith(entry.type.slice(0, -1));
  }
  return entry.type === candidate;
}

/**
 * Chooses the best representation using q-value, specificity, and client order.
 * Returns null when every producible representation is absent or q=0.
 */
export function preferredType(
  header: string | null,
  produces: readonly string[] = DEFAULT_PRODUCES,
): string | null {
  if (!header || header.trim().length === 0) return produces[0] ?? null;

  const entries = parseAccept(header);
  if (entries.length === 0) return produces[0] ?? null;

  let bestType: string | null = null;
  let bestQ = -1;
  let bestSpecificity = -1;
  let bestPosition = Number.POSITIVE_INFINITY;

  for (const candidate of produces) {
    let matched: AcceptEntry | null = null;
    let matchedPosition = Number.POSITIVE_INFINITY;

    for (const entry of entries) {
      if (!matches(entry, candidate)) continue;
      if (
        matched === null ||
        entry.specificity > matched.specificity ||
        (entry.specificity === matched.specificity && entry.index < matchedPosition)
      ) {
        matched = entry;
        matchedPosition = entry.index;
      }
    }

    if (matched === null || matched.q <= 0) continue;

    if (
      matched.q > bestQ ||
      (matched.q === bestQ && matched.specificity > bestSpecificity) ||
      (matched.q === bestQ &&
        matched.specificity === bestSpecificity &&
        matchedPosition < bestPosition)
    ) {
      bestQ = matched.q;
      bestSpecificity = matched.specificity;
      bestPosition = matchedPosition;
      bestType = candidate;
    }
  }

  return bestType;
}
