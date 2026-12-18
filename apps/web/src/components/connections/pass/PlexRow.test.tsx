// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { showToast } from '@/components/ui/toast/showToast';
import { createPlexUrl } from '@/lib/connections/actions';
import type { AppBrand } from '@/lib/connections/services';
import { phoneWallet } from '@/test/phoneWallet';
import PlexRow from './PlexRow';
import Wallet from './Wallet';
import { useIsOpen } from './WalletContext';

vi.mock('@/lib/connections/actions', () => ({ createPlexUrl: vi.fn() }));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast: vi.fn() }));

vi.mock('next/navigation', async () =>
  (await import('@/test/phoneWallet')).navigation(),
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const TOAST =
  'Created your webhook URL: paste it into Plex. It works within a minute.';

function Head({ id }: Readonly<{ id: AppBrand }>) {
  const open = useIsOpen(id);
  return <i data-open={open ? '' : undefined} data-testid={id} />;
}

phoneWallet();

describe('PlexRow', () => {
  it('creates the URL on a press, and its pass arrives open', async () => {
    vi.mocked(createPlexUrl).mockResolvedValue({ data: undefined, ok: true });
    const page = (ids: ReadonlyArray<AppBrand>) => (
      <>
        <Wallet ids={ids}>
          {ids.map((id) => (
            <Head id={id} key={id} />
          ))}
        </Wallet>
        <PlexRow name="Plex" text="Not connected" toast={TOAST} />
      </>
    );
    const { rerender } = render(page(['netflix']));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Plex/ }));
    });
    expect(createPlexUrl).toHaveBeenCalledOnce();
    expect(showToast).toHaveBeenCalledWith({ title: TOAST });
    // The refresh brings Plex into the wallet
    rerender(page(['plex', 'netflix']));
    expect(screen.getByTestId('plex').dataset.open).toBe('');
  });

  it('says why when the URL couldn’t be made, and nothing arrives', async () => {
    vi.mocked(createPlexUrl).mockResolvedValue({ error: 'failed', ok: false });
    const page = (ids: ReadonlyArray<AppBrand>) => (
      <>
        <Wallet ids={ids}>
          {ids.map((id) => (
            <Head id={id} key={id} />
          ))}
        </Wallet>
        <PlexRow name="Plex" text="Not connected" toast={TOAST} />
      </>
    );
    const { rerender } = render(page(['netflix']));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Plex/ }));
    });
    expect(showToast).toHaveBeenCalledWith({
      title: 'That didn’t save. Try again.',
      tone: 'error',
    });
    rerender(page(['plex', 'netflix']));
    expect(screen.getByTestId('plex').dataset.open).toBeUndefined();
  });
});
