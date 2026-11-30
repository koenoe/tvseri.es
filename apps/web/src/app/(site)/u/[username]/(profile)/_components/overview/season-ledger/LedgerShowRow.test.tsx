// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import LedgerShowRow from './LedgerShowRow';
import type { LedgerView } from './loadLedger';

const view: LedgerView = {
  episodes: [],
  posterImage: '',
  seasonCount: 26,
  seriesId: 2483,
  slug: 'midsomer-murders',
  title: 'Midsomer Murders',
  totals: {},
  unaired: [],
};

afterEach(cleanup);

describe('LedgerShowRow', () => {
  it('"+20 more" opens the rest in the show’s history, at the first season it leaves out', () => {
    render(
      <LedgerShowRow more={{ count: 20, season: 4 }} open={23} view={view} />,
    );
    expect(
      screen.getByRole('link', { name: '+20 more' }).getAttribute('href'),
    ).toBe('/2483/midsomer-murders?season=4&history');
  });

  it('has no "+N more" while the card lists every hole', () => {
    render(<LedgerShowRow more={null} open={3} view={view} />);
    expect(screen.queryByRole('link', { name: /more$/ })).toBeNull();
  });
});
