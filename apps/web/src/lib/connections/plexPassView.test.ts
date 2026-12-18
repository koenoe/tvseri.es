import { describe, expect, it } from 'vitest';

import { plexHeadOf, plexPassView, plexStatusOf } from './plexPassView';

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
  it('receiving: the live face, its last play on the head, its blocks under it', () => {
    expect(plexPassView(facts())).toMatchObject({
      look: 'on',
      settled: true,
      state: 'on',
      status: { at: AT, dot: 'receiving', text: 'Last play ' },
      zone: 'live',
    });
  });

  it('waiting: the URL and its steps on the face, no blocks yet', () => {
    expect(plexPassView(facts({ lastReceivedAt: null }))).toMatchObject({
      settled: false,
      state: 'wait',
      status: { at: null, text: 'Waiting for its first play' },
      zone: 'setup',
    });
  });

  it('paused after a play: the same live face', () => {
    expect(plexPassView(facts({ paused: true }))).toMatchObject({
      look: 'paused',
      settled: true,
      state: 'paused',
      status: { at: null, dot: 'paused', text: 'Paused' },
      zone: 'live',
    });
  });

  // Production's rule: nothing arrived to colour the card, so it looks like
  // waiting, and its status line still says Paused
  it('paused before any play looks like waiting and says Paused', () => {
    expect(
      plexPassView(facts({ lastReceivedAt: null, paused: true })),
    ).toMatchObject({
      look: 'wait',
      settled: false,
      state: 'paused',
      status: { text: 'Paused' },
      zone: 'setup',
    });
  });

  it('a refused URL: the fix on the face', () => {
    expect(plexPassView(facts({ urlWorks: false }))).toMatchObject({
      settled: false,
      state: 'broken',
      status: { dot: 'need', text: 'URL not working' },
      zone: 'fix',
    });
  });
});

describe('Plex’s head', () => {
  it('says each state in a few words, the moment only once plays arrive', () => {
    expect(plexHeadOf('on', AT)).toEqual({
      after: null,
      at: AT,
      dot: 'receiving',
      strong: true,
      text: 'Last play ',
    });
    const said = (['wait', 'paused', 'broken', 'none'] as const).map((state) =>
      plexHeadOf(state, AT),
    );
    expect(said.map(({ at, dot, text }) => [at, dot, text])).toEqual([
      [null, 'wait', 'Waiting for its first play'],
      [null, 'paused', 'Paused'],
      [null, 'need', 'URL not working'],
      [null, 'none', 'Not connected'],
    ]);
  });
});
