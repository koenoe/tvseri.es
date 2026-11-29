import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import Page from './Page';

describe('Page', () => {
  it('paints its colour in the server HTML', () => {
    const html = renderToStaticMarkup(
      <Page backgroundColor="#2b3a4c">content</Page>,
    );
    expect(html).toContain('--main-background-color: #2b3a4c;');
    expect(html).toContain('<main');
    expect(html).toContain('background-color:#2b3a4c');
  });

  it('uses the ground when no colour is given', () => {
    const html = renderToStaticMarkup(<Page>x</Page>);
    expect(html).toContain('--main-background-color: #1c2223;');
  });

  it('never lets a bad colour into the markup', () => {
    const color = 'red;}body{background:url(https://evil.example)}';
    const html = renderToStaticMarkup(<Page backgroundColor={color}>x</Page>);
    expect(html).not.toContain('evil.example');
    expect(html).toContain('background-color:#1c2223');
  });

  it('wraps the backdrop when a page asks for it (its own phone backdrop)', () => {
    const html = renderToStaticMarkup(
      <Page backgroundClassName="max-md:hidden" backgroundImage="/b.jpg">
        x
      </Page>,
    );
    const wrapper = html.indexOf('class="max-md:hidden"');
    expect(wrapper).toBeGreaterThan(-1);
    expect(html.indexOf('<img', wrapper)).toBeGreaterThan(wrapper);
  });

  it('draws no backdrop without an image: the page colour alone', () => {
    const html = renderToStaticMarkup(<Page backgroundColor="#2b3a4c">x</Page>);
    expect(html).not.toContain('<img');
    expect(html).not.toContain('gradient');
  });

  it('draws the backdrop with the hero shade with an image: the art, its glow and the tints in the colour', () => {
    const html = renderToStaticMarkup(
      <Page backgroundColor="#2b3a4c" backgroundImage="/b.jpg">
        x
      </Page>,
    );
    expect(html.match(/<img/g)).toHaveLength(2);
    expect(html).toContain('fetchPriority="low"');
    expect(html).toContain(
      '--hero-tint-md:linear-gradient(180deg, rgba(22,29,38,0.5) 0px',
    );
  });
});
