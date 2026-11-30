// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import Footer from '@/components/footer/Footer';

import { LOWER_BAND } from './frames';

/** A Tailwind spacing class's steps per breakpoint: `h-12 md:h-16` → { '': 12, md: 16 } */
const stepsOf = (classes: ReadonlyArray<string>, utility: RegExp) =>
  Object.fromEntries(
    classes.flatMap((name) => {
      const match = utility.exec(name);
      return match ? [[match[1] ?? '', Number(match[2])]] : [];
    }),
  );

describe('the show page’s lower band', () => {
  // A stripe of bare page colour lay between the lower band and the footer's
  // band (25b589b0b); a document-wide rule that hid the air instead also hid
  // it on pages opened after a show (320670096). The band's own negative
  // margin takes up the footer's air at every breakpoint.
  it('takes up exactly the footer’s air, so the two bands meet', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToStaticMarkup(<Footer />);
    const air = container.querySelector('[data-footer-air]');

    const airSteps = stepsOf(
      [...(air?.classList ?? [])],
      /^(?:(\w+):)?h-(\d+)$/,
    );
    const marginSteps = stepsOf(
      LOWER_BAND.split(' '),
      /^(?:(\w+):)?-mb-(\d+)$/,
    );

    expect(Object.keys(airSteps).length).toBeGreaterThan(0);
    expect(marginSteps).toEqual(airSteps);
  });
});
