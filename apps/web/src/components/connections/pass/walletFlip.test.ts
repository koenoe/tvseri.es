// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { MOVE_EASE_CSS, MOVE_MS } from '@/components/motion/springs';
import { flipWallet } from './walletFlip';

const STACK_TOP = 200;

/** A wallet's stack with its passes: each at a layout top, drawn `drawn` off it */
function wallet(ids: ReadonlyArray<string>) {
  const stack = document.createElement('div');
  stack.getBoundingClientRect = () => ({ top: STACK_TOP }) as DOMRect;
  const passes = new Map(
    ids.map((id) => {
      const el = document.createElement('div');
      el.dataset.walletPass = id;
      const pass = {
        animate: vi.fn(() => ({ cancel: pass.cancel }) as unknown as Animation),
        cancel: vi.fn(),
        drawn: 0,
        el,
        top: 0,
      };
      Object.defineProperty(el, 'offsetTop', { get: () => pass.top });
      el.getBoundingClientRect = () =>
        ({ top: STACK_TOP + pass.top + pass.drawn }) as DOMRect;
      el.animate = pass.animate;
      stack.append(el);
      return [id, pass] as const;
    }),
  );
  const at = (id: string) => {
    const pass = passes.get(id);
    if (!pass) {
      throw new Error(id);
    }
    return pass;
  };
  return { at, stack };
}

describe('flipWallet', () => {
  it('only notes where the passes are the first time', () => {
    const { at, stack } = wallet(['netflix', 'prime']);
    flipWallet(stack, new Map(), false);
    expect(at('netflix').animate).not.toHaveBeenCalled();
  });

  it('moves a pass from its old place to its new one on the move spring; one that stayed is left alone', () => {
    const { at, stack } = wallet(['netflix', 'prime', 'plex']);
    const tops = new Map<string, number>();
    at('prime').top = 96;
    at('plex').top = 192;
    flipWallet(stack, tops, false);

    // Netflix comes to the front: it goes under Prime's head, Prime up
    at('netflix').top = 192;
    at('prime').top = 0;
    at('plex').top = 96;
    flipWallet(stack, tops, false);

    expect(at('netflix').animate).toHaveBeenCalledWith(
      [{ transform: 'translateY(-192px)' }, { transform: 'none' }],
      { duration: MOVE_MS, easing: MOVE_EASE_CSS },
    );
    expect(at('prime').animate).toHaveBeenCalledWith(
      [{ transform: 'translateY(96px)' }, { transform: 'none' }],
      expect.anything(),
    );
  });

  it('starts a pass caught mid-move from where it is drawn', () => {
    const { at, stack } = wallet(['netflix', 'prime']);
    const tops = new Map<string, number>();
    at('prime').top = 96;
    flipWallet(stack, tops, false);
    at('netflix').top = 96;
    at('prime').top = 0;
    flipWallet(stack, tops, false);

    // Pressed back 40px into its way down: it is drawn 56 above its new place
    at('netflix').top = 0;
    at('netflix').drawn = -56;
    at('prime').top = 96;
    flipWallet(stack, tops, false);

    expect(at('netflix').cancel).toHaveBeenCalled();
    expect(at('netflix').animate).toHaveBeenLastCalledWith(
      [{ transform: 'translateY(40px)' }, { transform: 'none' }],
      expect.anything(),
    );
  });

  it('crossfades instead with reduced motion: nothing travels', () => {
    const { at, stack } = wallet(['netflix', 'prime']);
    const tops = new Map<string, number>();
    at('prime').top = 96;
    flipWallet(stack, tops, true);
    at('netflix').top = 96;
    at('prime').top = 0;
    flipWallet(stack, tops, true);

    expect(at('netflix').animate).toHaveBeenCalledWith(
      [{ opacity: 0 }, { opacity: 1 }],
      expect.objectContaining({ duration: 220 }),
    );
  });
});
