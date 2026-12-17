// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { cleanup, render, screen, within } from '@testing-library/react';
import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it } from 'vitest';

import type { BroughtInDay } from '@/lib/connections/broughtInDays';

import BroughtInList from './BroughtInList';

afterEach(cleanup);

const SERVICES = [
  { brand: '#e50914', id: 'netflix', name: 'Netflix' },
  { brand: '#00a8e1', id: 'prime', name: 'Prime Video' },
] as const;

const row = (
  title: string,
  service: 'netflix' | 'prime',
  time: string,
  seriesId = 1,
) => ({
  at: 0,
  code: 'S01E03',
  episode: 3,
  poster: null,
  season: 1,
  seriesId,
  service,
  time,
  title,
});

const DAYS: ReadonlyArray<BroughtInDay> = [
  {
    key: '2026-11-15',
    label: 'Today',
    rows: [
      row('The Bear', 'netflix', '11:00', 136315),
      row('Mad Men', 'prime', '08:10'),
    ],
  },
  {
    key: '2026-11-13',
    label: 'Fri Nov 13',
    rows: [row('Dark', 'netflix', '21:15')],
  },
];

const list = (days: ReadonlyArray<BroughtInDay>) =>
  render(
    <BroughtInList
      days={days}
      empty="What your services bring in shows here, newest first."
      services={SERVICES}
      title="Brought in"
    />,
  );

describe('BroughtInList', () => {
  it('heads each day and lists its rows, newest first', () => {
    list(DAYS);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Brought in' }),
    ).toBeTruthy();
    const days = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);
    expect(days).toEqual(['Today', 'Fri Nov 13']);
    const today = screen.getAllByRole('list')[0] as HTMLElement;
    const rows = within(today).getAllByRole('listitem');
    expect(rows.map((item) => item.textContent)).toEqual([
      'The BearS01E0311:00Netflix',
      'Mad MenS01E0308:10Prime Video',
    ]);
  });

  it('links each row to its series and marks its service', () => {
    list(DAYS);
    const bear = screen.getByRole('link', { name: /The Bear/ });
    expect(bear.getAttribute('href')).toBe('/136315');
    const item = bear.closest('li') as HTMLElement;
    expect(item.dataset.service).toBe('netflix');
    expect(item.hasAttribute('data-bi-row')).toBe(true);
    // the bar takes the service's colour from the feed
    expect(item.style.getPropertyValue('--bi-brand')).toBe('#e50914');
  });

  it('says what will show here while nothing has come in', () => {
    list([]);
    expect(
      screen.getByText('What your services bring in shows here, newest first.'),
    ).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});

describe('broughtIn.module.css', () => {
  it('dims for every service and Plex', () => {
    const css = readFileSync(
      path.join(import.meta.dirname, 'broughtIn.module.css'),
      'utf8',
    );
    for (const id of [...CONNECTION_SERVICES, 'plex']) {
      expect(css).toContain(`[data-open-pass="${id}"]`);
      expect(css).toContain(`.row[data-service="${id}"]`);
      expect(css).toContain(`.row:not([data-service="${id}"])`);
    }
  });
});
