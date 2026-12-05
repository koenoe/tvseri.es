// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AiringBinge } from '@tvseri.es/schemas';
import { MotionGlobalConfig } from 'motion/react';
import type { ReactNode } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { EstimateNote } from '@/lib/format/returnEstimate';
import { PHONE } from '@/lib/media/breakpoints';
import { setCookie } from '@/test/setCookie';
import { RemoteMarkingProvider, type UseRemoteMarking } from './marking';
import ShowRemote from './ShowRemote';
import TileRemote from './TileRemote';
import { createFakeMarking } from './testing/fakeMarking';
import type { RemoteEpisode, RemoteSection } from './types';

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
  // jsdom hides [popover] and can't show one: stand in for the browser's part
  HTMLElement.prototype.showPopover = function showPopover() {
    this.removeAttribute('popover');
  };
  HTMLElement.prototype.hidePopover = () => {};
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
  };
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

const BEAR: ReadonlyArray<RemoteEpisode> = [
  { episodeNumber: 5, seasonNumber: 3, still: null, title: 'Children' },
  { episodeNumber: 6, seasonNumber: 3, still: null, title: 'Napkins' },
];

const fake = (overrides: Partial<Parameters<typeof createFakeMarking>[0]>) =>
  createFakeMarking({
    lastEpisode: 10,
    nextEpisode: { episodeNumber: 5, seasonNumber: 3 },
    status: { isFavorited: false, isWatchlisted: false },
    ...overrides,
  });

function renderShow(
  adapter: UseRemoteMarking,
  extraSection?: RemoteSection,
  hasAired = true,
  nextSeason?: EstimateNote,
  binge: AiringBinge | null = null,
) {
  return render(
    <RemoteMarkingProvider value={adapter}>
      <ShowRemote
        binge={binge}
        episodes={BEAR}
        extraSection={extraSection}
        hasAired={hasAired}
        historyHref="/136315/the-bear?history"
        nextSeason={nextSeason}
        nextToAir={{ airDate: null, episodeNumber: 1, seasonNumber: 4 }}
        seriesId={136315}
        seriesName="The Bear"
      />
      <button type="button">Elsewhere</button>
    </RemoteMarkingProvider>,
  );
}

const trigger = () =>
  screen.getByRole('button', { name: 'More actions for The Bear' });
const keysOf = () => Array.from(document.querySelectorAll('[data-remote-key]'));
const closed = () =>
  waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
const flush = () => act(() => Promise.resolve());

