import { describe, expect, it } from 'vitest';

import { appService } from './app';
import { litOf, PLEX_PASS_COLOURS, passColours } from './lit';
import { PLEX_APP_COLOURS } from './plexColours';

// Known-good values: the approved prototype's own `lit.js` (slice 1), run on
// each brand's colours
describe('a pass’s lit corner', () => {
  it.each([
    ['Netflix', appService('netflix').colours, 0.46, 0.16],
    ['Plex', PLEX_APP_COLOURS, 0.31, 0.16],
    ['HBO Max', appService('hbomax').colours, 0.215, 0.16],
    ['Apple TV+', appService('appletv').colours, 0.345, 0.16],
    ['BBC iPlayer', appService('bbc').colours, 0.44, 0.16],
    ['Disney+', appService('disney').colours, 0.43, 0.16],
  ])('caps %s’s glow where its lines keep 4.5:1', (_, colours, lit, lit2) => {
    expect(litOf(colours.brand, colours.ground)).toEqual({ lit, lit2 });
  });

  it('never glows where even the plain ground fails', () => {
    // white text at 70% can't reach 4.5:1 over near-white: no glow at all
    expect(litOf('#ffffff', '#f0f0f0')).toEqual({ lit: 0, lit2: 0 });
  });
});

describe('what an opened pass stands on', () => {
  it('is the pass’s own ground, darkened by about half', () => {
    expect(passColours(appService('netflix').colours)).toMatchObject({
      glow: null,
      opened: {
        block: { colour: '#f1787e', fill: 0.1, rim: 0.1 },
        ground: '#110b0c',
        halo: [0.17, 0.11],
        wash: [0.06, 0.03],
      },
    });
  });

  it('takes less of Plex’s gold, with its light behind the logo', () => {
    expect(PLEX_PASS_COLOURS).toMatchObject({
      ground: '#1d1a15',
      lit: 0.1,
      lit2: 0.08,
      opened: { block: { colour: '#fff3dc' }, halo: [0.07, 0.04] },
    });
    expect(PLEX_PASS_COLOURS.glow?.stops.map(({ at }) => at)).toEqual([
      0, 0.38, 1,
    ]);
  });
});
