// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import TitleArt, { TitleArtFoot, TitleArtShade } from './TitleArt';

const LOGO = 'https://image.tmdb.org/t/p/w500/logo.png';

/** The logo's box: the element around the image */
const boxOf = (img: HTMLElement) => img.parentElement?.className ?? '';

/** Every class of an element, as a set */
const classes = (element: Element | null | undefined) =>
  new Set((element?.getAttribute('class') ?? '').split(/\s+/));

describe('TitleArt: the logo per variant (the audit board’s boxes)', () => {
  it('Tile: 200 × 48, 160 × 40 on a phone', () => {
    render(<TitleArt src={LOGO} title="Dark" variant="tile" />);
    const img = screen.getByRole('img', { name: 'Dark' });
    expect(boxOf(img)).toBe(
      'relative block h-10 w-40 max-w-full md:h-12 md:w-50',
    );
    expect(img.getAttribute('sizes')).toBe('(min-width: 768px) 200px, 160px');
  });

  it('Tile, size L (the lead): 300 × 56, never past 60% of its foot', () => {
    render(<TitleArt size="l" src={LOGO} title="Dark" variant="tile" />);
    const img = screen.getByRole('img', { name: 'Dark' });
    expect(boxOf(img)).toBe('relative block h-14 w-[min(300px,60%)]');
  });

  it('Card: 220 × 56, 180 × 44 on a phone', () => {
    render(<TitleArt src={LOGO} title="Dark" variant="card" />);
    const img = screen.getByRole('img', { name: 'Dark' });
    expect(boxOf(img)).toBe(
      'relative block h-11 w-45 max-w-full md:h-14 md:w-55',
    );
    expect(img.getAttribute('sizes')).toBe('(min-width: 768px) 220px, 180px');
  });

  it('Feature: 260 × 64, 200 × 48 on a phone', () => {
    render(<TitleArt src={LOGO} title="Dark" variant="feature" />);
    const img = screen.getByRole('img', { name: 'Dark' });
    expect(boxOf(img)).toBe(
      'relative block h-12 w-50 max-w-full md:h-16 md:w-65',
    );
  });

  it('Hero, page size: the h1, 500 × 160 (300 × 80 on a phone), its intrinsic size the box at 2×', () => {
    render(
      <TitleArt
        as="h1"
        loading="eager"
        size="page"
        src={LOGO}
        title="Dark"
        variant="hero"
      />,
    );
    const img = screen.getByRole('img', { name: 'Dark' });
    const box = img.parentElement;
    expect(box?.tagName).toBe('H1');
    expect(box?.className).toBe(
      'relative block h-20 w-[300px] md:h-40 md:w-[500px]',
    );
    expect(img.getAttribute('width')).toBe('1000');
    expect(img.getAttribute('height')).toBe('320');
    expect(img.getAttribute('loading')).toBe('eager');
  });

  it('Hero, card size (Up next): 425 × 144, 220 × 67 on a phone', () => {
    render(<TitleArt size="card" src={LOGO} title="Dark" variant="hero" />);
    const img = screen.getByRole('img', { name: 'Dark' });
    expect(boxOf(img)).toBe(
      'relative block aspect-[360/110] w-55 md:aspect-auto md:h-36 md:w-[425px] md:max-w-full',
    );
  });

  it('anchors every logo on its box’s bottom left, phones too', () => {
    const kinds = [
      { variant: 'tile' },
      { size: 'l', variant: 'tile' },
      { variant: 'card' },
      { variant: 'feature' },
      { size: 'page', variant: 'hero' },
      { size: 'card', variant: 'hero' },
    ] as const;
    for (const kind of kinds) {
      const { unmount } = render(
        <TitleArt {...kind} src={LOGO} title="Dark" />,
      );
      const logo = classes(screen.getByRole('img', { name: 'Dark' }));
      expect(logo.has('object-contain')).toBe(true);
      expect(logo.has('object-left-bottom')).toBe(true);
      expect([...logo].some((name) => name.includes('object-center'))).toBe(
        false,
      );
      expect(logo.has('object-bottom')).toBe(false);
      unmount();
    }
  });

  it('gives Tile, Card and Feature logos one soft shadow, never the Hero', () => {
    const shadow = 'drop-shadow-[0_2px_12px_rgb(0_0_0/0.45)]';
    for (const variant of ['tile', 'card', 'feature'] as const) {
      const { unmount } = render(
        <TitleArt src={LOGO} title="Dark" variant={variant} />,
      );
      expect(classes(screen.getByRole('img')).has(shadow)).toBe(true);
      unmount();
    }
    render(<TitleArt size="page" src={LOGO} title="Dark" variant="hero" />);
    expect(classes(screen.getByRole('img')).has(shadow)).toBe(false);
  });

  it('passes the place’s alt where a link around it names the show', () => {
    render(<TitleArt alt="" src={LOGO} title="Dark" variant="feature" />);
    expect(screen.queryByRole('img', { name: 'Dark' })).toBeNull();
    expect(document.querySelector('img')?.getAttribute('alt')).toBe('');
  });
});

