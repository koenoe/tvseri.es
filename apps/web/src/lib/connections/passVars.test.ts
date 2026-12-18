import { describe, expect, it } from 'vitest';

import { passVars } from './passVars';

const COLOURS = {
  brand: '#e50914',
  glow: null,
  ground: '#2a0a0c',
  lit: 0.46,
  lit2: 0.16,
  opened: {
    block: { colour: '#e50914', fill: 0.215, rim: 0.3 },
    ground: '#150506',
    halo: [0.5, 0.2] as [number, number],
    wash: [0.12, 0.02] as [number, number],
  },
};

describe('passVars', () => {
  it('hands a pass’s colours to CSS, its mixes as percentages', () => {
    expect(passVars(COLOURS)).toEqual({
      '--pass-bar': 'color-mix(in srgb, #150506, #e50914 18%)',
      '--pass-block': 'color-mix(in srgb, #e50914 21.5%, transparent)',
      '--pass-block-rim': 'color-mix(in srgb, #e50914 30%, transparent)',
      '--pass-brand': '#e50914',
      '--pass-glow': 'linear-gradient(transparent, transparent)',
      '--pass-ground': '#2a0a0c',
      '--pass-halo': '50%',
      '--pass-halo-edge': '20%',
      '--pass-lit': '46%',
      '--pass-lit2': '16%',
      '--pass-opened': '#150506',
      '--pass-wash': '12%',
      '--pass-wash-end': '2%',
    });
  });

  it('draws Plex’s own light over the others', () => {
    const glow = {
      height: 100,
      stops: [
        { at: 0, colour: '#ffb000', opacity: 0.9 },
        { at: 1, colour: '#ffb000', opacity: 0 },
      ],
      width: 200,
    };
    expect(passVars({ ...COLOURS, glow })['--pass-glow']).toBe(
      'radial-gradient(200px 100px at 0% 0%, color-mix(in srgb, #ffb000 90%, transparent) 0%, color-mix(in srgb, #ffb000 0%, transparent) 100%)',
    );
  });
});
