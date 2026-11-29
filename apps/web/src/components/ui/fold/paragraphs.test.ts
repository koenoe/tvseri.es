import { describe, expect, it } from 'vitest';

import paragraphs from './paragraphs';

describe('paragraphs', () => {
  it('keeps text without breaks as one paragraph', () => {
    expect(paragraphs('One line of synopsis.')).toEqual([
      'One line of synopsis.',
    ]);
  });

  it("splits TMDB's blank lines and single line breaks into paragraphs", () => {
    expect(
      paragraphs('Born in Ohio.\n\nStarted acting at 12.\nMoved to LA.'),
    ).toEqual(['Born in Ohio.', 'Started acting at 12.', 'Moved to LA.']);
  });

  it('drops empty and whitespace-only lines, and trims each paragraph', () => {
    expect(paragraphs('  First.  \r\n \r\n\n  Second.\n\n')).toEqual([
      'First.',
      'Second.',
    ]);
  });
});