describe('TitleArt: the written title, for a show without a logo', () => {
  const written = (kind: Parameters<typeof TitleArt>[0]) => {
    render(<TitleArt {...kind} />);
    return screen.getByText('Mare of Easttown');
  };

  it('Tile writes it in title-3, Tile L in title-2, two lines at most', () => {
    const tile = classes(
      written({ src: null, title: 'Mare of Easttown', variant: 'tile' }),
    );
    expect(tile.has('text-title-3')).toBe(true);
    expect(tile.has('line-clamp-2')).toBe(true);
  });

  it('Tile L writes it in title-2', () => {
    const lead = classes(
      written({
        size: 'l',
        src: undefined,
        title: 'Mare of Easttown',
        variant: 'tile',
      }),
    );
    expect(lead.has('text-title-2')).toBe(true);
  });

  it('Card writes it in title-2, two lines at most', () => {
    const card = classes(
      written({ src: '', title: 'Mare of Easttown', variant: 'card' }),
    );
    expect(card.has('text-title-2')).toBe(true);
    expect(card.has('line-clamp-2')).toBe(true);
    expect(document.querySelector('img')).toBeNull();
  });

  it('Feature writes it in the display face at title-1, two lines at most', () => {
    const feature = classes(
      written({ src: null, title: 'Mare of Easttown', variant: 'feature' }),
    );
    expect(feature.has('font-display')).toBe(true);
    expect(feature.has('text-title-1')).toBe(true);
    expect(feature.has('line-clamp-2')).toBe(true);
  });

  it('a clamped title keeps the whole of it on hover', () => {
    const tile = written({
      src: null,
      title: 'Mare of Easttown',
      variant: 'tile',
    });
    expect(tile.getAttribute('title')).toBe('Mare of Easttown');
  });

  it('keeps it to one line where only the box’s height is free (the override)', () => {
    const countdown = classes(
      written({
        oneLine: true,
        src: null,
        title: 'Mare of Easttown',
        variant: 'feature',
      }),
    );
    expect(countdown.has('line-clamp-1')).toBe(true);
    expect(countdown.has('line-clamp-2')).toBe(false);
    expect(countdown.has('text-title-1')).toBe(true);
  });

  it('Hero writes the page’s h1 in the display style', () => {
    render(
      <TitleArt
        as="h1"
        size="page"
        src={null}
        title="Mare of Easttown"
        variant="hero"
      />,
    );
    const heading = screen.getByRole('heading', {
      level: 1,
      name: 'Mare of Easttown',
    });
    expect(classes(heading).has('text-display')).toBe(true);
  });

  it('Hero card size writes it at title-1, bottom left on a phone too', () => {
    render(
      <TitleArt
        size="card"
        src={null}
        title="Mare of Easttown"
        variant="hero"
      />,
    );
    const box = classes(screen.getByText('Mare of Easttown').parentElement);
    expect(box.has('text-title-1')).toBe(true);
    expect(box.has('text-center')).toBe(false);
    expect(box.has('justify-center')).toBe(false);
  });
});

