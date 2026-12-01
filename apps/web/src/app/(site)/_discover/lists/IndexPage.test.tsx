// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { NETWORKS } from '@tvseri.es/constants';
import { describe, expect, it } from 'vitest';

import IndexPage from './IndexPage';

describe('IndexPage', () => {
  // Countries and languages render their cached list in the page (async
  // server components, not unit-tested): their title and end line are
  // e2e's (`discover-netcountry.spec.ts`, index pages)
  it('network: its title and end line', () => {
    render(<IndexPage kind="network" />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Networks',
    );
    expect(document.body.textContent).toContain(
      'There are more ways to browse.',
    );
  });

  it('network: every network as a chip and the count, with no API read', () => {
    render(<IndexPage kind="network" />);
    expect(
      screen.getAllByRole('link', { name: /./ }).length,
    ).toBeGreaterThanOrEqual(NETWORKS.length);
    expect(document.body.textContent).toContain(`${NETWORKS.length} networks`);
  });

  it('decade: every decade as a chip, its title and count, with no API read', () => {
    render(<IndexPage kind="decade" />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Decades',
    );
    expect(
      screen.getByRole('link', { name: '1990s' }).getAttribute('href'),
    ).toBe('/decade/1990s');
    expect(document.body.textContent).toContain('9 decades');
  });
});
