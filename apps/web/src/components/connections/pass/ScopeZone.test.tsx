// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SyncScopeChoice } from '@/lib/connections/syncScope';
import { defaultSince } from '@/lib/connections/syncScope';
import ScopeZone from './ScopeZone';

const synced = vi.fn<(scope: SyncScopeChoice) => void>();
vi.mock('../SyncNow', () => ({
  default: ({ scope }: Readonly<{ scope: () => SyncScopeChoice }>) => {
    const press = () => synced(scope());
    return (
      <button onClick={press} type="button">
        Sync now
      </button>
    );
  },
}));

const SCOPE = {
  choices: [],
  resumeFrom: null,
  total: null,
  words: { everything: 'Everything', since: 'Since', title: 'How far back' },
} as const;

afterEach(() => {
  vi.useRealTimers();
});

describe('ScopeZone', () => {
  it('syncs from the day it shows, on a page left open past midnight', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const opened = new Date(2026, 11, 19, 23, 50).getTime();
    vi.setSystemTime(opened);
    render(
      <ScopeZone
        choice={null}
        everything={undefined}
        fresh={false}
        onChoice={vi.fn()}
        scope={SCOPE as never}
        syncing={false}
      />,
    );
    vi.setSystemTime(opened + 60 * 60 * 1000);
    await userEvent.click(screen.getByRole('button', { name: 'Sync now' }));
    expect(synced).toHaveBeenCalledWith({
      kind: 'since',
      since: defaultSince(opened, null),
    });
  });
});