describe('TitleArtFoot: the bottom-left stack the logo heads', () => {
  it('Card sits 20 in (16 on a phone), 12 between its lines', () => {
    render(
      <TitleArtFoot variant="card">
        <span>facts</span>
      </TitleArtFoot>,
    );
    expect(screen.getByText('facts').parentElement?.className).toBe(
      'absolute right-4 bottom-4 left-4 z-2 flex flex-col items-start gap-3 md:right-5 md:bottom-5 md:left-5',
    );
  });

  it('Feature sits 32 in (20 on a phone), 16 between its lines', () => {
    render(
      <TitleArtFoot as="div" variant="feature">
        <span>facts</span>
      </TitleArtFoot>,
    );
    const foot = screen.getByText('facts').parentElement;
    expect(foot?.tagName).toBe('DIV');
    expect(foot?.className).toBe(
      'absolute right-5 bottom-5 left-5 z-2 flex flex-col items-start gap-4 md:right-8 md:bottom-8 md:left-8',
    );
  });

  it('Tile sits 16 in (12 on a phone); size L 20 (16)', () => {
    const { unmount } = render(
      <TitleArtFoot variant="tile">
        <span>logo</span>
      </TitleArtFoot>,
    );
    expect(screen.getByText('logo').parentElement?.className).toBe(
      'absolute right-3 bottom-3 left-3 z-2 flex items-end md:right-4 md:bottom-4 md:left-4',
    );
    unmount();
    render(
      <TitleArtFoot size="l" variant="tile">
        <span>logo</span>
      </TitleArtFoot>,
    );
    expect(screen.getByText('logo').parentElement?.className).toBe(
      'absolute right-4 bottom-4 left-4 z-2 flex items-end md:right-5 md:bottom-5 md:left-5',
    );
  });

  it('takes a place’s own edge over the variant’s (the override)', () => {
    render(
      <TitleArtFoot inset="left-20 md:left-32" variant="card">
        <span>beside the poster</span>
      </TitleArtFoot>,
    );
    const foot = classes(screen.getByText('beside the poster').parentElement);
    expect(foot.has('left-20')).toBe(true);
    expect(foot.has('md:left-32')).toBe(true);
    expect(foot.has('left-4')).toBe(false);
    expect(foot.has('md:left-5')).toBe(false);
    // the other edges stay the variant's
    expect(foot.has('bottom-4')).toBe(true);
    expect(foot.has('md:right-5')).toBe(true);
  });
});

describe('TitleArtShade: the fade under the logo', () => {
  const layers = () =>
    [...document.querySelectorAll('span')].map((span) => span.className);

  it('Tile: black from the foot, 72% to nothing at 62%', () => {
    render(<TitleArtShade variant="tile" />);
    expect(layers()).toEqual([
      'absolute -inset-px bg-linear-to-t from-black/72 to-transparent to-62%',
    ]);
  });

  it('Card: the foot shade in the picture’s colour', () => {
    render(<TitleArtShade variant="card" />);
    expect(layers()).toEqual([
      'absolute inset-0 bg-linear-to-t from-art-shade/96 via-art-shade/60 via-45% to-art-shade/0 to-80% md:via-art-shade/72 md:via-42% md:to-78%',
    ]);
  });

  it('Feature: from the left as well from md', () => {
    render(<TitleArtShade variant="feature" />);
    expect(layers()).toEqual([
      'absolute inset-0 bg-linear-to-r from-art-shade/96 via-art-shade/70 via-45% to-art-shade/10 to-85% max-md:hidden',
      'absolute inset-0 bg-linear-to-t from-art-shade/96 via-art-shade/60 via-45% to-art-shade/0 to-80% md:via-art-shade/72 md:via-42% md:to-78%',
    ]);
  });

  it('a Card adds the side layer where its right holds something (the override)', () => {
    render(<TitleArtShade extra="side" variant="card" />);
    expect(layers()).toHaveLength(2);
    expect(layers()[0]).toContain('bg-linear-to-r');
  });

  it('the side layer shades the top on a phone instead, where the overline sits', () => {
    render(<TitleArtShade extra="side" variant="card" />);
    const [side] = layers();
    expect(side).not.toContain('max-md:hidden');
    expect(side).toContain('max-md:bg-[linear-gradient(180deg');
  });

  it('a Feature adds a top layer for words on the picture’s top edge', () => {
    render(<TitleArtShade extra="top" variant="feature" />);
    expect(layers()).toHaveLength(3);
    expect(layers()[0]).toBe(
      'absolute inset-0 bg-linear-to-b from-art-shade/70 to-art-shade/0 to-30%',
    );
  });

  it('a Feature adds the deeper phone layer for a stack that fills a tall card', () => {
    render(<TitleArtShade extra="stack" variant="feature" />);
    expect(layers()).toHaveLength(3);
    expect(layers()[0]).toContain('md:hidden');
  });

  it('is decoration', () => {
    render(<TitleArtShade variant="feature" />);
    for (const span of document.querySelectorAll('span')) {
      expect(span.getAttribute('aria-hidden')).toBe('true');
    }
  });
});
