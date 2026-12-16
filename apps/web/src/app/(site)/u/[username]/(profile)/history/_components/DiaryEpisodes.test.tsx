// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Activity, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ArmedMaxMotion from '@/components/motion/ArmedMaxMotion';
import type { DiaryRow as Row } from '@/lib/profile/diary';
import { playFrames } from '@/test/playFrames';
import DiaryRow from './DiaryRow';

// Motion's clock is this file's (`playFrames`): a fold's middle lasts only
// ~200ms of real time, which a loaded worker can sleep through between a
// click and its check. Its frame loop takes requestAnimationFrame as it
// loads, so the fake goes in before any import
vi.hoisted(() => {
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
});

/** Past the fold open (320ms) or shut (240ms) */
const SETTLE = 400;

// Motion's full features are in (the month arms them on a press)
vi.mock('@/components/motion/useMaxFeatures', async () => {
  const { domMax } = await import('motion/react');
  return {
    default: () => domMax,
    isMaxLoaded: () => true,
    loadMax: () => Promise.resolve(domMax),
    NOT_YET: () => new Promise<never>(() => {}),
  };
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: () => {} }),
}));
vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    prefetch: _prefetch,
    ...rest
  }: Readonly<{ children: ReactNode; href: string; prefetch?: unknown }>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

afterEach(cleanup);

const episode = (number: number) => ({
  code: `S01E0${number}`,
  episode: number,
  key: `1:${number}`,
  runtime: 52,
  season: 1,
  tag: null,
  title: `Episode ${number}`,
});

const RUN: Row = {
  bulk: false,
  countText: '5 episodes',
  episodes: [episode(2), episode(3), episode(4), episode(5), episode(6)],
  key: '2025-12-03:1',
  poster: null,
  range: 'S01E02–E06',
  runtime: 260,
  season: 1,
  seriesId: 95396,
  show: 'Severance',
  slug: 'severance',
  tag: null,
  title: null,
};

const fold = (title: string) => {
  const line = screen.getByText(title).closest('li') as HTMLElement;
  expect(line.parentElement).toBe(screen.getByRole('list'));
  return line;
};

describe('DiaryEpisodes', () => {
  it('folds a run’s rest open, and shut again, while the month’s Motion is live', async () => {
    const user = userEvent.setup();
    render(
      <ArmedMaxMotion armed>
        <DiaryRow row={RUN} />
      </ArmedMaxMotion>,
    );
    const toggle = screen.getByRole('button', { name: /Show all 5/ });

    await user.click(toggle);
    // clipped while it folds open, not once it rests
    expect(fold('Episode 5').className).toContain('overflow-hidden');
    await playFrames(SETTLE);
    expect(fold('Episode 5').className).not.toContain('overflow-hidden');

    await user.click(toggle);
    // still drawn while it folds shut, out of reach
    expect(fold('Episode 6').hasAttribute('inert')).toBe(true);
    await playFrames(SETTLE);
    expect(screen.queryByText('Episode 6')).toBeNull();
    expect(screen.getByText('Episode 4')).toBeTruthy();
  });

  // Next keeps a visited route in <Activity>: shown again, its refs attach
  // again with no press
  const diary = (mode: 'hidden' | 'visible') => (
    <Activity mode={mode}>
      <ArmedMaxMotion armed>
        <DiaryRow row={RUN} />
      </ArmedMaxMotion>
    </Activity>
  );

  it('moves focus to the first line it opened, and only for the press', async () => {
    const user = userEvent.setup();
    const { rerender } = render(diary('visible'));
    const toggle = screen.getByRole('button', { name: /Show all 5/ });
    await user.click(toggle);
    expect(document.activeElement).toBe(
      screen.getByRole('link', { name: /Episode 5/ }),
    );
    // Show fewer, then Show all again while the rest still folds shut
    await user.click(toggle);
    await user.click(toggle);
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    rerender(diary('hidden'));
    rerender(diary('visible'));
    expect(focus).not.toHaveBeenCalled();
    focus.mockRestore();
  });
});
