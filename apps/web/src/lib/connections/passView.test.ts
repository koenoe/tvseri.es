import { describe, expect, it } from 'vitest';

import { type PassFacts, passView, rowView } from './passView';

const ON: PassFacts = {
  connect: null,
  name: 'Netflix',
  pill: { tone: 'connected', word: 'Connected' },
  running: false,
  scope: false,
  state: 'on',
  status: { after: ' · Robin', at: 5, dot: 'none', text: 'Last sync ' },
};

const SIGNED_OUT: PassFacts = {
  ...ON,
  connect: 'Connect again',
  pill: null,
  state: 'signed-out',
  status: {
    after: null,
    at: null,
    dot: 'need',
    text: 'Signed out · reconnect',
  },
};

const browser = {
  confirming: false,
  extension: 'present',
  issuing: false,
  pairing: false,
} as const;

describe('passView', () => {
  it('shows a live pass with its pill and the server’s line', () => {
    expect(passView(ON, browser)).toEqual({
      reconnect: null,
      slot: 'pill',
      status: ON.status,
      zone: 'live',
    });
  });

  it('asks how far back before a first sync, then shows the run', () => {
    const wait: PassFacts = { ...ON, pill: null, state: 'wait' };
    expect(passView({ ...wait, scope: true }, browser).zone).toBe('scope');
    expect(passView({ ...wait, running: true }, browser).zone).toBe('syncing');
    // queued, or a member who can't press Sync now: the head says it
    expect(passView(wait, browser).zone).toBe('head');
    expect(passView(wait, browser).slot).toBeNull();
  });

  it('keeps a running nightly on the live face: only the dot says it', () => {
    expect(passView({ ...ON, running: true }, browser).zone).toBe('live');
  });

  it('issues the pass while its link lands', () => {
    expect(passView(ON, { ...browser, issuing: true })).toEqual({
      reconnect: null,
      slot: null,
      status: {
        after: null,
        at: null,
        dot: 'wait',
        text: 'Connecting Netflix…',
      },
      zone: 'issuing',
    });
  });

  it('offers Connect again only where this browser can link', () => {
    expect(passView(SIGNED_OUT, browser)).toMatchObject({
      reconnect: 'button',
      slot: 'connect',
      zone: 'signed-out',
    });
    for (const extension of ['missing', 'outdated', 'unsupported'] as const) {
      expect(passView(SIGNED_OUT, { ...browser, extension })).toMatchObject({
        reconnect: 'elsewhere',
        slot: null,
      });
    }
    expect(
      passView(SIGNED_OUT, { ...browser, extension: 'checking' }).slot,
    ).toBeNull();
  });

  it('waits for the extension while a code is out, the slot empty', () => {
    expect(passView(SIGNED_OUT, { ...browser, pairing: true })).toMatchObject({
      reconnect: 'waiting',
      slot: null,
      status: SIGNED_OUT.status,
    });
  });
});

describe('rowView', () => {
  it('says not connected, and opens where the extension can link', () => {
    expect(rowView('present', false)).toEqual({
      dot: null,
      opens: true,
      text: 'Not connected',
    });
    expect(rowView('missing', false).opens).toBe(false);
    expect(rowView('unsupported', false).opens).toBe(false);
  });

  it('waits for the member in the extension while a code is out', () => {
    expect(rowView('present', true)).toEqual({
      dot: 'running',
      opens: true,
      text: 'Waiting for you in the extension',
    });
  });

  it('holds back a service this extension can’t link yet', () => {
    expect(rowView('outdated', false)).toEqual({
      dot: null,
      opens: false,
      text: 'Needs the extension’s update',
    });
  });
});
