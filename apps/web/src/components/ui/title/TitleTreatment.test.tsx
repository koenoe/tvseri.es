import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { type TitleLogoLook, TitleTreatmentLogo } from './TitleTreatment';

const IN_BOX: TitleLogoLook = {
  box: 'logo-box',
  logo: 'logo-fit',
  sizes: '200px',
};

const OWN_SIZE: TitleLogoLook = {
  height: 36,
  logo: 'logo-size',
  width: 220,
};

const SRC = 'https://image.example/logo.png';

describe('TitleTreatmentLogo', () => {
  it('draws the logo filling its box, its alt the title', () => {
    const html = renderToStaticMarkup(
      <TitleTreatmentLogo look={IN_BOX} src={SRC} title="Breaking Bad" />,
    );

    expect(html).toMatch(/^<span class="logo-box"><img/);
    expect(html).toContain('alt="Breaking Bad"');
    expect(html).toContain('sizes="200px"');
  });

  it('draws a logo at its own size, lazily by default', () => {
    const html = renderToStaticMarkup(
      <TitleTreatmentLogo look={OWN_SIZE} src={SRC} title="Breaking Bad" />,
    );

    expect(html).toContain('width="220"');
    expect(html).toContain('height="36"');
    expect(html).toContain('loading="lazy"');
  });

  it('passes the place’s alt, loading and dragging to the logo', () => {
    const html = renderToStaticMarkup(
      <TitleTreatmentLogo
        alt=""
        as="h3"
        draggable={false}
        loading="eager"
        look={IN_BOX}
        src={SRC}
        title="Breaking Bad"
      />,
    );

    expect(html).toMatch(/<h3[^>]*><img/);
    expect(html).toContain('alt=""');
    expect(html).toContain('draggable="false"');
    expect(html).toContain('loading="eager"');
  });
});