describe('ShowRemote', () => {
  it('opens on a click with the episode the big key will mark and the letters', async () => {
    renderShow(fake({}));
    await userEvent.click(trigger());
    const menu = screen.getByRole('menu', { name: 'Actions for The Bear' });
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(trigger().getAttribute('aria-controls')).toBe(menu.id);
    const big = screen.getByRole('menuitem', { name: /Watched next episode/ });
    expect(big.textContent).toContain('S03E05 · Children');
    expect(big.getAttribute('aria-keyshortcuts')).toBe('N');
    expect(
      keysOf().map((key) => key.getAttribute('aria-keyshortcuts')),
    ).toEqual(['N', 'E', 'F', 'W']);
    expect(screen.getByText('Press a letter · Esc closes')).toBeTruthy();
    await flush();
    expect(document.activeElement).toBe(menu);
  });

  it('Enter on the ⋯ focuses the big key; arrows move; Escape closes and returns focus', async () => {
    renderShow(fake({}));
    trigger().focus();
    await userEvent.keyboard('{Enter}');
    await flush();
    const big = screen.getByRole('menuitem', { name: /Watched next episode/ });
    expect(document.activeElement).toBe(big);
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitemcheckbox', { name: /Add to favourites/ }),
    );
    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(big);
    await userEvent.keyboard('{Escape}');
    await closed();
    expect(document.activeElement).toBe(trigger());
  });

  it('↓ on the ⋯ opens it too', async () => {
    renderShow(fake({}));
    trigger().focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('F latches favourites and stays open; the ring shows while the server answers', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderShow(fake({ delayMs: () => 900 }));
    await userEvent.click(trigger());
    await flush();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'f' });
    const favorites = screen.getByRole('menuitemcheckbox', {
      name: /Remove from favourites/,
    });
    expect(favorites.getAttribute('aria-checked')).toBe('true');
    expect(favorites.getAttribute('aria-busy')).toBe('true');
    expect(document.activeElement).toBe(favorites);
    await act(() => vi.advanceTimersByTimeAsync(900));
    expect(favorites.hasAttribute('aria-busy')).toBe(false);
    expect(screen.getByRole('menu')).toBeTruthy();
    vi.useRealTimers();
  });

  it('N marks the next episode, then closes; the big key has moved on when it reopens', async () => {
    renderShow(fake({}));
    trigger().focus();
    await userEvent.keyboard('{Enter}');
    await flush();
    await userEvent.keyboard('n');
    await flush();
    await closed();
    expect(document.activeElement).toBe(trigger());
    await userEvent.click(trigger());
    expect(
      screen.getByRole('menuitem', { name: /Watched next episode/ })
        .textContent,
    ).toContain('S03E06 · Napkins');
  });

  it('says “Marking S03E05…” while a slow mark is pending', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderShow(fake({ delayMs: () => 900 }));
    await userEvent.click(trigger());
    await flush();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'N' });
    const big = screen.getByRole('menuitem', { name: /Marking S03E05…/ });
    expect(big.getAttribute('aria-busy')).toBe('true');
    // other keys stay usable
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'w' });
    expect(
      screen.getByRole('menuitemcheckbox', { name: /Remove from watchlist/ }),
    ).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(900));
    await closed();
    vi.useRealTimers();
  });

  it('a caught-up show disables the big key with its reason; N does nothing', async () => {
    const markNext = vi.fn();
    const adapter = fake({ nextEpisode: null });
    const spy: UseRemoteMarking = (id) => ({ ...adapter(id), markNext });
    renderShow(spy);
    await userEvent.click(trigger());
    const big = screen.getByRole('menuitem', { name: /Watched next episode/ });
    expect(big.getAttribute('aria-disabled')).toBe('true');
    expect(big.textContent).toContain(
      'All caught up · Season 4 has no date yet',
    );
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'n' });
    expect(markNext).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(document.activeElement).toBe(big);
  });

  it('says Finished on a series that is over, as its seam reads it (`caughtUpState`)', async () => {
    renderShow(fake({ nextEpisode: null, over: true }));
    await userEvent.click(trigger());
    const big = screen.getByRole('menuitem', { name: /Watched next episode/ });
    expect(big.textContent).toContain('Finished · Season 4 has no date yet');
  });

  it('says when a caught-up show is probably back, and how sure, in words a screen reader speaks', async () => {
    renderShow(fake({ nextEpisode: null }), undefined, true, {
      confidence: 'high',
      spoken: 'Season 4, probably January 2027, high confidence',
      text: 'S04 · probably Jan 2027',
    });
    await userEvent.click(trigger());
    const big = screen.getByRole('menuitem', {
      name: /^Watched next episode.*All caught up.*Season 4, probably January 2027, high confidence$/,
    });
    expect(big.textContent).toContain('S04 · probably Jan 2027');
  });

  it('Edit watch history is a link to the sheet that closes the Remote', async () => {
    renderShow(fake({}));
    await userEvent.click(trigger());
    const history = screen.getByRole('menuitem', {
      name: /Edit watch history/,
    });
    expect(history.getAttribute('href')).toBe('/136315/the-bear?history');
    fireEvent.click(history);
    await closed();
  });

  it('a click outside, Tab and the ⋯ again close it', async () => {
    renderShow(fake({}));
    await userEvent.click(trigger());
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }));
    await closed();
    await userEvent.click(trigger());
    await userEvent.click(trigger());
    await closed();
    await userEvent.click(trigger());
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Tab' });
    await closed();
  });

  // The desktop ⋯ is a popover with no dim: it holds the page's scroll lock
  // while it is open, and every way it closes lets go
  it('locks the page while open; Escape, a click outside and the ⋯ again free it', async () => {
    const locked = () => document.documentElement.style.overflow === 'hidden';
    renderShow(fake({}));
    expect(locked()).toBe(false);

    await userEvent.click(trigger());
    expect(locked()).toBe(true);
    await userEvent.keyboard('{Escape}');
    await closed();
    expect(locked()).toBe(false);

    await userEvent.click(trigger());
    expect(locked()).toBe(true);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }));
    await closed();
    expect(locked()).toBe(false);

    await userEvent.click(trigger());
    await userEvent.click(trigger());
    await closed();
    expect(locked()).toBe(false);
  });

  it('draws the extra section (Admin) after a rule, in the grid and the letters', async () => {
    const select = vi.fn();
    const icon = { outline: <path d="M0 0" /> };
    renderShow(fake({}), {
      keys: [
        {
          icon,
          id: 'hero',
          label: 'Hero images',
          letter: 'I',
          meta: '1 backdrop, no logos: nothing to choose',
          onSelect: select,
        },
        {
          external: true,
          href: 'https://www.themoviedb.org/tv/136315/images/backdrops',
          icon,
          id: 'tmdb',
          label: 'Images on TMDB',
          letter: 'T',
        },
      ],
      note: 'Only you see these',
      title: 'Admin',
    });
    trigger().focus();
    await userEvent.keyboard('{Enter}');
    await flush();
    const admin = screen.getByRole('group', { name: 'Admin' });
    // the note reaches screen readers as the group's description
    expect(
      document.getElementById(admin.getAttribute('aria-describedby') ?? '')
        ?.textContent,
    ).toBe('Only you see these');
    await userEvent.keyboard('{ArrowDown}{ArrowRight}{ArrowRight}{ArrowDown}');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: /Images on TMDB/ }),
    );
    await userEvent.keyboard('i');
    expect(select).toHaveBeenCalledOnce();
    await closed();
  });

  it('opens the history sheet in place when the page passes onEditHistory', async () => {
    const openHistory = vi.fn();
    render(
      <RemoteMarkingProvider value={fake({})}>
        <ShowRemote
          hasAired
          historyHref="/136315/the-bear?history"
          onEditHistory={openHistory}
          seriesId={136315}
          seriesName="The Bear"
        />
      </RemoteMarkingProvider>,
    );
    await userEvent.click(trigger());
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'e' });
    expect(openHistory).toHaveBeenCalledOnce();
    await closed();
  });
});

