import { describe, expect, it } from 'vitest';

import {
  allOutText,
  backText,
  bingeTileWords,
  movedFromText,
  waitingText,
  waitOffer,
  waitToast,
} from './bingeCopy';

const BINGE = { count: 10, date: '2026-12-18' };
const UNDATED = { count: 10, date: null };

describe('the binge copy', () => {
  it('says when all of it is out, short where the line is', () => {
    expect(allOutText(BINGE)).toBe('All 10 out Fri Dec 18');
    expect(allOutText(BINGE, true)).toBe('All 10 out Dec 18');
    expect(allOutText(UNDATED)).toBeNull();
  });

  it('says the viewer waits', () => {
    expect(waitingText(BINGE)).toBe('Waiting to binge · all 10 out Fri Dec 18');
    // a phone's line and the season header: the day alone
    expect(waitingText(BINGE, true)).toBe('Waiting to binge · Dec 18');
    expect(waitingText(UNDATED, true)).toBe('Waiting to binge');
    expect(waitingText(UNDATED)).toBe(
      'Waiting to binge · all 10 out: date to come',
    );
  });

  it('says when it is back, and where the day moved from', () => {
    expect(backText(BINGE, undefined)).toBe('Back in Up next Fri Dec 18');
    expect(backText({ ...BINGE, date: '2026-12-25' }, '2026-12-18')).toBe(
      'Back Fri Dec 25 · moved from Dec 18',
    );
    expect(backText(UNDATED, undefined)).toBe(
      'Back in Up next when the last one airs',
    );
    expect(movedFromText('2026-12-18')).toBe('Moved from Dec 18');
  });

  it('B’s offer, the Library tile and the toast', () => {
    expect(waitOffer(UNDATED)).toBe(
      'All out: no date yet · back when the last one airs',
    );
    expect(bingeTileWords(BINGE)).toEqual({
      narrow: { below: 155, text: 'Fri Dec 18' },
      spoken: 'Waiting to binge: all 10 out Friday December 18',
      text: 'All 10 out Fri Dec 18',
    });
    expect(bingeTileWords(UNDATED)).toMatchObject({
      narrow: { below: 165, text: 'No date yet' },
      text: 'All 10 out: date to come',
    });
    expect(waitToast('Tulsa King', BINGE)).toBe(
      'Tulsa King: waiting to binge · all 10 out Fri Dec 18',
    );
  });
});
