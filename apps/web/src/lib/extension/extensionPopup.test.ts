// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The extension's popup (apps/extension/popup.html + popup.js), run as the
 * extension runs it against a fake `chrome`: the consent screen names the
 * tvseri.es account a code links to before Continue may send anything.
 */

const EXTENSION = path.resolve(import.meta.dirname, '../../../../extension');

type Reply = unknown;
/** The worker's answer to the popup's check, per code */
let checkReply: (code: string) => Promise<Reply> = async () => null;
/** The worker's answer to Continue */
let linkReply: Reply = null;
/** What the popup asked the worker as it opened */
let opening: ReadonlyArray<unknown> = [];

type Keys = string | ReadonlyArray<string>;

/** A chrome.storage area in memory, so a test reads what the popup left */
const area = () => {
  const data = new Map<string, unknown>();
  const keysOf = (keys: Keys) => (typeof keys === 'string' ? [keys] : keys);
  return {
    data,
    get: vi.fn(async (keys: Keys) =>
      Object.fromEntries(
        keysOf(keys)
          .filter((key) => data.has(key))
          .map((key) => [key, data.get(key)]),
      ),
    ),
    remove: vi.fn(async (keys: Keys) => {
      for (const key of keysOf(keys)) {
        data.delete(key);
      }
    }),
    set: vi.fn(async (items: Readonly<Record<string, unknown>>) => {
      for (const [key, value] of Object.entries(items)) {
        data.set(key, value);
      }
    }),
  };
};
const local = area();
const session = area();

/** The popup closing itself: jsdom's own would end the test's window */
const close = vi.fn();

/** The worker: a failed link keeps why, as background.js does */
const sendMessage = vi.fn(
  async (
    message: Readonly<{ code: string; service: string; type: string }>,
  ) => {
    if (message.type === 'check') {
      return checkReply(message.code);
    }
    const reply = linkReply as { ok?: boolean; reason?: string } | null;
    if (reply && !reply.ok) {
      session.data.set(`failed:${message.service}`, reply.reason);
    }
    return linkReply;
  },
);

type StorageListener = (
  changes: Readonly<Record<string, { newValue?: unknown; oldValue?: unknown }>>,
  area: string,
) => void;
const storageListeners: Array<StorageListener> = [];

/** The popup's ports to the worker, newest last */
const ports: Array<{
  disconnect: () => void;
  name: string;
  posted: Array<unknown>;
}> = [];
const connect = vi.fn(({ name }: Readonly<{ name: string }>) => {
  const onDisconnect: Array<() => void> = [];
  let open = true;
  const port = {
    // The worker's end going away (it stopped), as the popup hears it
    disconnect: () => {
      open = false;
      for (const listener of onDisconnect) {
        listener();
      }
    },
    name,
    onDisconnect: {
      addListener: (listener: () => void) => onDisconnect.push(listener),
    },
    posted: [] as Array<unknown>,
    postMessage: (message: unknown) => {
      // As Chrome does on a port whose other end is gone
      if (!open) {
        throw new Error('Attempting to use a disconnected port object');
      }
      port.posted.push(message);
    },
  };
  ports.push(port);
  return port;
});
/** What the popup last told the worker it shows */
const shown = () => ports.at(-1)?.posted.at(-1);

const chrome = {
  runtime: { connect, sendMessage },
  storage: {
    local,
    onChanged: {
      addListener: (listener: StorageListener) =>
        storageListeners.push(listener),
    },
    session,
  },
};

beforeAll(async () => {
  Object.defineProperty(window, 'close', { configurable: true, value: close });
  const html = readFileSync(path.join(EXTENSION, 'popup.html'), 'utf8');
  document.body.innerHTML = new DOMParser().parseFromString(
    html,
    'text/html',
  ).body.innerHTML;
  vi.stubGlobal('chrome', chrome);
  // "Use another code" clears a result under a Web Lock, which jsdom lacks
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request: (_name: string, run: () => unknown) => run() },
  });
  await import(pathToFileURL(path.join(EXTENSION, 'popup.js')).href);
  await settle();
  opening = sendMessage.mock.calls.map(([message]) => message);
  document.querySelector<HTMLButtonElement>('button[value="netflix"]')?.click();
  await settle();
});

