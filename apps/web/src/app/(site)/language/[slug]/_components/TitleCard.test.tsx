// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { toTitleCard } from '@/lib/discover/language/language';
import boxClasses from '@/test/boxClasses';
import { LanguageSectionsSkeleton } from './LanguageSections';
import TitleWallCard from './TitleCard';

// TileLink prefetches on intent through the app router
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: () => {} }),
}));
vi.mock('@/lib/marking/useWatched', () => ({ useIsWatched: () => false }));

const CARD = toTitleCard(
  {
    genreIds: [16],
    id: 1,
    originalTitle: 'カウボーイビバップ',
    slug: 'cowboy-bebop',
    title: 'Cowboy Bebop',
    year: 1998,
  },
  'Kaubōi Bibappu',
);

// The app's answer words the card's foot per width the same way (`titleCard`)
describe('a title card’s foot on a phone', () => {
  it('keeps the year and leaves out Animation or Live action', () => {
    render(
      <ul>
        <TitleWallCard card={CARD} lang="ja" script="native" />
      </ul>,
    );
    const hidden = (text: string) =>
      screen.getByText(text).closest('[class~="max-md:hidden"]') != null;
    expect(hidden('1998')).toBe(false);
    expect(hidden('Animation')).toBe(true);
  });
});

// A phone's ghost was once rounded 14 under a 16 card
describe('a title card’s ghost', () => {
  it('has the card’s corners and padding at every width', () => {
    const card = render(
      <ul>
        <TitleWallCard card={CARD} lang="ja" script="native" />
      </ul>,
    ).container.querySelector('[data-slot="wall-card"]');
    const ghost = render(<LanguageSectionsSkeleton />).container.querySelector(
      '[data-placeholder="wall-card"]',
    );
    expect(boxClasses(card)).not.toHaveLength(0);
    expect(boxClasses(ghost)).toEqual(boxClasses(card));
  });
});
