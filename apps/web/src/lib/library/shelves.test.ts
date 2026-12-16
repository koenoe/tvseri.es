import { describe, expect, it } from 'vitest';
import {
  seenOnlyLine,
  sortLabel,
  visitorDescription,
  visitorEmptyTitle,
} from '@/lib/library/shelfCopy';
import { SHELVES } from './shelves';

describe('shelf copy', () => {
  it('names each recent sort by its shelf', () => {
    expect(sortLabel('finished', 'recent')).toBe('Recently finished');
    expect(sortLabel('stopped', 'recent')).toBe('Recently stopped');
    expect(sortLabel('up-to-date', 'recent')).toBe('Recently caught up');
    expect(sortLabel('favourites', 'recent')).toBe('Recently added');
    expect(sortLabel('watchlist', 'oldest')).toBe('Oldest added');
  });

  it('says where day 0’s Finished came from', () => {
    expect(seenOnlyLine(2)).toBe(
      'Series you’ve watched to the end. You marked these two as seen during setup.',
    );
    expect(seenOnlyLine(1)).toContain('marked this one as seen');
    expect(seenOnlyLine(12)).toContain('marked these 12 as seen');
  });

  it('says on Stopped where each one stopped', () => {
    expect(SHELVES.stopped.description).toBe(
      'Series you stopped watching, and where.',
    );
    expect(visitorDescription('stopped', 'koen')).toBe(
      'koen’s stopped series, and where each one stopped.',
    );
  });

  it('says a visitor’s empty Stopped shelf plainly', () => {
    expect(visitorEmptyTitle('stopped', 'koen')).toBe(
      'Nothing on koen’s Stopped shelf.',
    );
    expect(visitorEmptyTitle('finished', 'koen')).toBe(
      'Nothing on koen’s finished series yet.',
    );
  });

  it('stops a Watching selection and watches a Stopped one again', () => {
    expect(SHELVES.watching.action).toMatchObject({ op: 'stop' });
    expect(SHELVES.stopped.action).toMatchObject({
      label: 'Watching again',
      op: 'resume',
    });
  });

  it('writes a visitor’s line after Favourites’ pattern', () => {
    expect(visitorDescription('favourites', 'rowan')).toBe(
      'rowan’s favourites. The green ones are new to you: + saves one to your watchlist.',
    );
  });
});
