import { describe, expect, it } from 'vitest';

import { excerpt } from './card';

describe('excerpt', () => {
  it('keeps whole sentences up to about three lines', () => {
    const text =
      'A chef comes home to run his family’s sandwich shop. The kitchen is in chaos. His sister wants to sell it. The staff resent him, and the debt keeps growing every week he stays.';
    expect(excerpt(text, 110)).toBe(
      'A chef comes home to run his family’s sandwich shop. The kitchen is in chaos. His sister wants to sell it.',
    );
  });

  it('keeps the first sentence however long it is', () => {
    const text = `${'Long '.repeat(60).trim()}. Short.`;
    expect(excerpt(text, 50)).toBe(`${'Long '.repeat(60).trim()}.`);
  });

  it('keeps a text without a full stop', () => {
    expect(excerpt('No ending here', 50)).toBe('No ending here');
  });

  it('is empty for no overview', () => {
    expect(excerpt('', 50)).toBe('');
  });
});
