import { existsSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

const NETFLIX = { name: 'Netflix', site: 'netflix.com' } as const;

import {
  type ChromeRuntime,
  EXTENSION_IDS,
  linkFailureText,
  pingExtension,
  REQUEST_PHASES,
  readRequestState,
  sendLinkCode,
} from './extension';

/** A fake `chrome.runtime`: `answer` replies per extension id (undefined: never) */
const runtimeOf = (
  answer: (id: string, message: unknown) => unknown,
  lastError?: Readonly<{ message: string }>,
): ChromeRuntime => {
  const runtime: { lastError?: Readonly<{ message: string }> } & ChromeRuntime =
    {
      sendMessage: (id, message, reply) => {
        const value = answer(id, message);
        if (value === undefined) {
          return;
        }
        queueMicrotask(() => {
          runtime.lastError = lastError;
          reply(value);
          runtime.lastError = undefined;
        });
      },
    };
  return runtime;
};

const ID = EXTENSION_IDS[0] ?? '';

afterEach(() => {
  vi.useRealTimers();
});

describe('pingExtension', () => {
  it('finds the extension and the services it can connect', async () => {
    const runtime = runtimeOf((_id, message) =>
      (message as { type: string }).type === 'ping'
        ? { installed: true, services: ['netflix'], version: '0.3.0' }
        : undefined,
    );
    expect(await pingExtension(runtime)).toEqual({
      id: ID,
      services: ['netflix'],
      version: '0.3.0',
    });
  });

  it('asks the store’s id first, so its install wins over a hand-loaded one', async () => {
    const STORE_ID = 'gnejijlljabmdidklojkipaflnpameok';
    const runtime = runtimeOf((id, message) =>
      (message as { type: string }).type === 'ping'
        ? { installed: true, services: ['netflix'], version: id }
        : undefined,
    );
    expect(await pingExtension(runtime)).toEqual({
      id: STORE_ID,
      services: ['netflix'],
      version: STORE_ID,
    });
  });

  it('still finds the hand-loaded build (the localhost dev copy)', async () => {
    const DEV_ID = 'midgpplaihphccejepaigffjjlbcjkmc';
    const runtime = runtimeOf((id, message) =>
      id === DEV_ID && (message as { type: string }).type === 'ping'
        ? { installed: true, services: ['netflix'], version: '0.3.1' }
        : null,
    );
    expect(await pingExtension(runtime)).toEqual({
      id: DEV_ID,
      services: ['netflix'],
      version: '0.3.1',
    });
  });

  it('is missing without chrome.runtime', async () => {
    expect(await pingExtension(null)).toBeNull();
  });

  it('is missing when Chrome reports no such extension', async () => {
    const runtime = runtimeOf(() => null, {
      message: 'Could not establish connection. Receiving end does not exist.',
    });
    expect(await pingExtension(runtime)).toBeNull();
  });

  it('is missing when sending throws', async () => {
    const runtime: ChromeRuntime = {
      sendMessage: () => {
        throw new Error('Invalid extension id');
      },
    };
    expect(await pingExtension(runtime)).toBeNull();
  });

  it('is missing when nothing answers in time', async () => {
    vi.useFakeTimers();
    const found = pingExtension(runtimeOf(() => undefined));
    await vi.advanceTimersByTimeAsync(5000);
    expect(await found).toBeNull();
  });

  it('ignores an answer that isn’t a ping reply', async () => {
    expect(await pingExtension(runtimeOf(() => ({ hello: 1 })))).toBeNull();
  });
});

describe('sendLinkCode', () => {
  it('hands the code to the extension and reads its answer', async () => {
    const sendMessage = vi.fn((_id: string, _message: unknown, reply) =>
      reply({ ok: true, profile: 'Koen' }),
    );
    const reply = await sendLinkCode({ sendMessage }, ID, '4829', 'netflix');
    expect(sendMessage).toHaveBeenCalledWith(
      ID,
      { code: '4829', service: 'netflix', type: 'link' },
      expect.any(Function),
    );
    expect(reply).toEqual({ ok: true, profile: 'Koen' });
  });

  it('passes a refusal on with its reason', async () => {
    const runtime = runtimeOf(() => ({ ok: false, reason: 'signed-out' }));
    expect(await sendLinkCode(runtime, ID, '4829', 'netflix')).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('passes on that the extension waits for the viewer to confirm', async () => {
    const runtime = runtimeOf(() => ({ ok: false, reason: 'pending-consent' }));
    expect(await sendLinkCode(runtime, ID, '4829', 'netflix')).toEqual({
      ok: false,
      reason: 'pending-consent',
    });
  });

  it('answers null on a timeout: the poll decides, not this', async () => {
    vi.useFakeTimers();
    const reply = sendLinkCode(
      runtimeOf(() => undefined),
      ID,
      '4829',
      'netflix',
    );
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await reply).toBeNull();
  });
});

describe('readRequestState: the one adapter for the extension’s word on a code', () => {
  const answer = (reply: unknown) =>
    readRequestState(
      runtimeOf(() => reply),
      ID,
      '4829',
    );

  it('reads what 0.5.2 and older say: waiting, declined, gone', async () => {
    for (const state of ['waiting', 'declined', 'gone'] as const) {
      expect(await answer({ state })).toEqual({ state });
    }
  });

  it('reads 0.5.3’s phase over its state: open, sending, linked, replaced', async () => {
    expect(await answer({ phase: 'open', state: 'waiting' })).toEqual({
      state: 'open',
    });
    expect(await answer({ phase: 'sending', state: 'gone' })).toEqual({
      state: 'sending',
    });
    for (const phase of ['linked', 'replaced'] as const) {
      expect(await answer({ phase, state: 'gone' })).toEqual({ state: phase });
    }
  });

  it('reads a failure with its reason, or as a failure it can’t name', async () => {
    expect(
      await answer({ phase: 'failed', reason: 'signed-out', state: 'waiting' }),
    ).toEqual({ reason: 'signed-out', state: 'failed' });
    expect(
      await answer({ phase: 'failed', reason: 'gremlins', state: 'gone' }),
    ).toEqual({ reason: null, state: 'failed' });
    expect(await answer({ phase: 'failed', state: 'gone' })).toEqual({
      reason: null,
      state: 'failed',
    });
  });

  it('falls back to the state for a phase newer than this site', async () => {
    expect(await answer({ phase: 'pondering', state: 'waiting' })).toEqual({
      state: 'waiting',
    });
  });

  it('reads anything else as an answer it can’t give', async () => {
    expect(await answer({ state: 'thinking' })).toBeNull();
    expect(await answer({})).toBeNull();
    expect(await answer(undefined)).toBeNull();
  });
});

/** The extension's own list (0.5.3 on): the web never imports it */
const CONSENT_JS = new URL('../../../../extension/consent.js', import.meta.url);

const consentSource = existsSync(CONSENT_JS)
  ? readFileSync(CONSENT_JS, 'utf8')
  : '';

// Runs once the extension's 0.5.3 (its phases) is on the same branch
describe.runIf(consentSource.includes('REQUEST_PHASES'))(
  'the request phases',
  () => {
    it('are the extension’s, in its order', () => {
      const source = consentSource;
      const list = /export const REQUEST_PHASES = \[([^\]]*)\]/.exec(
        source,
      )?.[1];
      const phases = [...(list ?? '').matchAll(/'([a-z-]+)'/g)].map(
        ([, phase]) => phase,
      );
      expect(phases).toEqual([...REQUEST_PHASES]);
    });
  },
);

describe('linkFailureText', () => {
  it('says what the extension’s popup says, word for word', () => {
    // The extension has no build step, so it keeps its own copy: three
    // lines as they are, four built from the service's name and sign-in site
    const popup = readFileSync(
      new URL('../../../../extension/popup.js', import.meta.url),
      'utf8',
    );
    const text = linkFailureText(NETFLIX);
    for (const reason of ['bad-code', 'rate-limited', 'unavailable'] as const) {
      expect(popup, reason).toContain(`'${text[reason]}'`);
    }
    for (const reason of [
      'no-profile',
      'signed-out',
      'site-not-loaded',
      'test-read-failed',
    ] as const) {
      const template = new RegExp(`'${reason}': \`([^\`]*)\``).exec(popup)?.[1];
      expect(
        template
          ?.replace(/\$\{name\}/g, NETFLIX.name)
          .replace(/\$\{signIn\}/g, NETFLIX.site),
        reason,
      ).toBe(text[reason]);
    }
  });

  // The API's limit is ten wrong codes an hour per address, typos included
  it('says when to try again after too many wrong codes', () => {
    expect(linkFailureText(NETFLIX)['rate-limited']).toBe(
      'Too many tries. Try again later.',
    );
  });

  it('names the service and where to sign in to it', () => {
    expect(linkFailureText(NETFLIX)['signed-out']).toBe(
      'This browser isn’t signed in to Netflix. Sign in on netflix.com, then try again.',
    );
  });
});
