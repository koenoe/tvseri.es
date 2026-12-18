// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { AppConnectionDetail } from '@tvseri.es/schemas';
import { type ComponentProps, createRef } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { localDay } from '@/lib/viewer/dayClock';
import EarlierBlock from './EarlierBlock';

type Activity = NonNullable<AppConnectionDetail['activity']>;

const noon = new Date();
noon.setHours(12, 0, 0, 0);
/** `days` back from today, at `hour`:05 on this clock */
const at = (days: number, hour: number) => {
  const day = new Date(noon);
  day.setDate(day.getDate() - days);
  day.setHours(hour, 5);
  return day.getTime();
};

const mark = (
  when: number,
  episode: number,
  episodeTitle: string | null = `Episode ${episode}`,
): Activity['marks'][number] => ({
  at: { at: when, prefix: '', style: 'day-first' },
  code: `S01E0${episode}`,
  episodeTitle,
  key: `1-1-${episode}-${when}`,
  poster: null,
  seriesId: 1,
  title: 'Severance',
});

const MARKS = [
  mark(at(0, 9), 6),
  mark(at(1, 22), 5),
  mark(at(1, 21), 4, null),
  mark(at(1, 20), 3),
  mark(at(1, 19), 2),
  mark(at(4, 20), 1),
];

const activity = {
  latestCount: MARKS.length,
  marks: MARKS,
  words: { earlier: 'Earlier', latest: 'Latest' },
} as Activity;

const block = (over: Partial<ComponentProps<typeof EarlierBlock>> = {}) => (
  <EarlierBlock
    activity={activity}
    block={createRef()}
    day={null}
    onFace
    pressed={false}
    {...over}
  />
);

const headings = () =>
  screen.getAllByRole('heading').map(({ textContent }) => textContent);

describe('EarlierBlock', () => {
  it('lists what came before the face’s by day, each with its time and name', () => {
    render(block());
    expect(headings()).toEqual(['Earlier', 'Yesterday']);
    const rows = screen.getAllByRole('listitem');
    expect(rows.map(({ textContent }) => textContent)).toEqual([
      'Severance22:05S01E05Episode 5',
      // No name known: the code alone
      'Severance21:05S01E04',
      'Severance20:05S01E03Episode 3',
    ]);
  });

  it('Show more goes on in the same day, then the next, focus on the first new row', () => {
    render(block());
    fireEvent.click(screen.getByRole('button', { name: 'Show 2 more' }));
    expect(headings()).toHaveLength(3);
    const yesterday = screen.getByRole('heading', { name: 'Yesterday' });
    const day = within(yesterday.parentElement as HTMLElement);
    expect(day.getAllByRole('listitem')).toHaveLength(4);
    expect(document.activeElement).toBe(screen.getAllByRole('link')[3]);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('a pressed day heads its own episodes, with their count', () => {
    const { rerender } = render(block());
    const day = {
      count: 4,
      isToday: false,
      key: localDay(at(1, 12)),
      label: 'Thu Nov 12',
      letter: 'T',
    };
    rerender(block({ day }));
    expect(headings()).toEqual(['Thu Nov 12']);
    expect(screen.getByText('4 episodes')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    rerender(block());
    expect(headings()).toEqual(['Earlier', 'Yesterday']);
  });

  // The server's clock isn't the viewer's: a worded day would be wrong, and
  // a missing one would push the rows down as it arrives
  it('the server holds the days’ room without saying them', () => {
    const page = document.createElement('div');
    page.innerHTML = renderToString(block());
    const unsaid = [...page.querySelectorAll('h4')];
    expect(unsaid.length).toBeGreaterThan(0);
    for (const heading of unsaid) {
      expect(heading.className).toContain('invisible');
    }
    expect(page.querySelectorAll('li')).toHaveLength(3);
  });
});
