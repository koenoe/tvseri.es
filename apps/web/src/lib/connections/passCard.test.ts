import type { ConnectionSummary } from '@tvseri.es/schemas';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { cardOf } = await import('./passCard');

const LINKED: ConnectionSummary = {
  lastSyncedAt: 1_000,
  profileName: 'Robin',
  service: 'netflix',
  status: 'ok',
  sync: null,
  unresolvedCount: 0,
};

const SIGNED_OUT: ConnectionSummary = { ...LINKED, status: 'signed-out' };

describe('cardOf for the web', () => {
  it('words a signed-out pass as the web does: this browser, then connect again', () => {
    const card = cardOf('netflix', SIGNED_OUT, undefined, null, {
      client: 'web',
    });
    expect(card.reconnect).toBe(
      'Netflix signed this browser out, so your history has stopped syncing. On netflix.com, sign in and switch to your profile, then connect again.',
    );
    expect(card.connect).toBe('Connect again');
    expect(card.status.dot).toBe('need');
  });

  it('never hands the web the app’s sign-in or steps', () => {
    const card = cardOf('netflix', undefined, undefined, null, {
      client: 'web',
    });
    expect(card.signIn).toBeNull();
    expect(card.steps).toEqual([]);
  });

  it('keeps a manual-sync service’s link and Sync now: the extension runs it', () => {
    const card = cardOf(
      'disney',
      { ...LINKED, service: 'disney' },
      undefined,
      null,
      { client: 'web' },
    );
    expect(card.state).toBe('on');
    expect(card.note).toBeNull();
    expect(card.syncNow).toBe('Sync now');
  });

  it('leaves the app’s card as it was', () => {
    const card = cardOf('netflix', SIGNED_OUT, undefined, null);
    expect(card.reconnect).not.toContain('this browser');
    expect(card.signIn).not.toBeNull();
  });
});

// A live pass's page: "How far back · From {day} to today" (`passes-spec` §1.3)
describe('cardOf, how far back a live pass read', () => {
  const RUN: NonNullable<ConnectionSummary['sync']> = {
    error: null,
    films: 0,
    finishedAt: 2_000,
    nightly: false,
    notThisShow: 0,
    requestedAt: 1_500,
    skipped: 0,
    stalled: false,
    state: 'ok',
    unresolved: 0,
    unresolvedOverflow: 0,
    written: 0,
  };

  it('says the link’s kept day, over its first run’s', () => {
    const card = cardOf(
      'netflix',
      {
        ...LINKED,
        firstSince: 5,
        sync: { ...RUN, since: 9 },
      },
      undefined,
    );
    expect(card.sync?.since).toEqual({
      at: 5,
      line: 'From {day} to today.',
      title: 'How far back',
    });
  });

  it('falls back to the first run’s record on a link from before the day was kept', () => {
    const card = cardOf(
      'netflix',
      {
        ...LINKED,
        sync: { ...RUN, since: 9 },
      },
      undefined,
    );
    expect(card.sync?.since?.at).toBe(9);
    expect(cardOf('netflix', LINKED, undefined).sync?.since).toBeNull();
  });
});
