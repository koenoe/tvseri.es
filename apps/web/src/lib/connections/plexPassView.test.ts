import { describe, expect, it } from 'vitest';

import { plexPassView, plexStatusOf } from './plexPassView';

const AT = 1_762_000_000_000;

const facts = (
  over: Partial<Parameters<typeof plexPassView>[0]> = {},
): Parameters<typeof plexPassView>[0] => ({
  lastReceivedAt: AT,
  paused: false,
  urlWorks: true,
  ...over,
});

describe('plexStatusOf', () => {
  it('words the line per state; only receiving carries its moment', () => {
    expect(plexStatusOf('on', AT)).toEqual({
      after: null,
      at: AT,
      dot: 'receiving',
      strong: true,
      text: 'Receiving · last scrobble ',
    });
    expect(plexStatusOf('wait', null)).toMatchObject({
      at: null,
      dot: 'wait',
      text: 'Waiting for the first scrobble',
    });
    expect(plexStatusOf('paused', AT)).toMatchObject({
      at: null,
      dot: 'paused',
      strong: false,
    });
    // A refused URL needs the member: the danger dot, no moment
    expect(plexStatusOf('broken', AT)).toMatchObject({
      at: null,
      dot: 'need',
      text: 'This URL isn’t working · create a new URL',
    });
    expect(plexStatusOf('none', null)).toMatchObject({
      dot: 'none',
      text: 'Not connected',
    });
  });
});

describe('plexPassView', () => {
  it('receiving: Connected, the live face, the URL with New URL on the page', () => {
    expect(plexPassView(facts(), false)).toMatchObject({
      look: 'on',
      page: { pause: true, url: 'new' },
      pill: { tone: 'connected', word: 'Connected' },
      state: 'on',
      zone: 'live',
    });
  });

  it('waiting: no pill, the URL and its steps on the face while closed, the head alone while open', () => {
    const closed = plexPassView(facts({ lastReceivedAt: null }), false);
    expect(closed).toMatchObject({
      page: { pause: true, url: 'steps' },
      pill: null,
      state: 'wait',
      zone: 'setup',
    });
    expect(plexPassView(facts({ lastReceivedAt: null }), true).zone).toBeNull();
  });

  it('paused after a play: the switch on the face, so not again on the page', () => {
    expect(plexPassView(facts({ paused: true }), true)).toMatchObject({
      look: 'paused',
      page: { pause: false, url: 'new' },
      pill: { tone: 'connected' },
      state: 'paused',
      status: { dot: 'paused', text: 'Paused · Plex plays aren’t marked' },
      zone: 'paused',
    });
  });

  // Production's rule: nothing arrived to colour the card, so it looks like
  // waiting, and its status line still says Paused
  it('paused before any play looks like waiting and says Paused', () => {
    const view = plexPassView(
      facts({ lastReceivedAt: null, paused: true }),
      false,
    );
    expect(view).toMatchObject({
      look: 'wait',
      page: { pause: true, url: 'steps' },
      pill: null,
      state: 'paused',
      zone: 'setup',
    });
    expect(view.status.text).toBe('Paused · Plex plays aren’t marked');
  });

  it('a refused URL: no pill (its line says it), the fix on the face or the page', () => {
    const closed = plexPassView(facts({ urlWorks: false }), false);
    expect(closed).toMatchObject({
      page: { url: 'fix' },
      pill: null,
      state: 'broken',
      status: { dot: 'need' },
      zone: 'fix',
    });
    expect(plexPassView(facts({ urlWorks: false }), true).zone).toBeNull();
  });

  // Focus follows it when a press moves it (`PlexPass`)
  it('says where the pause switch is', () => {
    expect(plexPassView(facts({ paused: true }), false).pause).toBe('face');
    expect(plexPassView(facts({ paused: true }), true).pause).toBe('face');
    expect(plexPassView(facts(), true).pause).toBe('page');
    expect(plexPassView(facts(), false).pause).toBeNull();
    // Paused before any play: the face is the URL, the switch on the page
    expect(
      plexPassView(facts({ lastReceivedAt: null, paused: true }), true).pause,
    ).toBe('page');
  });
});
