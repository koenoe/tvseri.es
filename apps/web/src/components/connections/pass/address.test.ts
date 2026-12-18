// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { atAddress } from '@/test/phoneWallet';
import {
  arrived,
  askedNow,
  forgetAddress,
  leaving,
  settleAddress,
  showPass,
  showStack,
  tellStack,
} from './address';

const search = () => window.location.search;

/** The browser's Back, as its event tells the wallet */
const landed = () =>
  new Promise<ReturnType<typeof arrived>>((resolve) => {
    window.addEventListener('popstate', () => resolve(arrived()), {
      once: true,
    });
  });

beforeEach(() => {
  forgetAddress();
  atAddress(null);
});

describe('an opened pass’s address', () => {
  it('opening adds one entry, another pass takes its place, closing is Back', async () => {
    const before = window.history.length;
    showPass('netflix');
    showPass('plex');
    expect(window.history.length).toBe(before + 1);
    expect(search()).toBe('?app=plex');
    const back = landed();
    showStack();
    // Still flying: the address waits, the answer doesn't
    expect(search()).toBe('?app=plex');
    expect(askedNow()).toBeNull();
    settleAddress();
    expect(await back).toBeNull();
    expect(search()).toBe('');
  });

  it('opened again before the stack has landed, no Back is owed', () => {
    const back = vi.spyOn(window.history, 'back');
    showPass('netflix');
    showStack();
    showPass('prime');
    settleAddress();
    expect(back).not.toHaveBeenCalled();
    expect(askedNow()).toBe('prime');
    back.mockRestore();
  });

  it('closing one a link opened stays on the page: no entry of ours to leave', () => {
    atAddress('netflix');
    const back = vi.spyOn(window.history, 'back');
    showStack();
    settleAddress();
    expect(back).not.toHaveBeenCalled();
    expect(askedNow()).toBeNull();
    back.mockRestore();
  });

  it('a pass pressed while a Back is on its way opens once it is there', async () => {
    showPass('netflix');
    const back = landed();
    showStack();
    settleAddress();
    showPass('prime');
    expect(await back).toBe('prime');
    expect(search()).toBe('?app=prime');
  });

  // React draws a popstate in one go: Next hears the address after it, as a replace
  it('our own Back is known as ours until it lands, then Next is told', async () => {
    showPass('netflix');
    showStack();
    expect(leaving()).toBe(false);
    const back = landed();
    settleAddress();
    expect(leaving()).toBe(true);
    const told = vi.spyOn(window.history, 'replaceState');
    await back;
    expect(leaving()).toBe(false);
    tellStack();
    expect(told).toHaveBeenCalledExactlyOnceWith(
      null,
      '',
      window.location.pathname,
    );
    // A pass pressed meanwhile: its address stays
    showPass('prime');
    told.mockClear();
    tellStack();
    expect(told).not.toHaveBeenCalled();
    told.mockRestore();
  });

  // The page is left mid-flight: the landing finds another page's address
  it.each([
    ['closing', () => showStack()],
    ['opening', () => undefined],
  ])('writes nothing on another page (%s)', (_, then) => {
    showPass('netflix');
    then();
    window.history.replaceState(null, '', '/settings/profile?app=netflix');
    const back = vi.spyOn(window.history, 'back');
    const written = vi.spyOn(window.history, 'replaceState');
    settleAddress();
    tellStack();
    expect(back).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('reads nothing from an app it doesn’t know', () => {
    atAddress('nothing');
    expect(askedNow()).toBeNull();
  });

  // Beside the list the page scrolls on while a pass is open: our own Back
  // must not undo that. Under 1280 it goes back to the exact old place
  it.each([
    [true, 'manual'],
    [false, 'auto'],
  ])(
    'with the panel (%s), the stack’s entry keeps its scroll %s, only until it is there again',
    async (wide, kept) => {
      vi.stubGlobal('matchMedia', () => ({ matches: wide }));
      // As the browser does: a mode per entry, a pushed one starting as a copy
      const modes = ['auto'];
      Object.defineProperty(window.history, 'scrollRestoration', {
        configurable: true,
        get: () => modes.at(-1),
        set: (mode: string) => {
          modes[modes.length - 1] = mode;
        },
      });
      const push = window.history.pushState.bind(window.history);
      vi.spyOn(window.history, 'pushState').mockImplementation((...args) => {
        modes.push(modes.at(-1) ?? 'auto');
        push(...args);
      });
      showPass('netflix');
      // A reload or a way back to the opened page restores as ever
      expect(modes).toEqual([kept, 'auto']);
      const back = landed();
      showStack();
      settleAddress();
      modes.pop();
      await back;
      expect(modes).toEqual(['auto']);
      Reflect.deleteProperty(window.history, 'scrollRestoration');
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    },
  );
});
