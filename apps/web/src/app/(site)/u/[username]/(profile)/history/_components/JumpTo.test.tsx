// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import type { ReactNode } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type JumpYear, monthIndex } from '@/lib/profile/diary';
import JumpTo from './JumpTo';

const { url } = vi.hoisted(() => ({
  url: { pathname: '', query: new URLSearchParams() },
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

const go = (pathname: string, query: string) => {
  url.pathname = pathname;
  url.query = new URLSearchParams(query);
};

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

const months = (counts: Readonly<Record<number, number>>) =>
  Array.from({ length: 12 }, (_, month) => ({
    episodes: counts[month] ?? 0,
    minutes: 0,
  }));

const INDEX: ReadonlyArray<JumpYear> = monthIndex([
  { episodes: 615, months: months({ 10: 51, 11: 57 }), year: 2025 },
  { episodes: 1104, months: months({ 1: 71, 2: 96, 3: 88 }), year: 2024 },
]);

const BASE = '/u/alex/history';

const current = () =>
  document.querySelector('[aria-current="true"]')?.getAttribute('href');

describe('JumpTo', () => {
  it('keeps its month while the router shows another page (hidden in the back/forward cache)', () => {
    go(BASE, 'month=2024-03');
    const view = render(<JumpTo basePath={BASE} index={INDEX} week={null} />);
    expect(current()).toBe('/u/alex/history?month=2024-03');

    go('/1396/breaking-bad', '');
    view.rerender(<JumpTo basePath={BASE} index={INDEX} week={null} />);
    expect(current()).toBe('/u/alex/history?month=2024-03');
    expect(
      screen
        .getByRole('button', { name: '2024, 1,104 episodes' })
        .getAttribute('aria-expanded'),
    ).toBe('true');
  });
});
