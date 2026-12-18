// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keptParts } from './keptParts';

const frames: FrameRequestCallback[] = [];
const frame = () => frames.shift()?.(0);

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) =>
    frames.push(run),
  );
  vi.stubGlobal('cancelAnimationFrame', () => frames.splice(0));
});

const page = () => {
  document.body.innerHTML = `<section>
    <div data-wallet-pass="plex"></div>
    <div data-wallet-pass="netflix" data-on></div>
    <div data-wallet-pass="bbc"></div>
    <div data-wallet-fades></div>
  </section>`;
  return document.querySelector('section') as HTMLElement;
};
const inert = () =>
  Array.from(document.querySelectorAll('section > *')).map((part) =>
    part.hasAttribute('inert'),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  frames.length = 0;
});

describe('keptParts', () => {
  it('turns one part a frame, then stops', () => {
    const kept = keptParts(page(), (part) => !part.hasAttribute('data-on'));
    kept.settleSoon();
    expect(inert()).toEqual([false, false, false, false]);
    frame();
    expect(inert()).toEqual([true, false, false, false]);
    frame();
    frame();
    expect(inert()).toEqual([true, false, true, true]);
    expect(frames).toHaveLength(0);
  });

  // Put back before all were inert: what was is let go, the rest never is
  it('changes its mind halfway', () => {
    let open = true;
    const kept = keptParts(page(), () => open);
    kept.settleSoon();
    frame();
    frame();
    open = false;
    kept.settleSoon();
    while (frames.length > 0) {
      frame();
    }
    expect(inert()).toEqual([false, false, false, false]);
  });

  // Focus goes into an opened page: it can't wait for every other part
  it('lets go first what focus waits for', () => {
    const section = page();
    const bbc = section.querySelector('[data-wallet-pass="bbc"]');
    for (const part of section.children) {
      part.setAttribute('inert', '');
    }
    const kept = keptParts(section, () => false);
    const focus = vi.fn();
    kept.whenFree(bbc as HTMLElement, focus);
    kept.settleSoon();
    expect(focus).not.toHaveBeenCalled();
    frame();
    expect(focus).toHaveBeenCalledOnce();
    expect(inert()).toEqual([true, true, false, true]);
    kept.whenFree(bbc as HTMLElement, focus);
    expect(focus).toHaveBeenCalledTimes(2);
  });

  it('drops a focus whose page is covered again before it was let go', () => {
    const section = page();
    const [plex] = section.children;
    plex?.setAttribute('inert', '');
    let covered = false;
    const kept = keptParts(section, () => covered);
    const focus = vi.fn();
    kept.whenFree(plex as HTMLElement, focus);
    covered = true;
    kept.settleSoon();
    while (frames.length > 0) {
      frame();
    }
    expect(focus).not.toHaveBeenCalled();
  });

  it('settles all at once where the page is left', () => {
    const kept = keptParts(page(), () => true);
    kept.settleSoon();
    kept.settle();
    expect(inert()).toEqual([true, true, true, true]);
    expect(frames).toHaveLength(0);
  });
});