describe('a mark still on its way when the Remote closes', () => {
  /** An adapter whose mark the test settles by hand (an unseeded tile). */
  function slowAdapter() {
    let settle: () => void = () => {};
    const markNext = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          settle = resolve;
        }),
    );
    const adapter: UseRemoteMarking = () => ({
      caughtUp: null,
      listPending: { favorites: false, watchlist: false },
      markNext,
      nextEpisode: { episodeNumber: 5, seasonNumber: 3 },
      setSnoozed: () => {},
      setStopped: () => {},
      setWait: () => {},
      status: { isFavorited: false, isWatchlisted: false },
      stop: {
        keep: 'S03E04',
        pending: false,
        place: null,
        snoozedUntil: null,
        stopped: false,
        unavailable: false,
      },
      toggleList: () => {},
      wait: { pending: false, stored: null, unavailable: false },
    });
    return { adapter, markNext, settle: () => settle() };
  }

  it('reopened, the big key is still pending and N does not mark again', async () => {
    const { adapter, markNext, settle } = slowAdapter();
    renderShow(adapter);
    await userEvent.click(trigger());
    await flush();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'N' });
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await closed();

    await userEvent.click(trigger());
    await flush();
    expect(
      screen.getByRole('menuitem', { name: /Marking S03E05…/ }),
    ).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'N' });
    expect(markNext).toHaveBeenCalledOnce();

    await act(async () => settle());
  });

  it('the first mark settling does not close the Remote opened since', async () => {
    const { adapter, settle } = slowAdapter();
    renderShow(adapter);
    await userEvent.click(trigger());
    await flush();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'N' });
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await closed();
    await userEvent.click(trigger());
    await flush();

    await act(async () => settle());
    await flush();
    expect(screen.getByRole('menu')).toBeTruthy();
  });
});

