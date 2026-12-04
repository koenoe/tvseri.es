// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import type { ReactNode } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { cameFrom } from '@/lib/profile/cameFrom';
import CameFromFold from './CameFromFold';
import CameFromList from './CameFromList';
import { FilterStatus } from './DiaryFilter';

const { url } = vi.hoisted(() => ({
  url: { pathname: '/u/alex/history', query: new URLSearchParams() },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => url.pathname,
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => url.query,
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

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});
afterEach(() => {
  cleanup();
  url.query = new URLSearchParams();
});

const BASE = '/u/alex/history';

// Netflix 1,200, Plex 1, here 40, and 300 older marks without a source
const LIST = cameFrom({
  sources: {
    'appletv-sync': 0,
    'bbc-sync': 0,
    csv: 0,
    'disney-sync': 0,
    'hbomax-sync': 0,
    here: 40,
    'netflix-sync': 1200,
    'paramount-sync': 0,
    plex: 1,
    'prime-sync': 0,
  },
  unknown: 300,
});
if (!LIST) {
  throw new Error('two sources make a list');
}

describe('Came from: the words it reads out', () => {
  it('names every row with its count, Everything first', () => {
    render(<CameFromList basePath={BASE} from={null} list={LIST} />);
    const names = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('aria-label'));
    expect(names).toEqual([
      'Everything, 1,541 episodes',
      'Netflix sync, 1,200 episodes',
      'Plex, 1 episode',
      'Marked here, 40 episodes',
    ]);
    expect(
      screen.getByText('300 older marks have no source to show.'),
    ).toBeTruthy();
  });

  it('says the fold’s choice with its count, shut', () => {
    render(<CameFromFold basePath={BASE} list={LIST} />);
    expect(
      screen.getByRole('button', {
        name: 'Came from: Everything, 1,541 episodes',
      }),
    ).toBeTruthy();
  });

  it('says a picked source with its count', () => {
    url.query = new URLSearchParams('from=plex');
    render(<CameFromFold basePath={BASE} list={LIST} />);
    expect(
      screen.getByRole('button', { name: 'Came from: Plex, 1 episode' }),
    ).toBeTruthy();
  });

  it('says a source the list doesn’t count without a count', () => {
    url.query = new URLSearchParams('from=prime-sync');
    render(<CameFromFold basePath={BASE} list={LIST} />);
    expect(
      screen.getByRole('button', { name: 'Came from: Prime Video sync' }),
    ).toBeTruthy();
  });
});

describe('FilterStatus: the line over a filtered diary', () => {
  it('says the source and its episodes', () => {
    const { container, rerender } = render(
      <FilterStatus
        basePath={BASE}
        from="netflix-sync"
        total={{ count: 1200, noun: 'episodes' }}
      />,
    );
    expect(container.querySelector('p')?.textContent).toBe(
      'Showing Netflix sync · 1,200 episodes',
    );
    rerender(
      <FilterStatus
        basePath={BASE}
        from="plex"
        total={{ count: 1, noun: 'episode' }}
      />,
    );
    expect(container.querySelector('p')?.textContent).toBe(
      'Showing Plex · 1 episode',
    );
    rerender(<FilterStatus basePath={BASE} from="plex" total={null} />);
    expect(container.querySelector('p')?.textContent).toBe('Showing Plex');
  });
});
