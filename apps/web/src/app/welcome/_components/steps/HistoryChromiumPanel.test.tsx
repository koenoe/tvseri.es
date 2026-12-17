// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ConnectionStatus } from '@tvseri.es/schemas';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { webCardOf } from '@/lib/connections/passCard';
import { stubDialogs } from '@/test/dialogs';
import { EMPTY_WELCOME_CONNECTIONS } from '../../_lib/types';
import HistoryChromiumPanel from './HistoryChromiumPanel';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/lib/connections/actions', () => ({}));

const NOT_CONNECTED: ConnectionStatus = {
  connected: false,
  lastSyncedAt: null,
  latest: null,
  profileName: null,
  recent: [],
  resumeFrom: null,
  status: null,
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
};

const CONNECTIONS = {
  ...EMPTY_WELCOME_CONNECTIONS,
  services: {
    netflix: {
      card: webCardOf('netflix', NOT_CONNECTED, undefined, null),
      status: null,
    },
  },
};

const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
  init?.method === 'POST'
    ? Response.json(
        { code: '4829', expiresAt: Date.now() + 600_000 },
        { status: 201 },
      )
    : Response.json(NOT_CONNECTED),
);

/** The extension installed here, with no Netflix session to hand over */
const sendMessage = (
  _id: string,
  message: { type: string },
  reply: (answer: unknown) => void,
) =>
  reply(
    message.type === 'ping'
      ? { installed: true, services: ['netflix'], version: '0.5.6' }
      : { ok: false, reason: 'signed-out' },
  );

beforeAll(stubDialogs);

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('chrome', { runtime: { sendMessage } });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('HistoryChromiumPanel', () => {
  // The passes release took the dialog off this page: the button only set
  // the hash, and nothing opened
  it('How it works in the connect step opens over it; closing leaves the code out', async () => {
    const user = userEvent.setup();
    render(
      <HistoryChromiumPanel connections={CONNECTIONS} picked={[]} shown={6} />,
    );
    await user.click(await screen.findByRole('button', { name: /^Netflix/ }));
    const opener = await screen.findByRole('button', { name: /^How it works/ });

    await user.click(opener);
    expect(
      await screen.findByRole('dialog', { name: 'How it works' }),
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    expect(document.activeElement).toBe(opener);
    expect(screen.getByText('Your code: 4 8 2 9')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE'),
    ).toBe(false);
  });
});