describe('the popover on scroll', () => {
  it('re-places itself at most once a frame, however many scroll events come', async () => {
    renderShow(fake({}));
    await userEvent.click(trigger());
    await flush();
    const rect = vi.spyOn(trigger(), 'getBoundingClientRect');
    const frames: FrameRequestCallback[] = [];
    const raf = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        frames.push(callback);
        return frames.length;
      });

    for (let i = 0; i < 5; i += 1) {
      window.dispatchEvent(new Event('scroll'));
    }
    expect(rect).not.toHaveBeenCalled();
    for (const frame of frames.splice(0)) {
      frame(0);
    }
    expect(rect).toHaveBeenCalledOnce();

    raf.mockRestore();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await closed();
  });
});

/** Signed in for the This show section (the display cookie), out again after */
const signedIn = () => {
  setCookie('__tvseries_user=nina; Path=/');
  return () => setCookie('__tvseries_user=; Path=/; Max-Age=0');
};

describe('TileRemote', () => {
  it('has N, E, F, W and This series’ S and Q; Q stops the series, closes and the tile leaves', async () => {
    const signOut = signedIn();
    const onLeave = vi.fn();
    const onStop = vi.fn();
    render(
      <RemoteMarkingProvider value={fake({ keep: 'S03E04', onStop })}>
        <TileRemote
          episodes={BEAR}
          historyHref="/136315/the-bear?season=3&history"
          ink="#29251f"
          onLeave={onLeave}
          seriesId={136315}
          seriesName="The Bear"
        />
      </RemoteMarkingProvider>,
    );
    await userEvent.click(trigger());
    await flush();
    expect(
      keysOf().map((key) => key.getAttribute('aria-keyshortcuts')),
    ).toEqual(['N', 'E', 'F', 'W', 'S', 'Q']);
    expect(screen.getByText('Members see Snoozed and Stopped')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'q' });
    expect(onStop).toHaveBeenCalledWith(true);
    expect(onLeave).toHaveBeenCalledOnce();
    await closed();
    signOut();
  });

  it('signed out has no This show section', async () => {
    render(
      <RemoteMarkingProvider value={fake({ keep: 'S03E04' })}>
        <TileRemote
          episodes={BEAR}
          historyHref="/136315/the-bear?season=3&history"
          seriesId={136315}
          seriesName="The Bear"
        />
      </RemoteMarkingProvider>,
    );
    await userEvent.click(trigger());
    await flush();
    expect(
      keysOf().map((key) => key.getAttribute('aria-keyshortcuts')),
    ).toEqual(['N', 'E', 'F', 'W']);
  });
});

describe('Q: Stopped watching', () => {
  it('the show page: Q after W, latches as Watching again with its place, and stays open', async () => {
    const signOut = signedIn();
    renderShow(fake({ delayMs: () => 0, keep: 'S03E04' }));
    await userEvent.click(trigger());
    await flush();
    expect(
      keysOf().map((key) => key.getAttribute('aria-keyshortcuts')),
    ).toEqual(['N', 'E', 'F', 'W', 'S', 'Q']);
    // a plain menuitem named by its label, described by its line
    const q = screen.getByRole('menuitem', { name: 'Stopped watching' });
    expect(q.getAttribute('aria-checked')).toBeNull();
    expect(q.getAttribute('aria-keyshortcuts')).toBe('Q');
    expect(
      document.getElementById(q.getAttribute('aria-describedby') ?? '')
        ?.textContent,
    ).toBe('Keeps your place at S03E04');

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'q' });
    const latched = await screen.findByRole('menuitem', {
      name: 'Watching again',
    });
    expect(latched.hasAttribute('data-latched')).toBe(true);
    expect(screen.getByRole('menu')).toBeTruthy();
    signOut();
  });

  it('on a stopped show’s tile: latched, and Q is Watching again', async () => {
    const signOut = signedIn();
    const onStop = vi.fn();
    const onLeave = vi.fn();
    render(
      <RemoteMarkingProvider
        value={fake({ keep: 'S03E04', onStop, stopped: true })}
      >
        <TileRemote
          episodes={BEAR}
          historyHref="/136315/the-bear?season=3&history"
          onLeave={onLeave}
          seriesId={136315}
          seriesName="The Bear"
        />
      </RemoteMarkingProvider>,
    );
    await userEvent.click(trigger());
    await flush();
    const q = screen.getByRole('menuitem', { name: 'Watching again' });
    expect(
      document.getElementById(q.getAttribute('aria-describedby') ?? '')
        ?.textContent,
    ).toMatch(/^Stopped at S03E04\s·\s\w{3}\s\d{4}$/);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'q' });
    expect(onStop).toHaveBeenCalledWith(false);
    expect(onLeave).toHaveBeenCalledOnce();
    await closed();
    signOut();
  });

  it('is off with its reason before anything is watched', async () => {
    const signOut = signedIn();
    const onStop = vi.fn();
    renderShow(fake({ keep: null, onStop }));
    await userEvent.click(trigger());
    await flush();
    const q = screen.getByRole('menuitem', { name: 'Stopped watching' });
    expect(q.getAttribute('aria-disabled')).toBe('true');
    expect(q.textContent).toContain('Nothing watched yet');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'q' });
    expect(onStop).not.toHaveBeenCalled();
    signOut();
  });
});

