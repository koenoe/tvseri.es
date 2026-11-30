// @vitest-environment jsdom
import { render } from '@testing-library/react';
import fc from 'fast-check';
import { MotionGlobalConfig } from 'motion/react';
import type { ReactNode } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { monthIndex, openingMonth } from '@/lib/profile/diary';
import { monthKeyArb } from '@/lib/profile/diary.arbitraries';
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

/**
 * History invariant history-15 at Jump to (past bug 688302163): from the
 * first paint, before the diary's tracker has said anything, the white
 * month is the month the diary opens at, for any index and any ?month=.
 */

fc.configureGlobal({ numRuns: 25, seed: 20261130 });

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

const BASE = '/u/alex/history';

/** /stats/years, newest year first, every year with its months */
const yearsArb = fc
  .uniqueArray(fc.integer({ max: 2025, min: 2018 }), {
    maxLength: 4,
    minLength: 1,
  })
  .chain((years) =>
    fc.tuple(
      ...[...years]
        .sort((a, b) => b - a)
        .map((year) =>
          fc
            .array(fc.oneof(fc.constant(0), fc.integer({ max: 90, min: 1 })), {
              maxLength: 12,
              minLength: 12,
            })
            .filter((counts) => counts.some((count) => count > 0))
            .map((counts) => ({
              episodes: counts.reduce((sum, count) => sum + count, 0),
              months: counts.map((episodes) => ({ episodes, minutes: 0 })),
              year,
            })),
        ),
    ),
  );

describe('JumpTo: the first paint', () => {
  it('draws the diary’s opening month white', () => {
    fc.assert(
      fc.property(
        yearsArb,
        fc.option(monthKeyArb, { nil: null }),
        (years, month) => {
          const index = monthIndex(years);
          url.pathname = BASE;
          url.query = new URLSearchParams(month ? { month } : {});
          const view = render(
            <JumpTo basePath={BASE} index={index} week={null} />,
          );
          const opening = openingMonth(index, month);
          const current = document
            .querySelector('[aria-current="true"]')
            ?.getAttribute('href');
          view.unmount();
          expect(current ?? null).toBe(
            opening ? `${BASE}?month=${opening}` : null,
          );
        },
      ),
    );
  });
});
