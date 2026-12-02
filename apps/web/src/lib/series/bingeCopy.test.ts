import { describe, expect, it } from 'vitest';

import {
  allOutText,
  backText,
  libraryWaiting,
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
    expect(waitingText(BINGE)).toBe('Waiting for all 10 · Fri Dec 18');
    expect(waitingText(BINGE, true)).toBe('Waiting for all 10 · Dec 18');
    expect(waitingText(UNDATED)).toBe('Waiting for all 10');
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
    expect(libraryWaiting('2026-12-18')).toBe('Waiting · Dec 18');
    expect(libraryWaiting(null)).toBe('Waiting');
    expect(waitToast('Tulsa King', BINGE)).toBe(
      'Tulsa King waits for all 10 · Back Fri Dec 18',
    );
  });
});
