// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { LandscapeShow } from '@/lib/discover/decade/landscape';
import boxClasses from '@/test/boxClasses';
import DecadeCard from './DecadeCard';
import { DecadeLandscapeFallback } from './DecadeSections';

vi.mock('@/components/marking/MarkControl', () => ({ default: () => null }));

const SHOW: LandscapeShow = {
  backdrop: null,
  bar: 100,
  cell: {
    height: 1,
    left: 0,
    tileWidth: 1,
    top: 0,
    votesLine: false,
    width: 1,
  },
  id: 1,
  kicker: 'Most rated of the decade',
  length: null,
  network: null,
  reason: 'The most-voted series of the 2010s',
  slug: 'dark',
  title: 'Dark',
  votes: '24,000',
  year: 2017,
};

// Its ghost was once 32 in under a card 24 in
describe('the decade card’s ghost', () => {
  it('has the card’s corners and padding', () => {
    const card = render(
      <DecadeCard show={SHOW} states={Promise.resolve(null)} />,
    ).container.querySelector('[data-slot="decade-card"]');
    const ghost = render(<DecadeLandscapeFallback />).container.querySelector(
      '[data-placeholder="decade-card"]',
    );
    expect(boxClasses(card)).not.toHaveLength(0);
    expect(boxClasses(ghost)).toEqual(boxClasses(card));
  });
});
