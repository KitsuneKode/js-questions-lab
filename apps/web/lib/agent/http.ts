export function appendVaryAccept(headers: Headers): void {
  const existing = headers.get('Vary');
  if (!existing) {
    headers.set('Vary', 'Accept');
    return;
  }

  const tokens = existing.split(',').map((token) => token.trim().toLowerCase());
  if (!tokens.includes('accept')) {
    headers.set('Vary', `${existing}, Accept`);
  }
}

export function appendLinkHeader(headers: Headers, value: string): void {
  const existing = headers.get('Link');
  if (!existing) {
    headers.set('Link', value);
    return;
  }

  if (!existing.includes(value)) {
    headers.set('Link', `${existing}, ${value}`);
  }
}
