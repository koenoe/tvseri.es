// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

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

const chrome = {
  runtime: { sendMessage },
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
  const html = readFileSync(path.join(EXTENSION, 'popup.html'), 'utf8');
  document.body.innerHTML = new DOMParser().parseFromString(
    html,
    'text/html',
  ).body.innerHTML;
  vi.stubGlobal('chrome', chrome);
  // A link the site asked for closes the popup 1.5 s on: never jsdom's window
  vi.spyOn(window, 'close').mockImplementation(() => undefined);
  // "Use another code" clears a result under a Web Lock, which jsdom lacks
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request: (_name: string, run: () => unknown) => run() },
  });
  await import(pathToFileURL(path.join(EXTENSION, 'popup.js')).href);
  await settle();
  document.querySelector<HTMLButtonElement>('button[value="netflix"]')?.click();
  await settle();
});

beforeEach(() => {
  vi.stubGlobal('chrome', chrome);
  sendMessage.mockClear();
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

    answer({ ok: true, username: '<i>jemoeder</i>' });
    await settle();
    expect(line()?.textContent).toBe('Links to <i>jemoeder</i> on tvseri.es');
    expect(line()?.querySelector('i')).toBeNull();
    expect(line()?.querySelector('b')?.textContent).toBe('<i>jemoeder</i>');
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
    checkReply = async () => ({ ok: true, username: 'jemoeder' });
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
    checkReply = async () => ({ ok: true, username: 'jemoeder' });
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
    expect(sendMessage).toHaveBeenCalledWith({
      code: '7777',
      service: 'netflix',
      type: 'check',
    });
    expect(continueButton()?.disabled).toBe(true);
    answer({ ok: true, username: 'jemoeder' });
    await settle();
    expect(line()?.textContent).toBe('Links to jemoeder on tvseri.es');
    expect(continueButton()?.disabled).toBe(false);
  });
});

const retry = () => document.querySelector<HTMLButtonElement>('#retry');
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

    checkReply = async () => ({ ok: true, username: 'jemoeder' });
    sendMessage.mockClear();
    retry()?.click();
    await settle();
    expect(sendMessage).toHaveBeenCalledWith({
      code: '8888',
      service: 'netflix',
      type: 'check',
    });
    expect(line()?.textContent).toBe('Links to jemoeder on tvseri.es');
    expect(retry()?.hidden).toBe(true);
    expect(document.activeElement).toBe(input());
    expect(continueButton()?.disabled).toBe(false);
  });

  it('offers no retry on a linked service’s screen', async () => {
    checkReply = async () => ({ ok: false, reason: 'unavailable' });
    type('8642');
    await settle();
    local.data.set('results', {
      'https://www.tvseri.es': { prime: { ok: true, profile: null } },
    });
    document.querySelector<HTMLButtonElement>('#cancel')?.click();
    await settle();
    await settle();
    document.querySelector<HTMLButtonElement>('button[value="prime"]')?.click();
    await settle();
    await settle();
    expect(done()?.hidden).toBe(false);
    expect(retry()?.hidden).toBe(true);
    local.data.delete('results');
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
    checkReply = async () => ({ ok: true, username: 'jemoeder' });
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

  it('stays on the done screen when the worker drops the site’s request', async () => {
    const pending = { at: Date.now(), code: '2468', service: 'netflix' };
    session.data.set('pending', pending);
    checkReply = async () => ({ ok: true, username: 'jemoeder' });
    for (const listener of storageListeners) {
      listener({ pending: { newValue: pending } }, 'session');
    }
    await settle();
    await settle();
    linkReply = { ok: true, profile: 'Koen' };
    continueButton()?.click();
    await settle();
    session.data.delete('pending');
    for (const listener of storageListeners) {
      listener({ pending: { oldValue: pending } }, 'session');
    }
    await settle();
    await settle();
    expect(document.querySelector<HTMLElement>('#service')?.hidden).toBe(false);
    expect(done()?.hidden).toBe(false);
  });
});

describe('while it links', () => {
  it('holds Cancel and the code, marked so, until the answer', async () => {
    const cancel = () => document.querySelector<HTMLButtonElement>('#cancel');
    // The test before ends on the done screen
    await reopen();
    checkReply = async () => ({ ok: true, username: 'jemoeder' });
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

describe('after a link', () => {
  const close = vi.fn();

  beforeEach(() => {
    vi.spyOn(window, 'close').mockImplementation(close);
    close.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.spyOn(window, 'close').mockImplementation(() => undefined);
  });

  /** The site's request, as the worker hands it over */
  const request = async (code: string) => {
    const pending = { at: Date.now(), code, service: 'netflix' };
    session.data.set('pending', pending);
    for (const listener of storageListeners) {
      listener({ pending: { newValue: pending } }, 'session');
    }
    await settle();
    await settle();
  };

  /** Continue, then 1.5 s with nothing pressed */
  const linkAndWait = async (reply: Reply) => {
    linkReply = reply;
    vi.useFakeTimers();
    continueButton()?.click();
    await vi.advanceTimersByTimeAsync(1500);
    vi.useRealTimers();
    session.data.delete('pending');
    session.data.delete('failed:netflix');
  };

  it('closes the popup once the site’s request is linked, back to its card', async () => {
    checkReply = async () => ({ ok: true, username: 'jemoeder' });
    await request('1357');
    await linkAndWait({ ok: true, profile: 'Koen' });
    expect(done()?.hidden).toBe(false);
    expect(close).toHaveBeenCalledOnce();
    await reopen();
  });

  it('stays open when the link fails, its reason and Continue still there', async () => {
    checkReply = async () => ({ ok: true, username: 'jemoeder' });
    await request('1358');
    await linkAndWait({ ok: false, reason: 'signed-out' });
    expect(note()).toMatch(/isn’t signed in to Netflix/);
    expect(close).not.toHaveBeenCalled();
    await reopen();
  });

  it('stays open after a code typed in by hand', async () => {
    checkReply = async () => ({ ok: true, username: 'jemoeder' });
    type('1359');
    await settle();
    await linkAndWait({ ok: true, profile: 'Koen' });
    expect(done()?.hidden).toBe(false);
    expect(close).not.toHaveBeenCalled();
    await reopen();
  });
});

describe('the consent line', () => {
  const sentence = () => document.querySelector('#disclosure')?.textContent;

  it('says a Disney+ tab may open in the background, and only for Disney+', async () => {
    await reopen('disney');
    expect(sentence()).toBe(
      'Sends your Disney+ sign-in to tvseri.es once, encrypted, to read your viewing history. Disconnect deletes it. A Disney+ tab may open in the background while it reads.',
    );
    await reopen();
    expect(sentence()).toBe(
      'Sends your Netflix sign-in to tvseri.es once, encrypted, to read your viewing history. Disconnect deletes it.',
    );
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
