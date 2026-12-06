// @vitest-environment jsdom

import { cleanup, renderHook } from '@testing-library/react';
import type { EpisodeRef } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import useEpisodeStepping from './useEpisodeStepping';

vi.mock('@/lib/series/useEpisodeData', () => ({ prefetchEpisode: vi.fn() }));
vi.mock('@/lib/series/useSeasonEpisodes', () => ({ requestSeason: vi.fn() }));

const SHOW = {
  id: 136315,
  seasons: [
    {
      airDate: '2022-06-23',
      airedEpisodeCount: 8,
      episodeCount: 8,
      seasonNumber: 1,
      title: 'Season 1',
    },
  ],
};
const PAGE = '/136315/the-bear';

const at = (episodeNumber: number): EpisodeRef => ({
  episodeNumber,
  seasonNumber: 1,
});
const urlEpisode = () =>
  new URL(window.location.href).searchParams.get('episode');

function render(current: EpisodeRef, isOpen = true) {
  const contentRef = { current: null };
  return renderHook(
    (props: Readonly<{ current: EpisodeRef; isOpen: boolean }>) =>
      useEpisodeStepping(SHOW, props.current, props.isOpen, contentRef),
    { initialProps: { current, isOpen } },
  );
}

beforeEach(() => {
  window.history.replaceState(null, '', `${PAGE}?season=1&episode=2`);
});
afterEach(cleanup);

describe('useEpisodeStepping', () => {
  it('two quick steps move two episodes before React renders the first', () => {
    const { result } = render(at(2));

    result.current(1);
    result.current(1);

    expect(urlEpisode()).toBe('4');
  });

  // Next writes each committed router state back to the URL; under load an
  // older step's commit lands after a newer step's write (CI's e2e flake)
  it('steps from its own last step, not from a URL the router rewrote with an older episode', () => {
    const { result } = render(at(2));

    result.current(1);
    window.history.replaceState(null, '', `${PAGE}?season=1&episode=2`);
    result.current(1);

    expect(urlEpisode()).toBe('4');
  });

  it('waits out the router passing through its own earlier steps', () => {
    const { rerender, result } = render(at(2));
    result.current(1);
    result.current(1);

    rerender({ current: at(3), isOpen: true });
    result.current(1);

    expect(urlEpisode()).toBe('5');
  });

  // The island hands a fresh episode object on every render
  it('keeps two quick steps across a render that hands the same episode as a new object', () => {
    const { rerender, result } = render(at(2));
    result.current(1);
    result.current(1);

    rerender({ current: at(2), isOpen: true });
    result.current(1);

    expect(urlEpisode()).toBe('5');
  });

  it('starts from an earlier stepped-to episode opened again once its steps have settled', () => {
    const { rerender, result } = render(at(2));
    result.current(1);
    rerender({ current: at(3), isOpen: true });
    result.current(1);
    rerender({ current: at(4), isOpen: true });

    // Episode 3 opened on purpose (its tile) while the modal stays open
    window.history.replaceState(null, '', `${PAGE}?season=1&episode=3`);
    rerender({ current: at(3), isOpen: true });
    result.current(1);

    expect(urlEpisode()).toBe('4');
  });

  it('starts from an episode it did not ask for (Back, a link) while open', () => {
    const { rerender, result } = render(at(2));
    result.current(1);

    window.history.replaceState(null, '', `${PAGE}?season=1&episode=7`);
    rerender({ current: at(7), isOpen: true });
    result.current(-1);

    expect(urlEpisode()).toBe('6');
  });

  it('starts from the shown episode again once the modal has closed and reopened', () => {
    const { rerender, result } = render(at(2));
    result.current(1);

    rerender({ current: at(3), isOpen: false });
    window.history.replaceState(null, '', `${PAGE}?season=1&episode=6`);
    rerender({ current: at(6), isOpen: true });
    result.current(-1);

    expect(urlEpisode()).toBe('5');
  });
});
