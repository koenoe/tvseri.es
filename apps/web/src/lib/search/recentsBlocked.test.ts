// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';

import { useRecents } from './recents';
import type { SearchCell } from './sections';

const show: SearchCell = {
  href: '/1',
  id: 1,
  image: '',
  key: 'show-1',
  kind: 'show',
  name: 'Show 1',
};

const blocked = () => {
  throw new DOMException('The operation is insecure.', 'SecurityError');
};

afterEach(() => {
  vi.restoreAllMocks();
  useRecents.setState({ recents: [] });
});

// A browser that blocks site storage throws on reaching `localStorage`, or
// on each of its calls: opening a result must still open it
describe('search recents with blocked storage', () => {
  it('adds without throwing when reaching localStorage throws', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(blocked);
    await useRecents.persist.rehydrate();
    expect(() => useRecents.getState().add(show)).not.toThrow();
    expect(useRecents.getState().recents).toEqual([show]);
  });

  it('adds without throwing when every storage call throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
    await useRecents.persist.rehydrate();
    expect(() => useRecents.getState().add(show)).not.toThrow();
    expect(useRecents.getState().recents).toEqual([show]);
  });
});
