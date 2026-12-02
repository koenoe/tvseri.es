// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLibrarySelect } from './hooks';
import MarkingProvider from './MarkingProvider';

vi.mock('@/components/menu/displayCookie', () => ({
  forgetViewer: () => undefined,
  readSignedIn: () => true,
  subscribeToSignedIn: () => () => undefined,
}));

const IDS = { favorites: [], inProgress: [], watched: [1, 2], watchlist: [] };
const fetchIds = vi.fn();

beforeEach(() => {
  fetchIds.mockReset();
  vi.stubGlobal('fetch', fetchIds);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Count() {
  const watched = useLibrarySelect<number | 'none'>(
    (ids) => ids.watched.length,
    'none',
  );
  return <span>{watched}</span>;
}

describe('the viewer’s library ids after a failed load', () => {
  it('are read again when the next view needs them, not never again in this tab', async () => {
    fetchIds.mockResolvedValueOnce(new Response(null, { status: 503 }));
    const { container, rerender } = render(
      <MarkingProvider>
        <Count />
        <Count />
      </MarkingProvider>,
    );
    await act(async () => undefined);
    // the views mounted together shared one read
    expect(fetchIds).toHaveBeenCalledOnce();
    expect(container.textContent).toBe('nonenone');

    fetchIds.mockResolvedValueOnce(Response.json(IDS));
    rerender(
      <MarkingProvider>
        <Count />
        <Count />
        <Count key="next" />
      </MarkingProvider>,
    );
    await act(async () => undefined);
    expect(fetchIds).toHaveBeenCalledTimes(2);
    expect(container.textContent).toBe('222');
  });
});
