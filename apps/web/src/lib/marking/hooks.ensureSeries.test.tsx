// @vitest-environment jsdom
import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { setCookie } from '@/test/setCookie';
import { useEnsureSeries } from './hooks';
import MarkingProvider from './MarkingProvider';

function Seeds({ onFailed }: Readonly<{ onFailed: () => void }>) {
  useEnsureSeries(42, true, onFailed);
  return null;
}

afterEach(() => {
  setCookie('__tvseries_user=; Max-Age=0; Path=/');
  vi.unstubAllGlobals();
});

describe('useEnsureSeries', () => {
  it('tells the caller when the fetch did not seed the series', async () => {
    setCookie('__tvseries_user=nina; Path=/');
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('/api/me/series/')
          ? Promise.resolve(new Response('', { status: 500 }))
          : new Promise(() => {}),
      ),
    );
    const onFailed = vi.fn();
    render(
      <MarkingProvider>
        <Seeds onFailed={onFailed} />
      </MarkingProvider>,
    );
    await waitFor(() => expect(onFailed).toHaveBeenCalledOnce());
  });
});
