// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import MotionProvider from '@/components/motion/MotionProvider';

import type { MapPlace } from './types';
import WhereSetExplorer from './WhereSetExplorer';

const LABEL = { phone: 'right-up', wide: 'right-up' } as const;
const ROOMY = { phone: true, wide: true } as const;

const PLACES: ReadonlyArray<MapPlace> = [
  {
    label: LABEL,
    left: '10%',
    name: 'Oslo',
    roomy: ROOMY,
    shows: [{ href: '/tv/1', image: 0, title: 'Norsemen' }],
    slug: 'oslo',
    top: '10%',
  },
  {
    label: LABEL,
    left: '50%',
    name: 'Tokyo',
    roomy: ROOMY,
    shows: [
      { href: '/tv/2', image: 1, title: 'Tokyo Vice' },
      { href: '/tv/3', image: 2, title: 'Giri/Haji' },
    ],
    slug: 'tokyo',
    top: '40%',
  },
];

const NODES = [0, 1, 2].map((n) => <i key={n}>{`image ${n}`}</i>);

afterEach(cleanup);

const renderExplorer = () =>
  render(
    <WhereSetExplorer
      images={NODES}
      map={null}
      metas={NODES}
      places={PLACES}
      start={0}
      titles={NODES}
    />,
  );

const pin = (name: string) => screen.getByRole('button', { name });

const tile = (name: string) => screen.getByRole('link', { name });

const arrow = (name: string) => screen.getByRole('button', { name });

describe('WhereSetExplorer', () => {
  it('a pin picks its place and its first show', () => {
    renderExplorer();
    expect(pin('Oslo: Norsemen').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(pin('Tokyo: Tokyo Vice'));

    expect(pin('Tokyo: Tokyo Vice').getAttribute('aria-pressed')).toBe('true');
    expect(pin('Oslo: Norsemen').getAttribute('aria-pressed')).toBe('false');
    expect(tile('Tokyo Vice, set in Tokyo').getAttribute('href')).toBe('/tv/2');
  });

  it('the tile is one link to the show, named with its place', () => {
    renderExplorer();
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(tile('Norsemen, set in Oslo').getAttribute('href')).toBe('/tv/1');
    expect(screen.getByText('Set in Oslo')).toBeTruthy();
  });

  it('a place with one show has no arrows', () => {
    renderExplorer();
    expect(screen.queryByRole('button', { name: /series set in/ })).toBe(null);
  });

  it('the arrows step through the place’s shows, dimmed at the ends, beside the link', () => {
    renderExplorer();
    fireEvent.click(pin('Tokyo: Tokyo Vice'));
    const back = arrow('Previous series set in Tokyo');
    const on = arrow('Next series set in Tokyo');
    expect(back.getAttribute('aria-disabled')).toBe('true');
    expect(on.getAttribute('aria-disabled')).toBe('false');
    expect(on.closest('a')).toBe(null);

    fireEvent.click(on);

    expect(tile('Giri/Haji, set in Tokyo').getAttribute('href')).toBe('/tv/3');
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe(
      'Giri/Haji',
    );
    expect(on.getAttribute('aria-disabled')).toBe('true');
    // at the end it stays put: no wrap-around
    fireEvent.click(on);
    expect(tile('Giri/Haji, set in Tokyo')).toBeTruthy();

    fireEvent.click(back);
    expect(tile('Tokyo Vice, set in Tokyo')).toBeTruthy();
  });

  it('hovering an arrow loads its show’s picture before the press', () => {
    renderExplorer();
    fireEvent.click(pin('Tokyo: Tokyo Vice'));
    expect(screen.queryByText('image 2')).toBe(null);

    fireEvent.pointerEnter(arrow('Next series set in Tokyo'));

    expect(screen.getAllByText('image 2').length).toBeGreaterThan(0);
  });

  it('the old show’s facts fade out of reach while the new show’s arrive', () => {
    const facts = [0, 1, 2].map((n) => <i key={n}>{`facts ${n}`}</i>);
    render(
      <MotionProvider>
        <WhereSetExplorer
          images={NODES}
          map={null}
          metas={facts}
          places={PLACES}
          start={0}
          titles={NODES}
        />
      </MotionProvider>,
    );
    expect(screen.getByText('facts 0').closest('[inert]')).toBe(null);

    fireEvent.click(pin('Tokyo: Tokyo Vice'));

    expect(screen.getByText('facts 0').closest('[inert]')).not.toBe(null);
    expect(screen.getByText('facts 1').closest('[inert]')).toBe(null);
  });
});
