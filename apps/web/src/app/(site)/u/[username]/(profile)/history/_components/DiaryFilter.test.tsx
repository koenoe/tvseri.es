// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FilterZero } from './DiaryFilter';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...rest
  }: Readonly<{ children: ReactNode; href: string }>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

afterEach(cleanup);

const BASE = '/u/marathonwatcher-2026/history';

// Which month is shown is filterZero's (filterZero.test.ts); this is what it says
describe('FilterZero: a month the picked source never touched (HS States 5)', () => {
  it('says so, names the next month with some and links to it, source kept', () => {
    render(
      <FilterZero
        basePath={BASE}
        from="plex"
        month={{ key: '2025-02', title: 'February 2025' }}
        next={{ key: '2025-01', title: 'January 2025' }}
      />,
    );
    expect(screen.getByText('Nothing from Plex in February 2025')).toBeTruthy();
    expect(
      screen.getByText('The next month with some is January 2025.'),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: /^Go to the next month with some/ })
        .getAttribute('href'),
    ).toBe(`${BASE}?month=2025-01&from=plex`);
    expect(
      screen
        .getByRole('link', { name: 'Show everything' })
        .getAttribute('href'),
    ).toBe(BASE);
  });

  it('a source with nothing at all: no month, nowhere to go but everything', () => {
    render(<FilterZero basePath={BASE} from="plex" month={null} next={null} />);
    expect(screen.getByText('Nothing from Plex')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Go to/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Show everything' })).toBeTruthy();
  });
});
