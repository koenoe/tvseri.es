import { describe, expect, it } from 'vitest';

import { type PassFacts, passView, rowView } from './passView';

const ON: PassFacts = {
  connect: null,
  name: 'Netflix',
  running: false,
  scope: false,
  state: 'on',
  status: { at: 5, dot: 'receiving', text: 'Last sync ' },
};

const SIGNED_OUT: PassFacts = {
  ...ON,
  connect: 'Connect again',
  state: 'signed-out',
  status: { at: null, dot: 'need', text: 'Signed out' },
};

const browser = {
  confirming: false,
  extension: 'present',
  issuing: false,
  pairing: false,
  starting: false,
} as const;

describe('passView', () => {
  it('shows a live pass with its last sync', () => {
    expect(passView(ON, browser)).toEqual({
      reconnect: null,
      status: { at: 5, dot: 'receiving', text: 'Last sync ' },
      zone: 'live',
    });
  });

  it('asks how far back before a first sync, then shows the run', () => {
    const wait: PassFacts = { ...ON, state: 'wait' };
    expect(passView({ ...wait, scope: true }, browser).zone).toBe('scope');
    expect(passView({ ...wait, running: true }, browser).zone).toBe('syncing');
    // queued, or a member who can't press Sync now: the head says it
    expect(passView(wait, browser).zone).toBe('head');
  });

  it('keeps a running nightly on the live face: only the dot says it', () => {
    expect(passView({ ...ON, running: true }, browser).zone).toBe('live');
  });

  it('issues the pass while its link lands', () => {
    expect(passView(ON, { ...browser, issuing: true })).toEqual({
      reconnect: null,
      status: {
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
      zone: 'signed-out',
    });
    for (const extension of ['missing', 'outdated', 'unsupported'] as const) {
      expect(passView(SIGNED_OUT, { ...browser, extension })).toMatchObject({
        reconnect: 'elsewhere',
      });
    }
    expect(
      passView(SIGNED_OUT, { ...browser, extension: 'checking' }).reconnect,
    ).toBeNull();
  });

  it('says Syncing now from the press on, before the server does', () => {
    const pressed = { ...browser, starting: true };
    expect(passView(ON, pressed)).toEqual({
      reconnect: null,
      status: { at: null, dot: 'running', text: 'Syncing now' },
      zone: 'live',
    });
    expect(passView({ ...ON, state: 'wait' }, pressed).status.text).toBe(
      'First sync running',
    );
  });

  it('waits for the extension while a code is out', () => {
    expect(passView(SIGNED_OUT, { ...browser, pairing: true })).toMatchObject({
      reconnect: 'waiting',
      status: { at: null, dot: 'need', text: 'Signed out' },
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
