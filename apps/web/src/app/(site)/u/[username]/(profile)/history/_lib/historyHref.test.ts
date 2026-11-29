import { describe, expect, it } from 'vitest';

import { historyHref } from './historyHref';

describe('historyHref: History’s links keep the source picked', () => {
  const base = '/u/alex/history';

  it('a month, a source, both or neither', () => {
    expect(historyHref(base, {})).toBe(base);
    expect(historyHref(base, { month: '2025-03' })).toBe(
      `${base}?month=2025-03`,
    );
    expect(historyHref(base, { from: 'plex' })).toBe(`${base}?from=plex`);
    expect(historyHref(base, { from: 'netflix-sync', month: '2025-03' })).toBe(
      `${base}?month=2025-03&from=netflix-sync`,
    );
  });
});