beforeEach(() => {
  vi.stubGlobal('chrome', chrome);
  sendMessage.mockClear();
  close.mockClear();
  // The popup remembers whether the last input was a key: start each test
  // from a touch
  document.dispatchEvent(new Event('pointerdown'));
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const input = () => document.querySelector<HTMLInputElement>('#code');
const line = () => document.querySelector('#account');
const note = () => document.querySelector('#status')?.textContent;
const continueButton = () =>
  document.querySelector<HTMLButtonElement>('#submit');

const type = (value: string) => {
  const field = input();
  if (field) {
    field.value = value;
    field.dispatchEvent(new Event('input'));
  }
};

describe('the consent screen’s account line', () => {
  it('names the account a full code links to, and only then lets Continue go', async () => {
    let answer: (reply: Reply) => void = () => undefined;
    checkReply = () =>
      new Promise((resolve) => {
        answer = resolve;
      });
    type('482');
    expect(sendMessage).not.toHaveBeenCalled();
    type('4829');
    expect(sendMessage).toHaveBeenCalledWith({
      code: '4829',
      service: 'netflix',
      type: 'check',
    });
    expect(line()?.textContent).toBe('Checking the code…');
    expect(continueButton()?.disabled).toBe(true);

    answer({ ok: true, username: '<i>nightowl</i>' });
    await settle();
    expect(line()?.textContent).toBe('Links to <i>nightowl</i> on tvseri.es');
    expect(line()?.querySelector('i')).toBeNull();
    expect(line()?.querySelector('b')?.textContent).toBe('<i>nightowl</i>');
    expect(continueButton()?.disabled).toBe(false);
  });

  it('describes the code field with it', () => {
    expect(input()?.getAttribute('aria-describedby')).toContain('account');
    expect(line()?.getAttribute('aria-live')).toBe('polite');
  });

  it('keeps Continue off for a bad code, with the bad-code note', async () => {
    checkReply = async () => ({ ok: false, reason: 'bad-code' });
    type('1111');
    await settle();
    expect(line()?.textContent).toBe('');
    expect(note()).toMatch(/That code isn’t valid/);
    expect(input()?.getAttribute('aria-invalid')).toBe('true');
    expect(continueButton()?.disabled).toBe(true);
  });

  it.each([
    [
      { ok: false, reason: 'rate-limited' },
      /^Too many tries\. Try again later\.$/,
    ],
    [{ ok: false, reason: 'unavailable' }, /couldn’t be reached/],
    [null, /couldn’t be reached/],
  ])('keeps Continue off when the site can’t say: %o', async (reply, text) => {
    checkReply = async () => reply;
    type('2222');
    await settle();
    expect(note()).toMatch(text);
    expect(continueButton()?.disabled).toBe(true);
    type('');
  });

  it('drops an answer for a code that was changed meanwhile', async () => {
    let answerFirst: (reply: Reply) => void = () => undefined;
    checkReply = () =>
      new Promise((resolve) => {
        answerFirst = resolve;
      });
    type('3333');
    checkReply = async () => ({ ok: false, reason: 'bad-code' });
    type('3334');
    await settle();
    answerFirst({ ok: true, username: 'someone' });
    await settle();
    expect(line()?.textContent).not.toMatch(/someone/);
    expect(continueButton()?.disabled).toBe(true);
  });

  it('clears the line when the code is no longer full', async () => {
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    type('4829');
    await settle();
    type('482');
    expect(line()?.textContent).toBe('');
    expect(continueButton()?.disabled).toBe(true);
  });

  it('shows the line again when the same code is entered over itself', async () => {
    checkReply = async () => ({ ok: false, reason: 'bad-code' });
    type('5555');
    await settle();
    sendMessage.mockClear();
    type('5555');
    await settle();
    // Not asked again (a wrong code counts against the limit), still said
    expect(sendMessage).not.toHaveBeenCalled();
    expect(note()).toMatch(/That code isn’t valid/);
    expect(continueButton()?.disabled).toBe(true);
  });

  it('turns Continue off when the link finds the code gone after its check', async () => {
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    type('6666');
    await settle();
    linkReply = { ok: false, reason: 'bad-code' };
    continueButton()?.click();
    await settle();
    await settle();
    expect(line()?.textContent).toBe('');
    expect(note()).toMatch(/That code isn’t valid/);
    expect(continueButton()?.disabled).toBe(true);
  });

  it('checks the code the site handed over before Continue may go', async () => {
    let answer: (reply: Reply) => void = () => undefined;
    checkReply = () =>
      new Promise((resolve) => {
        answer = resolve;
      });
    const pending = { at: Date.now(), code: '7777', service: 'netflix' };
    session.data.set('pending', pending);
    for (const listener of storageListeners) {
      listener({ pending: { newValue: pending } }, 'session');
    }
    await settle();
    await settle();
    expect(input()?.value).toBe('7777');
    expect(shown()).toEqual({ showing: '7777' });
    expect(sendMessage).toHaveBeenCalledWith({
      code: '7777',
      service: 'netflix',
      type: 'check',
    });
    expect(continueButton()?.disabled).toBe(true);
    answer({ ok: true, username: 'nightowl' });
    await settle();
    expect(line()?.textContent).toBe('Links to nightowl on tvseri.es');
    expect(continueButton()?.disabled).toBe(false);
  });
});

const retry = () => document.querySelector<HTMLButtonElement>('#retry');
const bar = () => document.querySelector<HTMLElement>('#closing');
const isShown = (selector: string) =>
  document.querySelector<HTMLElement>(selector)?.hidden === false;
const homeNote = () => document.querySelector('#home-status')?.textContent;
/** Which screen shows: the list or a service */
const screen = () =>
  document.querySelector<HTMLElement>('#home')?.hidden ? 'service' : 'home';
const done = () => document.querySelector<HTMLElement>('#done');

/** Back to the list with Cancel, then the service again */
const reopen = async (service = 'netflix') => {
  document.querySelector<HTMLButtonElement>('#cancel')?.click();
  await settle();
  await settle();
  document
    .querySelector<HTMLButtonElement>(`button[value="${service}"]`)
    ?.click();
  await settle();
  await settle();
};

describe('a check that can’t reach the site', () => {
  it('offers to check the same code again', async () => {
    checkReply = async () => ({ ok: false, reason: 'unavailable' });
    type('8888');
    await settle();
    expect(retry()?.hidden).toBe(false);
    expect(continueButton()?.disabled).toBe(true);

    checkReply = async () => ({ ok: true, username: 'nightowl' });
    sendMessage.mockClear();
    retry()?.click();
    await settle();
    expect(sendMessage).toHaveBeenCalledWith({
      code: '8888',
      service: 'netflix',
      type: 'check',
    });
    expect(line()?.textContent).toBe('Links to nightowl on tvseri.es');
    expect(retry()?.hidden).toBe(true);
    expect(document.activeElement).toBe(input());
    expect(continueButton()?.disabled).toBe(false);
  });

  it('offers no retry on a linked service’s screen', async () => {
    checkReply = async () => ({ ok: false, reason: 'unavailable' });
    type('8642');
    await settle();
    local.data.set('connections', {
      'https://www.tvseri.es': {
        at: 1,
        services: {
          prime: { linked: true, problem: false, profile: null, words: '' },
        },
        signedIn: true,
      },
    });
    document.querySelector<HTMLButtonElement>('#cancel')?.click();
    await settle();
    await settle();
    document.querySelector<HTMLButtonElement>('button[value="prime"]')?.click();
    await settle();
    await settle();
    expect(done()?.hidden).toBe(false);
    expect(retry()?.hidden).toBe(true);
    local.data.delete('connections');
    document.querySelector<HTMLButtonElement>('#back')?.click();
    await settle();
    await settle();
    document
      .querySelector<HTMLButtonElement>('button[value="netflix"]')
      ?.click();
    await settle();
    await settle();
  });

  it.each(['bad-code', 'rate-limited'])(
    'offers no retry for %s: a wrong code counts against the limit',
    async (reason) => {
      checkReply = async () => ({ ok: false, reason });
      type('9999');
      await settle();
      expect(retry()?.hidden).toBe(true);
      type('');
    },
  );
});

describe('the link’s outcome', () => {
  it('says why a link failed after the popup closed, once', async () => {
    session.data.set('failed:netflix', 'signed-out');
    await reopen();
    expect(note()).toMatch(/isn’t signed in to Netflix/);
    await reopen();
    expect(note()).toBe('');
  });

  // Disney+ is read in its own tab: its failures name Disney+, not tvseri.es
  it.each([
    [
      'site-not-loaded',
      'Disney+ didn’t load. Open disneyplus.com in this browser, then try again.',
    ],
    ['no-profile', 'Pick a profile on Disney+, then try again.'],
  ])('says why a Disney+ read failed: %s', async (reason, text) => {
    session.data.set('failed:disney', reason);
    await reopen('disney');
    expect(note()).toBe(text);
    await reopen();
  });

  it('says a failure it showed itself only then', async () => {
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    type('4321');
    await settle();
    linkReply = { ok: false, reason: 'signed-out' };
    continueButton()?.click();
    await settle();
    await settle();
    expect(note()).toMatch(/isn’t signed in to Netflix/);
    await reopen();
    expect(note()).toBe('');
  });

  // Both fail before the code is spent: the same code links once fixed
  it.each([
    [
      'signed-out',
      'This browser isn’t signed in to Netflix. Sign in on netflix.com, then try again.',
    ],
    [
      'test-read-failed',
      'Netflix didn’t answer the check. Try again in a moment.',
    ],
  ])(
    'lets Continue go again on the same code after %s',
    async (reason, text) => {
      await reopen();
      checkReply = async () => ({ ok: true, username: 'nightowl' });
      type('2460');
      await settle();
      linkReply = { ok: false, reason };
      continueButton()?.click();
      await settle();
      await settle();
      expect(note()).toBe(text);
      expect(input()?.value).toBe('2460');
      expect(continueButton()?.disabled).toBe(false);
      linkReply = { ok: true, profile: 'Alex' };
      sendMessage.mockClear();
      continueButton()?.click();
      await settle();
      await settle();
      // With the account it links to, kept for the next Sync now
      expect(sendMessage).toHaveBeenCalledWith({
        code: '2460',
        service: 'netflix',
        type: 'link',
        username: 'nightowl',
      });
      expect(done()?.hidden).toBe(false);
      session.data.delete('failed:netflix');
    },
  );

  /** A site request, linked with Continue; the clock is fake from Continue */
  const linkSiteRequest = async (code: string) => {
    const pending = { at: Date.now(), code, service: 'netflix' };
    session.data.set('pending', pending);
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    for (const listener of storageListeners) {
      listener({ pending: { newValue: pending } }, 'session');
    }
    await settle();
    await settle();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    linkReply = { ok: true, profile: 'Alex' };
    continueButton()?.click();
    await vi.advanceTimersByTimeAsync(0);
    // The worker drops the request it linked
    session.data.delete('pending');
    for (const listener of storageListeners) {
      listener({ pending: { oldValue: pending } }, 'session');
    }
    await vi.advanceTimersByTimeAsync(0);
  };

  // The site's request was the popup's reason to be open: once "linked" has
  // been seen, nothing is left to click away
  it('closes itself a moment after a site request links, reopening on the list', async () => {
    local.data.set('service', 'netflix');
    try {
      await linkSiteRequest('2468');
      expect(document.querySelector<HTMLElement>('#service')?.hidden).toBe(
        false,
      );
      expect(done()?.hidden).toBe(false);
      expect(close).not.toHaveBeenCalled();
      expect(note()).toBe('Closing in a moment');
      expect(bar()?.hidden).toBe(false);
      // Only the result while it goes, as the board draws it
      expect(isShown('#again')).toBe(false);
      expect(isShown('#back')).toBe(false);
      // Chrome may close it first, on a click elsewhere
      expect(local.data.has('service')).toBe(false);
      await vi.advanceTimersByTimeAsync(2900);
      expect(close).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(100);
      expect(close).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  // WCAG 2.2.1: a keyboard user is never timed out of the result
  it('never closes after a Continue made with the keyboard', async () => {
    local.data.set('service', 'netflix');
    const pending = { at: Date.now(), code: '2469', service: 'netflix' };
    session.data.set('pending', pending);
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    for (const listener of storageListeners) {
      listener({ pending: { newValue: pending } }, 'session');
    }
    await settle();
    await settle();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      linkReply = { ok: true, profile: 'Alex' };
      document.dispatchEvent(new Event('keydown'));
      continueButton()?.click();
      await vi.advanceTimersByTimeAsync(0);
      session.data.delete('pending');
      for (const listener of storageListeners) {
        listener({ pending: { oldValue: pending } }, 'session');
      }
      await vi.advanceTimersByTimeAsync(120_000);
      expect(close).not.toHaveBeenCalled();
      expect(done()?.hidden).toBe(false);
      expect(isShown('#again')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['pointerdown', 'keydown'])(
    'stays open on the done screen once the viewer acts: %s',
    async (type) => {
      try {
        await linkSiteRequest('2470');
        document.dispatchEvent(new Event(type));
        await vi.advanceTimersByTimeAsync(5000);
        expect(close).not.toHaveBeenCalled();
        expect(done()?.hidden).toBe(false);
        // It no longer closes, so nothing says it will, and the screen's
        // own ways on come back
        expect(note()).toBe('');
        expect(bar()?.hidden).toBe(true);
        expect(isShown('#again')).toBe(true);
        expect(isShown('#back')).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('stays on the done screen after a code typed by hand', async () => {
    await reopen();
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    type('2472');
    await settle();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      linkReply = { ok: true, profile: 'Alex' };
      continueButton()?.click();
      await vi.advanceTimersByTimeAsync(5000);
      expect(done()?.hidden).toBe(false);
      expect(close).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Cancel', () => {
  // The site's request is the popup's whole reason to be open: done with it,
  // the popup goes too, so the viewer never has to click away
  it('declines the site’s request and closes the popup', async () => {
    const pending = { at: Date.now(), code: '1357', service: 'netflix' };
    session.data.set('pending', pending);
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    for (const listener of storageListeners) {
      listener({ pending: { newValue: pending } }, 'session');
    }
    await settle();
    await settle();
    document.querySelector<HTMLButtonElement>('#cancel')?.click();
    await settle();
    await settle();
    expect(session.data.get('outcomes')).toMatchObject({
      '1357': { phase: 'declined' },
    });
    expect(session.data.has('pending')).toBe(false);
    // Chrome tells the popup of its own removal too
    for (const listener of storageListeners) {
      listener({ pending: { oldValue: pending } }, 'session');
    }
    expect(close).toHaveBeenCalledOnce();
  });

  // All services would leave the request waiting with the card waiting on
  // it: on a request's screen, Cancel is the one way back
  it('is the only way off a site request’s screen', async () => {
    const pending = { at: Date.now(), code: '1358', service: 'netflix' };
    session.data.set('pending', pending);
    for (const listener of storageListeners) {
      listener({ pending: { newValue: pending } }, 'session');
    }
    await settle();
    await settle();
    expect(document.querySelector<HTMLElement>('#back')?.hidden).toBe(true);
    session.data.delete('pending');
  });

  it('only goes back to the list when the viewer opened the service themselves', async () => {
    document
      .querySelector<HTMLButtonElement>('button[value="netflix"]')
      ?.click();
    await settle();
    await settle();
    document.querySelector<HTMLButtonElement>('#cancel')?.click();
    await settle();
    await settle();
    expect(close).not.toHaveBeenCalled();
    expect(document.querySelector<HTMLElement>('#service')?.hidden).toBe(true);
    expect(shown()).toEqual({ showing: null });
    document
      .querySelector<HTMLButtonElement>('button[value="netflix"]')
      ?.click();
    await settle();
    await settle();
  });
});

describe('the site’s Cancel', () => {
  const handOver = async (code: string) => {
    const pending = { at: Date.now(), code, service: 'netflix' };
    session.data.set('pending', pending);
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    for (const listener of storageListeners) {
      listener({ pending: { newValue: pending } }, 'session');
    }
    await settle();
    await settle();
    return pending;
  };
  const withdraw = (pending: unknown) => {
    session.data.delete('pending');
    for (const listener of storageListeners) {
      listener({ pending: { oldValue: pending } }, 'session');
    }
  };

  // The request the popup opened for is gone: so is its reason to be open
  it('closes the popup showing that request', async () => {
    withdraw(await handOver('1470'));
    await settle();
    expect(close).toHaveBeenCalledOnce();
  });

  // Half a link can't be taken back: its answer still shows
  it('leaves a popup that is sending it', async () => {
    const pending = await handOver('1471');
    let answer: (reply: Reply) => void = () => undefined;
    linkReply = new Promise((resolve) => {
      answer = resolve;
    });
    continueButton()?.click();
    await settle();
    withdraw(pending);
    await settle();
    expect(close).not.toHaveBeenCalled();
    answer({ ok: false, reason: 'signed-out' });
    await settle();
    await settle();
    await settle();
    // The failure is moot with the request gone: the list says why it shows
    expect(screen()).toBe('home');
    expect(homeNote()).toBe('Cancelled on tvseri.es.');
    session.data.delete('failed:netflix');
    await reopen();
  });

  // The card's code ran out: the viewer did nothing, so the popup says why
  // the request went rather than vanishing under them
  it('goes back to the list saying so when the site’s code ran out', async () => {
    const pending = await handOver('1472');
    session.data.set('outcomes', {
      '1472': { at: Date.now(), phase: 'gone' },
    });
    withdraw(pending);
    await settle();
    await settle();
    expect(close).not.toHaveBeenCalled();
    expect(screen()).toBe('home');
    expect(homeNote()).toBe('That code expired. Get a new one on tvseri.es.');
    session.data.delete('outcomes');
    await reopen();
  });
});

describe('a site request’s code running out', () => {
  // Without a site to cancel it (its tab closed), the popup would hold a
  // dead code that Continue can only fail with
  it('drops the request and goes back to the list, saying so, when the code expires', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const pending = {
        at: Date.now() - 5 * 60_000 + 1000,
        code: '1590',
        service: 'netflix',
      };
      session.data.set('pending', pending);
      checkReply = async () => ({ ok: true, username: 'nightowl' });
      for (const listener of storageListeners) {
        listener({ pending: { newValue: pending } }, 'session');
      }
      await vi.advanceTimersByTimeAsync(0);
      expect(input()?.value).toBe('1590');
      expect(close).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1000);
      expect(session.data.has('pending')).toBe(false);
      for (const listener of storageListeners) {
        listener({ pending: { oldValue: pending } }, 'session');
      }
      await vi.advanceTimersByTimeAsync(0);
      expect(close).not.toHaveBeenCalled();
      expect(screen()).toBe('home');
      expect(homeNote()).toBe('That code expired. Get a new one on tvseri.es.');
      expect(document.querySelector('#home-status')?.className).toContain(
        'warn',
      );
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('while it links', () => {
  it('holds Cancel and the code, marked so, until the answer', async () => {
    const cancel = () => document.querySelector<HTMLButtonElement>('#cancel');
    // The test before ends on the done screen
    await reopen();
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    type('1360');
    await settle();
    let answer: (reply: Reply) => void = () => undefined;
    linkReply = new Promise((resolve) => {
      answer = resolve;
    });
    continueButton()?.click();
    await settle();
    expect(continueButton()?.getAttribute('aria-busy')).toBe('true');
    expect(cancel()?.getAttribute('aria-disabled')).toBe('true');
    expect(input()?.readOnly).toBe(true);
    answer({ ok: false, reason: 'signed-out' });
    await settle();
    await settle();
    expect(cancel()?.hasAttribute('aria-disabled')).toBe(false);
    expect(input()?.readOnly).toBe(false);
    session.data.delete('failed:netflix');
    await reopen();
  });
});

describe('the consent line', () => {
  const sentence = () => document.querySelector('#disclosure')?.textContent;

  // Chrome's user data policy: what Continue sends is said before it
  it('says what Continue sends, and that a Disney+ tab may open, only for Disney+', async () => {
    await reopen('disney');
    expect(sentence()).toBe(
      'Connects Disney+ to tvseri.es, synced when you press Sync now there; this browser won’t ask again. Continue renews your sign-in in a Disney+ tab (maybe one opened in the background) and sends tvseri.es one lasting a few hours, encrypted; yours stays here.',
    );
    await reopen();
    expect(sentence()).toBe(
      'Connects Netflix to tvseri.es. Run the first sync there, then your history syncs every night. Continue sends your Netflix session once, encrypted; disconnecting deletes it.',
    );
  });
});

describe('a Sync now from the site', () => {
  const title = () => document.querySelector('#service-title')?.textContent;
  const sentence = () => document.querySelector('#disclosure')?.textContent;

  const arrive = async (request: Readonly<Record<string, unknown>>) => {
    const pending = {
      at: Date.now(),
      code: '5151',
      service: 'disney',
      ...request,
    };
    session.data.set('pending', pending);
    for (const listener of storageListeners) {
      listener({ pending: { newValue: pending } }, 'session');
    }
    await settle();
    await settle();
    return pending;
  };
  const leave = async (pending: unknown) => {
    session.data.delete('pending');
    for (const listener of storageListeners) {
      listener({ pending: { oldValue: pending } }, 'session');
    }
    await settle();
  };

  it('asks to sync, not to connect, when it needs Continue', async () => {
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    const pending = await arrive({ sync: true });
    expect(title()).toBe('Sync Disney+?');
    expect(sentence()).toBe(
      'Syncs Disney+ to tvseri.es now. Continue renews your sign-in in a Disney+ tab (maybe one opened in the background) and sends tvseri.es one lasting a few hours, encrypted; yours stays here.',
    );
    await leave(pending);
    close.mockClear();
  });

  // The worker runs it without Continue: the popup joins it and shows it
  it('shows a sync the worker runs without Continue, and that it’s syncing once linked', async () => {
    let answer: (reply: Reply) => void = () => undefined;
    sendMessage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const pending = await arrive({
      quiet: true,
      sync: true,
      username: 'nightowl',
    });
    expect(sentence()).toBe(
      'Syncing it to tvseri.es now. Your Disney+ sign-in is renewed in one of its tabs, and tvseri.es gets one that lasts a few hours, encrypted; yours stays in this browser.',
    );
    expect(title()).toBe('Syncing Disney+');
    expect(line()?.textContent).toBe('Links to nightowl on tvseri.es');
    expect(continueButton()?.textContent).toBe('Syncing…');
    // Joined, never checked again: the worker checked the account
    expect(sendMessage).toHaveBeenCalledWith({
      code: '5151',
      service: 'disney',
      type: 'link',
      username: 'nightowl',
    });
    expect(sendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'check' }),
    );
    // The worker drops the request it linked, then answers
    await leave(pending);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      answer({ ok: true, profile: 'Alex' });
      await vi.advanceTimersByTimeAsync(0);
      expect(title()).toBe('Disney+ is syncing');
      expect(done()?.textContent).toContain(
        'Alex’s history is syncing to tvseri.es. Follow it on its card there.',
      );
      await vi.advanceTimersByTimeAsync(20_000);
      expect(close).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
      close.mockClear();
    }
  });

  it('asks for Continue, saying why, when a sync without it fails', async () => {
    checkReply = async () => ({ ok: true, username: 'nightowl' });
    sendMessage.mockImplementationOnce(async () => {
      // The worker asks for Continue after all, then answers
      session.data.set('pending', {
        at: Date.now(),
        code: '5252',
        service: 'disney',
        sync: true,
      });
      session.data.set('failed:disney', 'signed-out');
      return { ok: false, reason: 'signed-out' };
    });
    await arrive({
      code: '5252',
      quiet: true,
      sync: true,
      username: 'nightowl',
    });
    await settle();
    expect(title()).toBe('Sync Disney+?');
    expect(note()).toBe(
      'This browser isn’t signed in to Disney+. Sign in on disneyplus.com, then try again.',
    );
    expect(continueButton()?.textContent).toBe('Continue');
    expect(continueButton()?.disabled).toBe(false);
    await leave(session.data.get('pending'));
    close.mockClear();
  });
});

describe('the member’s services, as the site says them', () => {
  const ORIGIN = 'https://www.tvseri.es';
  const LINKED = {
    linked: true,
    problem: false,
    profile: 'Robin',
    words: 'Syncing · Robin',
  };
  /** The worker keeping the site's answer, as Chrome tells the popup */
  const answer = async (value: unknown) => {
    local.data.set('connections', { [ORIGIN]: value });
    for (const listener of storageListeners) {
      listener({ connections: { newValue: { [ORIGIN]: value } } }, 'local');
    }
    await settle();
    await settle();
  };
  const signedIn = (services: Readonly<Record<string, unknown>>) => ({
    account: 'member-1',
    at: 1,
    services,
    signedIn: true,
  });
  const row = (id: string) =>
    document.querySelector(`button[value="${id}"] .st`);
  const openRow = async (id: string) => {
    document.querySelector<HTMLButtonElement>(`button[value="${id}"]`)?.click();
    await settle();
    await settle();
  };
  const toList = async () => {
    document.querySelector<HTMLButtonElement>('#back')?.click();
    document.querySelector<HTMLButtonElement>('#cancel')?.click();
    await settle();
    await settle();
  };
  const signInNote = () => document.querySelector<HTMLElement>('#signed-out');
  const heading = () => document.querySelector('#service-title')?.textContent;

  it('asks the worker for them as it opens', () => {
    expect(opening).toContainEqual({ type: 'connections' });
  });

  it('lists what the site says, never what this browser linked', async () => {
    local.data.set('results', {
      [ORIGIN]: { prime: { ok: true, profile: 'Alex' } },
    });
    await toList();
    await answer(
      signedIn({
        bbc: {
          linked: true,
          problem: true,
          profile: null,
          words: 'Signed out · reconnect',
        },
        netflix: LINKED,
        prime: { linked: false },
      }),
    );
    expect(row('netflix')?.textContent).toBe('Syncing · Robin');
    expect(row('netflix')?.className).toBe('st on');
    expect(row('bbc')?.className).toBe('st warn');
    expect(row('prime')).toBeNull();
    expect(signInNote()?.textContent).toBe('');
    local.data.delete('results');
  });

  it('keeps the focused row focused as an answer lands', async () => {
    document.querySelector<HTMLButtonElement>('button[value="bbc"]')?.focus();
    await answer(signedIn({ netflix: LINKED }));
    expect(document.activeElement).toBe(
      document.querySelector('button[value="bbc"]'),
    );
  });

  // Its cookie may not reach the site: nothing is worse than 0.5.5
  it('shows this browser’s own links when the site sees no session, asking to sign in', async () => {
    local.data.set('results', {
      [ORIGIN]: { prime: { ok: true, profile: 'Alex' } },
    });
    await answer({ at: 1, signedIn: false });
    expect(signInNote()?.getAttribute('aria-live')).toBe('polite');
    expect(signInNote()?.textContent).toBe(
      'Sign in to tvseri.es to see every computer’s connections.',
    );
    expect(row('prime')?.textContent).toBe('Linked from this browser · Alex');
    expect(row('netflix')).toBeNull();
    local.data.delete('results');
  });

  it('shows this browser’s own links before the site has answered, saying nothing more', async () => {
    local.data.set('results', {
      [ORIGIN]: { prime: { ok: true, profile: null } },
    });
    await answer(undefined);
    expect(signInNote()?.textContent).toBe('');
    expect(row('prime')?.textContent).toBe('Linked from this browser');
    local.data.delete('results');
  });

  it('opens a service linked from another computer on its linked screen', async () => {
    await answer(signedIn({ netflix: LINKED }));
    await openRow('netflix');
    expect(done()?.hidden).toBe(false);
    expect(heading()).toBe('Netflix is linked');
    expect(document.querySelector('#done-body')?.textContent).toMatch(
      /^Robin’s history/,
    );
  });

  it('goes back to the code once the site says it was disconnected', async () => {
    await answer(signedIn({ netflix: { linked: false } }));
    expect(done()?.hidden).toBe(true);
    expect(heading()).toBe('Connect Netflix?');
  });

  it('turns to the linked screen when the answer lands on an empty code', async () => {
    await answer(signedIn({ netflix: LINKED }));
    expect(done()?.hidden).toBe(false);
  });

  it('leaves a code being typed alone', async () => {
    await answer(signedIn({ netflix: { linked: false } }));
    type('12');
    await answer(signedIn({ netflix: LINKED }));
    expect(done()?.hidden).toBe(true);
    expect(input()?.value).toBe('12');
    type('');
    local.data.delete('connections');
    await toList();
    await openRow('netflix');
  });
});

describe('the port to the worker', () => {
  it('is the popup’s, opened as it opens', () => {
    expect(ports[0]?.name).toBe('popup');
  });

  // The worker stops when idle, which closes the port: it would no longer
  // know the popup is open
  it('connects again when the worker stops, saying what it shows', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      const before = ports.length;
      ports.at(-1)?.disconnect();
      // A request landing before the new port opens still takes the screen
      const pending = { at: Date.now(), code: '1620', service: 'netflix' };
      session.data.set('pending', pending);
      for (const listener of storageListeners) {
        listener({ pending: { newValue: pending } }, 'session');
      }
      await vi.advanceTimersByTimeAsync(0);
      expect(input()?.value).toBe('1620');
      expect(sendMessage).toHaveBeenCalledWith({
        code: '1620',
        service: 'netflix',
        type: 'check',
      });
      await vi.advanceTimersByTimeAsync(1000);
      expect(ports.length).toBe(before + 1);
      expect(shown()).toEqual({ showing: '1620' });
      session.data.delete('pending');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('the popup’s page', () => {
  it('is in UK English', () => {
    const page = new DOMParser().parseFromString(
      readFileSync(path.join(EXTENSION, 'popup.html'), 'utf8'),
      'text/html',
    );
    expect(page.documentElement.lang).toBe('en-GB');
  });
});
