// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react';
import type { CalendarShow } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it } from 'vitest';

import type { CalendarDayModel } from '@/lib/profile/calendarModel';
import PosterStack from './PosterStack';

afterEach(cleanup);

const tulsa: CalendarShow = {
  onWatchlist: false,
  posterImage: '',
  provider: null,
  seriesId: 5,
  slug: 'tulsa-king',
  title: 'Tulsa King',
};

const day = (extra: Partial<CalendarDayModel>): CalendarDayModel => ({
  behind: [],
  behindHeld: [],
  date: '2026-12-11',
  daysToGo: 9,
  episodes: 1,
  lead: tulsa,
  leadHeld: false,
  mark: null,
  marks: [null],
  summary: '1 series',
  tickets: [],
  ...extra,
});

/** The binge glyph's badge: the stack's only icon */
const badges = (container: HTMLElement) => container.querySelectorAll('svg');

describe('PosterStack', () => {
  it('marks a held lead with the binge glyph: grey is never the only cue', () => {
    const { container } = render(
      <PosterStack
        day={day({ leadHeld: true, marks: ['held'] })}
        fade={null}
      />,
    );
    expect(badges(container)).toHaveLength(1);
  });

  it('draws no glyph when the lead isn’t held, even with a held card behind it', () => {
    const { container } = render(
      <PosterStack
        day={day({ behind: [null], behindHeld: [true] })}
        fade={null}
      />,
    );
    expect(badges(container)).toHaveLength(0);
  });
});