const describedText = (key: HTMLElement) =>
  document.getElementById(key.getAttribute('aria-describedby') ?? '')
    ?.textContent;

describe('S: Snooze', () => {
  it('the show page: S beside Q, latches as Back to watching with the day it is back, and stays open', async () => {
    const signOut = signedIn();
    const onSnooze = vi.fn();
    renderShow(fake({ keep: 'S03E04', onSnooze }));
    await userEvent.click(trigger());
    await flush();
    // one row, Snooze then Stopped watching
    const s = screen.getByRole('menuitem', { name: 'Snooze' });
    const q = screen.getByRole('menuitem', { name: 'Stopped watching' });
    expect(s.closest('[data-remote-row]')).toBe(q.closest('[data-remote-row]'));
    expect(s.getAttribute('aria-keyshortcuts')).toBe('S');
    expect(s.getAttribute('aria-checked')).toBeNull();
    expect(describedText(s)).toMatch(/^Back \w{3} \d{1,2}$/);

    fireEvent.keyDown(screen.getByRole('menu'), { key: 's' });
    expect(onSnooze).toHaveBeenCalledWith(true);
    const latched = await screen.findByRole('menuitem', {
      name: 'Back to watching',
    });
    expect(latched.hasAttribute('data-latched')).toBe(true);
    // "Saving…" until the write settles, which a slow runner can catch
    await waitFor(() =>
      expect(describedText(latched)).toMatch(/^Back \w{3} \d{1,2}$/),
    );
    // the stop is still there, keeping its place
    expect(
      describedText(screen.getByRole('menuitem', { name: 'Stopped watching' })),
    ).toBe('Keeps your place at S03E04');
    expect(screen.getByRole('menu')).toBeTruthy();
    signOut();
  });

  it('a snoozed series on its page: S is Back to watching and ends the snooze', async () => {
    const signOut = signedIn();
    const onSnooze = vi.fn();
    renderShow(
      fake({ keep: 'S03E04', onSnooze, snoozedUntil: Date.UTC(2027, 2, 4) }),
    );
    await userEvent.click(trigger());
    await flush();
    const s = screen.getByRole('menuitem', { name: 'Back to watching' });
    expect(s.hasAttribute('data-latched')).toBe(true);
    expect(describedText(s)).toBe('Back Mar 4');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 's' });
    expect(onSnooze).toHaveBeenCalledWith(false);
    expect(
      await screen.findByRole('menuitem', { name: 'Snooze' }),
    ).toBeTruthy();
    signOut();
  });

  it('Q on a snoozed series stops it: the stop replaces the snooze, and S is off', async () => {
    const signOut = signedIn();
    const onSnooze = vi.fn();
    const onStop = vi.fn();
    renderShow(
      fake({
        keep: 'S03E04',
        onSnooze,
        onStop,
        snoozedUntil: Date.UTC(2027, 2, 4),
      }),
    );
    await userEvent.click(trigger());
    await flush();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'q' });
    expect(onStop).toHaveBeenCalledWith(true);
    expect(onSnooze).not.toHaveBeenCalled();
    expect(
      await screen.findByRole('menuitem', { name: 'Watching again' }),
    ).toBeTruthy();
    const s = screen.getByRole('menuitem', { name: 'Snooze' });
    expect(s.getAttribute('aria-disabled')).toBe('true');
    expect(describedText(s)).toBe('You stopped this series');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 's' });
    expect(onSnooze).not.toHaveBeenCalled();
    signOut();
  });

  it('a tile: S snoozes, closes the Remote and the tile leaves', async () => {
    const signOut = signedIn();
    const onLeave = vi.fn();
    const onSnooze = vi.fn();
    render(
      <RemoteMarkingProvider value={fake({ keep: 'S03E04', onSnooze })}>
        <TileRemote
          episodes={BEAR}
          historyHref="/136315/the-bear?season=3&history"
          onLeave={onLeave}
          seriesId={136315}
          seriesName="The Bear"
        />
      </RemoteMarkingProvider>,
    );
    await userEvent.click(trigger());
    await flush();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 's' });
    expect(onSnooze).toHaveBeenCalledWith(true);
    expect(onLeave).toHaveBeenCalledOnce();
    await closed();
    signOut();
  });

  it('a Snoozed shelf tile: Back to watching closes the Remote and the tile leaves', async () => {
    const signOut = signedIn();
    const onLeave = vi.fn();
    const onSnooze = vi.fn();
    render(
      <RemoteMarkingProvider
        value={fake({
          keep: 'S03E04',
          onSnooze,
          snoozedUntil: Date.UTC(2027, 2, 4),
        })}
      >
        <TileRemote
          episodes={BEAR}
          historyHref="/136315/the-bear?season=3&history"
          onLeave={onLeave}
          seriesId={136315}
          seriesName="The Bear"
        />
      </RemoteMarkingProvider>,
    );
    await userEvent.click(trigger());
    await flush();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 's' });
    expect(onSnooze).toHaveBeenCalledWith(false);
    expect(onLeave).toHaveBeenCalledOnce();
    await closed();
    signOut();
  });

  it('only the key pressed says Saving… while the write is on its way', async () => {
    // The write is held on a fake clock, as the other keys' Saving… tests do:
    // a real 50 ms write could land before a busy machine read the key
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const signOut = signedIn();
    renderShow(fake({ delayMs: () => 900, keep: 'S03E04' }));
    await userEvent.click(trigger());
    await flush();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 's' });
    const s = await screen.findByRole('menuitem', { name: 'Back to watching' });
    expect(describedText(s)).toBe('Saving…');
    expect(s.getAttribute('aria-busy')).toBe('true');
    const q = screen.getByRole('menuitem', { name: 'Stopped watching' });
    expect(describedText(q)).toBe('Keeps your place at S03E04');
    expect(q.getAttribute('aria-busy')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(900));
    expect(describedText(s)).toMatch(/^Back /);
    signOut();
    vi.useRealTimers();
  });

  it('S is off with its reason before anything is watched', async () => {
    const signOut = signedIn();
    const onSnooze = vi.fn();
    renderShow(fake({ keep: null, onSnooze }));
    await userEvent.click(trigger());
    await flush();
    const s = screen.getByRole('menuitem', { name: 'Snooze' });
    expect(s.getAttribute('aria-disabled')).toBe('true');
    expect(describedText(s)).toBe('Nothing watched yet');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 's' });
    expect(onSnooze).not.toHaveBeenCalled();
    signOut();
  });
});

