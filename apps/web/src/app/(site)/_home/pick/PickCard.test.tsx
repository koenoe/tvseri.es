// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import MotionProvider from '@/components/motion/MotionProvider';
import MarkingProvider from '@/lib/marking/MarkingProvider';
import PickCard from './PickCard';
import type { PickCardItem } from './PickDeck';

const card = (id: number, title: string): PickCardItem => ({
  genre: 'Drama',
  id,
  poster: `https://image.tmdb.org/t/p/w342/p${id}.jpg`,
  seasons: '2 seasons',
  slug: title.toLowerCase(),
  title,
  why: 'Top rated',
  year: '2020',
});

const draw = (cards: ReadonlyArray<PickCardItem>) =>
  render(
    <MotionProvider>
      <MarkingProvider>
        <PickCard cards={cards} />
      </MarkingProvider>
    </MotionProvider>,
  );

const rollAgain = () => screen.queryByRole('button', { name: 'Roll again' });

describe('Pick one for me', () => {
  it('offers Roll again while there is another card to land on', () => {
    draw([card(1, 'Dark'), card(2, 'Devs')]);
    expect(rollAgain()).not.toBeNull();
  });

  it('one card dealt: the pick, with nothing to roll to', () => {
    draw([card(1, 'Dark')]);
    expect(screen.getByRole('link', { name: 'Open Dark' })).toBeTruthy();
    expect(rollAgain()).toBeNull();
  });
});
