// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LIBRARY_HINT_KEY } from '@/lib/viewer/htmlHints';
import { setCookie } from '@/test/setCookie';

import MarkingProvider, { useMarkingStoreApi } from './MarkingProvider';
import type { MarkingStoreApi } from './store';

afterEach(() => {
  window.localStorage.clear();
  setCookie('__tvseries_user=; Max-Age=0; path=/');
});

/**
 * The app keeps the pre-paint library hint (`persistLibraryHint`) for the
 * next hard load: a first visit has none, so the first-tracking prompt is
 * there, and once the library loads the hint is written for this account.
 */
describe('MarkingProvider and the library hint', () => {
  it('writes the signed-in viewer’s hint once their library loads', () => {
    setCookie('__tvseries_user=nina; path=/');
    let store: MarkingStoreApi | undefined;
    function Grab() {
      store = useMarkingStoreApi();
      return null;
    }
    render(
      <MarkingProvider>
        <Grab />
      </MarkingProvider>,
    );
    expect(window.localStorage.getItem(LIBRARY_HINT_KEY)).toBeNull();
    act(() => {
      store?.getState().setLibrary({
        ids: { favorites: [], inProgress: [7], watched: [], watchlist: [] },
        status: 'ready',
      });
    });
    expect(
      JSON.parse(window.localStorage.getItem(LIBRARY_HINT_KEY) ?? '{}'),
    ).toMatchObject({ ids: [7], u: 'nina' });
  });
});