describe('B: Wait for the full season', () => {
  const BINGE = { count: 10, date: '2026-12-18', season: 4 };

  it('the show page: B after W, latches, flips its label and stays open', async () => {
    renderShow(fake({ delayMs: () => 0 }), undefined, true, undefined, BINGE);
    await userEvent.click(trigger());
    await flush();
    expect(
      keysOf().map((key) => key.getAttribute('aria-keyshortcuts')),
    ).toEqual(['N', 'E', 'F', 'W', 'B']);
    const key = screen.getByRole('menuitemcheckbox', {
      name: /Wait for the full season/,
    });
    expect(key.textContent).toContain('All 10 out Fri Dec 18');
    expect(key.getAttribute('aria-checked')).toBe('false');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'b' });
    const latched = screen.getByRole('menuitemcheckbox', {
      name: /Waiting for the full season/,
    });
    expect(latched.getAttribute('aria-checked')).toBe('true');
    expect(latched.textContent).toContain('Saving…');
    await waitFor(() =>
      expect(latched.textContent).toContain('Back in Up next Fri Dec 18'),
    );
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('no weekly season to wait out: no Season section', async () => {
    renderShow(fake({}));
    await userEvent.click(trigger());
    expect(screen.queryByRole('group', { name: 'Season 4' })).toBeNull();
    expect(keysOf()).toHaveLength(4);
  });

  it('a tile: N, E, F, W, then B, which closes as Q does', async () => {
    render(
      <RemoteMarkingProvider value={fake({})}>
        <TileRemote
          binge={BINGE}
          historyHref="/1/tulsa-king?season=4&history"
          seriesId={1}
          seriesName="The Bear"
        />
      </RemoteMarkingProvider>,
    );
    await userEvent.click(trigger());
    expect(
      keysOf().map((key) => key.getAttribute('aria-keyshortcuts')),
    ).toEqual(['N', 'E', 'F', 'W', 'B']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'b' });
    await closed();
  });
});

