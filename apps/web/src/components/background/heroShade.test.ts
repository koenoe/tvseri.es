import { describe, expect, it } from 'vitest';

import {
  ambientSource,
  halfBrightness,
  heroShade,
  heroShadeLayers,
} from './heroShade';

describe('halfBrightness', () => {
  it('halves each channel, rounding an odd one to the nearest whole', () => {
    expect(halfBrightness('#8f6c67')).toEqual([72, 54, 52]);
    expect(halfBrightness('#ffffff')).toEqual([128, 128, 128]);
    expect(halfBrightness('#000000')).toEqual([0, 0, 0]);
  });

  it('reads a colour that is not a six-digit hex as the ground', () => {
    expect(halfBrightness('red;}')).toEqual([14, 17, 18]);
  });
});

describe('heroShadeLayers', () => {
  const c = (alpha: number) => `rgba(142,108,103,${alpha})`;
  const hc = (alpha: number) => `rgba(71,54,52,${alpha})`;

  it('dissolves the spotlight’s art on desktop: the 260px glow, its mask, the side and header tints', () => {
    expect(heroShadeLayers('#8e6c67', 'spotlight', 'desktop')).toEqual({
      fade: `linear-gradient(180deg, ${c(0)} calc(100% - 380px), ${c(0.55)} calc(100% - 180px), ${c(1)} 100%)`,
      mask: 'linear-gradient(180deg, #000 0%, #000 50%, rgba(0,0,0,0.6) 70%, transparent 94%)',
      reach: '260px',
      tint:
        `linear-gradient(180deg, ${hc(0.5)} 0px, ${hc(0.3)} 56px, ${hc(0)} 150px), ` +
        `linear-gradient(90deg, ${c(0.55)} 0%, ${c(0.3)} 28%, ${c(0)} 55%)`,
    });
  });

  it('gives the spotlight on a phone a 220px glow, its own mask and the header tint alone', () => {
    expect(heroShadeLayers('#8e6c67', 'spotlight', 'phone')).toEqual({
      fade: `linear-gradient(180deg, ${c(0)} calc(100% - 340px), ${c(0.55)} calc(100% - 140px), ${c(1)} 100%)`,
      mask: 'linear-gradient(180deg, #000 0%, #000 46%, rgba(0,0,0,0.55) 68%, transparent 92%)',
      reach: '220px',
      tint: `linear-gradient(180deg, ${hc(0.5)} 0px, ${hc(0.3)} 56px, ${hc(0)} 130px)`,
    });
  });

  it('ends the show page’s desktop glow at the backdrop’s foot, which fades to the colour', () => {
    expect(heroShadeLayers('#8e6c67', 'show', 'desktop')).toEqual({
      fade: 'none',
      mask: 'linear-gradient(180deg, #000 0%, #000 48%, rgba(0,0,0,0.55) 72%, transparent 96%)',
      reach: '0px',
      tint:
        `linear-gradient(180deg, ${hc(0.5)} 0px, ${hc(0.3)} 56px, ${hc(0)} 150px), ` +
        `linear-gradient(0deg, ${c(1)} 0%, ${c(0.5)} 18%, ${c(0)} 40%), ` +
        `linear-gradient(90deg, ${c(0.78)} 0%, ${c(0.6)} 22%, ${c(0.3)} 44%, ${c(0)} 66%)`,
    });
  });

  it('lets the show page’s phone band glow 200px past its foot', () => {
    expect(heroShadeLayers('#8e6c67', 'show', 'phone')).toEqual({
      fade: `linear-gradient(180deg, ${c(0)} calc(100% - 320px), ${c(0.55)} calc(100% - 120px), ${c(1)} 100%)`,
      mask: 'linear-gradient(180deg, #000 0%, #000 42%, rgba(0,0,0,0.5) 64%, transparent 90%)',
      reach: '200px',
      tint: `linear-gradient(180deg, ${hc(0.5)} 0px, ${hc(0.3)} 56px, ${hc(0)} 130px)`,
    });
  });

  it('never lets a bad colour into a gradient: it shades in the ground', () => {
    const { fade, tint } = heroShadeLayers(
      'red;}body{background:url(https://evil.example)}',
      'spotlight',
      'desktop',
    );
    expect(fade).toContain('rgba(28,34,35,1) 100%');
    expect(tint).toContain('rgba(14,17,18,0.5) 0px');
    expect(`${fade}${tint}`).not.toContain('evil');
  });
});

describe('heroShade', () => {
  it('hands both widths’ layers to CSS as custom properties, the phone’s plain and the desktop’s with -md', () => {
    const phone = heroShadeLayers('#102030', 'spotlight', 'phone');
    const desktop = heroShadeLayers('#102030', 'spotlight', 'desktop');
    expect(heroShade('#102030', 'spotlight')).toEqual({
      '--hero-fade': phone.fade,
      '--hero-fade-md': desktop.fade,
      '--hero-mask': phone.mask,
      '--hero-mask-md': desktop.mask,
      '--hero-reach': phone.reach,
      '--hero-reach-md': desktop.reach,
      '--hero-tint': phone.tint,
      '--hero-tint-md': desktop.tint,
    });
  });
});

describe('ambientSource', () => {
  it('asks TMDB for the 300px backdrop: the blur needs no more', () => {
    expect(
      ambientSource(
        'https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/abc.jpg',
      ),
    ).toBe('https://image.tmdb.org/t/p/w300/abc.jpg');
  });

  it('leaves an image from anywhere else as it is', () => {
    expect(ambientSource('/b.jpg')).toBe('/b.jpg');
  });
});
