import type { Premiere, TvSeries } from '@tvseri.es/schemas';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import Countdown from './Countdown';
import CountdownGhost from './CountdownGhost';
import {
  COUNTDOWN_BODY,
  COUNTDOWN_CARD,
  COUNTDOWN_COUNT,
  COUNTDOWN_FOOT,
  COUNTDOWN_NUMBER,
  COUNTDOWN_OVERLINE,
  COUNTDOWN_TRACK,
} from './countdownLayout';

const premiere = (id: number, title: string): Premiere => ({
  date: '2026-11-17',
  daysAway: 3,
  isBig: true,
  kind: 'new-series',
  release: 'weekly',
  seasonNumber: 1,
  series: {
    backdropImage: `https://image.tmdb.org/t/p/w1280/backdrop-${id}.jpg`,
    description: `The overview of ${title}.`,
    genres: [],
    id,
    slug: title.toLowerCase().replaceAll(' ', '-'),
    title,
    titleTreatmentImage: `https://image.tmdb.org/t/p/w500/logo-${id}.png`,
  } as unknown as TvSeries,
});

const first = premiere(1, 'Northern Lights');
const three = [first, premiere(2, 'Harbour Town'), premiere(3, 'Slow Burn')];

/** One element's markup, from its opening tag to its matching close */
const element = (html: string, marker: string) => {
  const start = html.lastIndexOf('<', html.indexOf(marker));
  const tag = html.slice(start + 1).match(/^\w+/)?.[0] ?? 'div';
  let depth = 0;
  const pattern = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  pattern.lastIndex = start;
  for (let match = pattern.exec(html); match; match = pattern.exec(html)) {
    depth += match[1] ? -1 : 1;
    if (depth === 0) {
      return html.slice(start, match.index + match[0].length);
    }
  }
  return html.slice(start);
};

/** The first premiere's foreground and the label: the card's left side */
const leftSide = (html: string) => ({
  body: element(html, 'data-countdown-body="0"').replace(
    /aria-hidden="[^"]*"|inert=""/g,
    '',
  ),
  label: element(html, '<h2'),
});

describe('Countdown', () => {
  it('draws the same left side with one premiere or three', () => {
    const one = renderToStaticMarkup(<Countdown premieres={[first]} />);
    const many = renderToStaticMarkup(<Countdown premieres={three} />);

    expect(leftSide(one)).toEqual(leftSide(many));
    // no synopsis in either: the count, the logo and the facts carry it
    expect(many).not.toContain('The overview of Northern Lights.');
  });

  it('heads the card with its label, the section’s heading', () => {
    const html = renderToStaticMarkup(<Countdown premieres={three} />);
    const label = element(html, '<h2');

    expect(label).toContain('Next big premiere');
    // the section takes the label's words as its name (no id: signed in,
    // Home draws the card twice)
    expect(html).toContain('<section aria-label="Next big premiere"');
    // the card wears no glass; only the dots' title tip does
    const dots = element(html, 'aria-label="Next premieres"');
    expect(html.replace(dots, '')).not.toContain('backdrop-blur-');
  });

  it('only the foot differs: "Open" with one premiere, the dots with three', () => {
    const one = renderToStaticMarkup(<Countdown premieres={[first]} />);
    const many = renderToStaticMarkup(<Countdown premieres={three} />);

    expect(one).toContain('>Open Northern Lights<');
    expect(one).not.toContain('aria-label="Next premieres"');
    expect(many).toContain('aria-label="Next premieres"');
    expect(many).not.toContain('>Open Northern Lights<');
  });

  it('the dots say which premiere is on show and when it starts', () => {
    const dots = element(
      renderToStaticMarkup(<Countdown premieres={three} />),
      'aria-label="Next premieres"',
    );

    expect(dots).toContain('role="slider"');
    expect(dots).toContain(
      'aria-valuetext="1 of 3: Northern Lights, In 3 days"',
    );
    // the other titles are named on hover: the tip over the dots
    expect(dots).toContain('>Northern Lights<');
  });

  it('shades each backdrop in its picture’s colour; no colour keeps the near-black', () => {
    const red = {
      ...first,
      series: { ...first.series, backdropColor: '#79251d' },
    };
    const unknown = {
      ...first,
      series: { ...first.series, backdropColor: '#000000' },
    };

    const colored = element(
      renderToStaticMarkup(<Countdown premieres={[red]} />),
      'data-countdown-backdrop="0"',
    );
    const plain = element(
      renderToStaticMarkup(<Countdown premieres={[unknown]} />),
      'data-countdown-backdrop="0"',
    );

    expect(colored).toContain(
      '--picture-shade:color-mix(in srgb, #79251d 50%, black)',
    );
    expect(plain).not.toContain('--picture-shade:');
  });

  // No Home on the stub API has it (a big premiere is days away), so no e2e
  // measures it: the card and its placeholder read one layout
  it.each([1, 3])(
    'its placeholder has the card’s boxes, with %i premieres',
    (count) => {
      const card = renderToStaticMarkup(
        <Countdown premieres={three.slice(0, count)} />,
      );
      const ghost = renderToStaticMarkup(<CountdownGhost count={count} />);
      for (const layout of [
        COUNTDOWN_CARD,
        COUNTDOWN_BODY,
        COUNTDOWN_COUNT,
        COUNTDOWN_NUMBER,
        COUNTDOWN_TRACK,
        COUNTDOWN_OVERLINE,
      ]) {
        expect(card).toContain(layout);
        expect(ghost).toContain(layout);
      }
      const alone = count === 1;
      for (const html of [card, ghost]) {
        expect(html.includes(COUNTDOWN_FOOT)).toBe(alone);
        expect(html.includes('data-overline-dots')).toBe(!alone);
      }
    },
  );
});