describe('B’s slot while the binge day loads', () => {
  it('a tile that may have one keeps the Season section, B checking', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    render(
      <RemoteMarkingProvider value={fake({})}>
        <TileRemote
          historyHref="/1/tulsa-king?history"
          mayWait
          seriesId={424242}
          seriesName="The Bear"
        />
      </RemoteMarkingProvider>,
    );
    await userEvent.click(trigger());
    const key = screen.getByRole('menuitemcheckbox', {
      name: /Wait for the full season/,
    });
    expect(key.getAttribute('aria-disabled')).toBe('true');
    expect(key.textContent).toContain('Checking…');
    vi.unstubAllGlobals();
  });
});

describe('no B where the tile can’t know the show airs (History, Favourites)', () => {
  it('reads no binge day and draws no Season section', async () => {
    const fetchSpy = vi.fn((_url: string) => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetchSpy);
    render(
      <RemoteMarkingProvider value={fake({})}>
        <TileRemote
          historyHref="/1/tulsa-king?history"
          seriesId={515151}
          seriesName="The Bear"
        />
      </RemoteMarkingProvider>,
    );
    await userEvent.click(trigger());
    expect(
      keysOf().map((key) => key.getAttribute('aria-keyshortcuts')),
    ).toEqual(['N', 'E', 'F', 'W']);
    expect(
      fetchSpy.mock.calls.filter(([url]) => String(url).includes('/binge')),
    ).toEqual([]);
    vi.unstubAllGlobals();
  });
});

describe('a neutral sheet on any page colour', () => {
  it('takes no colour from a tile or the page', async () => {
    document.documentElement.style.setProperty(
      '--main-background-color',
      '#2f5fd0',
    );
    try {
      render(
        <RemoteMarkingProvider value={fake({})}>
          <TileRemote
            episodes={BEAR}
            historyHref="/136315/the-bear?season=3&history"
            ink="#8a6d3b"
            seriesId={136315}
            seriesName="The Bear"
          />
        </RemoteMarkingProvider>,
      );
      await userEvent.click(trigger());
      expect(screen.getByRole('menu').getAttribute('style')).toBeNull();
    } finally {
      document.documentElement.style.removeProperty('--main-background-color');
    }
  });
});

describe('on phones', () => {
  it('opens as a modal sheet without letter chips or the hint', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      addEventListener: () => {},
      matches: query === PHONE,
      removeEventListener: () => {},
    }));
    renderShow(fake({}));
    await userEvent.click(trigger());
    const sheet = screen.getByRole('dialog', { name: 'Actions for The Bear' });
    expect(sheet.hasAttribute('open')).toBe(true);
    expect(screen.getByRole('menu').getAttribute('data-layout')).toBe('sheet');
    expect(screen.queryByText('Press a letter · Esc closes')).toBeNull();
    expect(
      screen.getByRole('menuitem', { name: /Watched next episode/ })
        .textContent,
    ).not.toMatch(/N$/);
  });
});
