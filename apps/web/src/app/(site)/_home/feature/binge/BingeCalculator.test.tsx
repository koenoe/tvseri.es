// @vitest-environment jsdom

import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { BingeChoice } from '@/lib/home/bingeChoices';
import BingeCalculator from './BingeCalculator';

const show = (id: number, title: string, seasons: number[]): BingeChoice => ({
  id,
  poster: '',
  runtime: 25,
  seasons,
  slug: title.toLowerCase().replaceAll(' ', '-'),
  title,
});

const OFFICE = show(2316, 'The Office', [6, 22, 23, 17, 22, 24, 24, 24, 24]);
const FLEABAG = show(67070, 'Fleabag', [6, 6]);

// The board's tonight: Thu 3 Dec 2026
const TONIGHT = '2026-12-03';

const ladder = () =>
  screen.getByRole('list', { name: 'When each season is done' });

describe('BingeCalculator', () => {
  it('plans the first show: the date, its facts and a row per season', () => {
    render(<BingeCalculator choices={[OFFICE, FLEABAG]} today={TONIGHT} />);
    expect(screen.getByText('Fri Mar 5, 2027')).toBeTruthy();
    expect(screen.getByText('186 episodes · 77h 30m')).toBeTruthy();
    expect(within(ladder()).getAllByRole('listitem')).toHaveLength(9);
    expect(
      within(ladder()).getByText('Season 9 done March 5, 2027'),
    ).toBeTruthy();
    const open = screen.getByRole('link', { name: 'Open The Office' });
    expect(open.getAttribute('href')).toBe('/2316/the-office');
  });

  it('moves to the next show and back round with Another show', () => {
    render(<BingeCalculator choices={[OFFICE, FLEABAG]} today={TONIGHT} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Another series: Fleabag' }),
    );
    expect(screen.getByRole('link', { name: 'Open Fleabag' })).toBeTruthy();
    expect(within(ladder()).getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(
      screen.getByRole('button', { name: 'Another series: The Office' }),
    );
    expect(screen.getByRole('link', { name: 'Open The Office' })).toBeTruthy();
  });

  it('has no Another show with one show', () => {
    render(<BingeCalculator choices={[OFFICE]} today={TONIGHT} />);
    expect(
      screen.queryByRole('button', { name: /^Another series/ }),
    ).toBeNull();
  });

  it('says under each pace where it lands, and replans on a switch', () => {
    render(<BingeCalculator choices={[OFFICE]} today={TONIGHT} />);
    const pace = screen.getByRole('group', { name: 'Each night' });
    expect(
      within(pace)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      '1 ep, done Jun ’27',
      '2 eps, done Mar ’27',
      '3 eps, done Feb 2',
      '4 eps, done Jan 18',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Weekends' }));
    fireEvent.click(within(pace).getByRole('button', { name: /^4 eps/ }));
    expect(screen.getByText('Sat May 15, 2027')).toBeTruthy();
    // its facts, read with commas between them
    expect(screen.getByText('47 nights').closest('p')?.textContent).toBe(
      '1h 40m a night,\u00a0· weekends,\u00a0· 47 nights',
    );
  });
});
