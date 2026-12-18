import type { AppConnectionCard } from '@tvseri.es/schemas';

import type { ExtensionCheck } from '@/lib/extension/extension';
import { runningWords } from './passHead';
import { issuingLine, PASS_WORDS } from './passWords';

/**
 * A pass as this browser draws it (`passes-spec` §1.1): the server's card
 * (`cardOf`, the web's words), plus only what the browser knows: the
 * extension, a code out with it, a link landing before the server shows it.
 */

/** The line under the name: a mark, a few words, the moment after them */
export type HeadStatus = Readonly<
  Pick<AppConnectionCard['status'], 'at' | 'dot' | 'text'>
>;

/** The card's fields the browser's choices read */
export type PassFacts = Readonly<{
  connect: string | null;
  name: string;
  /** A run is under way */
  running: boolean;
  /** How far back is asked: a first sync still to start */
  scope: boolean;
  state: AppConnectionCard['state'];
  status: HeadStatus;
}>;

export type PassBrowser = Readonly<{
  /** The extension's popup has the code */
  confirming: boolean;
  extension: ExtensionCheck;
  /** The link landed; the server's card isn't here yet */
  issuing: boolean;
  /** A code is out with the extension */
  pairing: boolean;
  /** Sync now was pressed; the server's card doesn't say so yet */
  starting: boolean;
}>;

/**
 * The body under the head. `head`: nothing more to show (a first sync
 * queued, or one this member can't start); `live` keeps a nightly run on
 * its face, the dot saying it
 */
export type PassZone =
  | 'head'
  | 'issuing'
  | 'live'
  | 'scope'
  | 'signed-out'
  | 'syncing';

export type PassView = Readonly<{
  /**
   * A signed-out pass's way back: `button` (Connect again),
   * `waiting` (a code with the extension), `elsewhere` (this browser can't
   * link: the body says where)
   */
  reconnect: 'button' | 'elsewhere' | 'waiting' | null;
  status: HeadStatus;
  zone: PassZone;
}>;

const zoneOf = (facts: PassFacts): PassZone => {
  if (facts.state === 'signed-out') {
    return 'signed-out';
  }
  if (facts.state === 'on') {
    return 'live';
  }
  if (facts.running) {
    return 'syncing';
  }
  return facts.scope ? 'scope' : 'head';
};

const reconnectOf = (
  facts: PassFacts,
  browser: PassBrowser,
): PassView['reconnect'] => {
  if (facts.state !== 'signed-out') {
    return null;
  }
  if (browser.pairing) {
    return 'waiting';
  }
  if (browser.extension === 'checking') {
    return null;
  }
  return browser.extension === 'present' && facts.connect !== null
    ? 'button'
    : 'elsewhere';
};

export function passView(facts: PassFacts, browser: PassBrowser): PassView {
  if (browser.issuing) {
    return {
      reconnect: null,
      status: {
        at: null,
        dot: 'wait',
        text: issuingLine(facts.name),
      },
      zone: 'issuing',
    };
  }
  return {
    reconnect: reconnectOf(facts, browser),
    status:
      browser.starting && facts.state !== 'signed-out'
        ? { at: null, dot: 'running', text: runningWords(facts.state) }
        : facts.status,
    zone: zoneOf(facts),
  };
}

/** A service not connected: its row in the list, and whether it opens */
export function rowView(
  /** The extension's answer for this service (`outdated`: its version can't link it) */
  extension: ExtensionCheck,
  pairing: boolean,
): Readonly<{ dot: 'running' | null; opens: boolean; text: string }> {
  if (pairing) {
    return { dot: 'running', opens: true, text: PASS_WORDS.waiting };
  }
  if (extension === 'outdated') {
    return { dot: null, opens: false, text: PASS_WORDS.needsUpdate };
  }
  return {
    dot: null,
    opens: extension === 'present',
    text: PASS_WORDS.notConnected,
  };
}
