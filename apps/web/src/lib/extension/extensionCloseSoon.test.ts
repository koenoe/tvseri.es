// @vitest-environment jsdom
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The popup closing itself after a link the site asked for
 * (apps/extension/closeSoon.js), so the member is back on the card
 */

const EXTENSION = path.resolve(import.meta.dirname, '../../../../extension');

const { closeSoon } = (await import(
  pathToFileURL(path.join(EXTENSION, 'closeSoon.js')).href
)) as Readonly<{ closeSoon: (win: Window) => () => void }>;

const close = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, 'close').mockImplementation(close);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  close.mockClear();
});

describe('closeSoon', () => {
  it('closes the popup 1.5 s on', () => {
    closeSoon(window);
    vi.advanceTimersByTime(1499);
    expect(close).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(close).toHaveBeenCalledOnce();
  });

  // Never closes under the member mid-read
  it.each([
    ['the pointer moving over it', () => new PointerEvent('pointermove')],
    ['a press in it', () => new PointerEvent('pointerdown')],
    ['a key', () => new KeyboardEvent('keydown', { key: 'Tab' })],
    ['focus moving in it', () => new FocusEvent('focusin')],
  ])('stays open after %s', (_, event) => {
    closeSoon(window);
    vi.advanceTimersByTime(1000);
    document.body.dispatchEvent(event());
    vi.advanceTimersByTime(5000);
    expect(close).not.toHaveBeenCalled();
  });

  it('stays open when called off, and forgets its listeners', () => {
    const stay = closeSoon(window);
    stay();
    vi.advanceTimersByTime(5000);
    expect(close).not.toHaveBeenCalled();
    // A later close isn't called off by the first one's listeners
    closeSoon(window);
    vi.advanceTimersByTime(1500);
    expect(close).toHaveBeenCalledOnce();
  });
});
