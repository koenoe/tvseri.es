// @vitest-environment jsdom

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import CountdownSwitch, { type CountdownSlide } from './CountdownSwitch';

const slide = (key: number, title: string): CountdownSlide => ({
  backdrop: `https://image.tmdb.org/t/p/w1280/backdrop-${key}.jpg`,
  body: <p>{title}</p>,
  color: '#000000',
  dot: { label: `In ${key} days`, title },
  key,
});

const SLIDES = [
  slide(3, 'The White Lotus'),
  slide(5, 'Barry'),
  slide(18, 'The Traitors'),
];

// jsdom has no `decode()`: a loaded backdrop decodes at once
beforeEach(() => {
  Object.defineProperty(HTMLImageElement.prototype, 'decode', {
    configurable: true,
    value: () => Promise.resolve(),
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLImageElement.prototype, 'decode');
});

const draw = () => render(<CountdownSwitch open={null} slides={SLIDES} />);

const dots = () => screen.getByRole('slider', { name: 'Next premieres' });

const backdrops = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-countdown-backdrop]')].map((layer) =>
    Number(layer.getAttribute('data-countdown-backdrop')),
  );

/** The premiere on show: the one foreground a reader can reach */
const onShow = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-countdown-body]')]
    .filter((layer) => !layer.hasAttribute('inert'))
    .map((layer) => layer.textContent);

/** The nth backdrop's file has loaded (and decoded) */
const load = async (container: HTMLElement, n: number) => {
  const image = container.querySelector(`[data-countdown-backdrop="${n}"] img`);
  if (!image) {
    throw new Error(`backdrop ${n} is not mounted`);
  }
  await act(async () => {
    fireEvent.load(image);
  });
};

describe('the Countdown’s switch', () => {
  it('mounts only the first backdrop until the dots are approached', () => {
    const { container } = draw();
    expect(backdrops(container)).toEqual([0]);
    expect(onShow(container)).toEqual(['The White Lotus']);

    fireEvent.focus(dots());

    expect(backdrops(container)).toEqual([0, 1, 2]);
  });

  it('a dot whose backdrop has not loaded keeps the premiere on show until it has', async () => {
    const { container } = draw();
    fireEvent.keyDown(dots(), { key: 'End' });

    // the dots follow the press at once
    expect(dots().getAttribute('aria-valuenow')).toBe('3');
    // no fade to an empty layer: still The White Lotus
    expect(onShow(container)).toEqual(['The White Lotus']);

    await load(container, 2);

    expect(onShow(container)).toEqual(['The Traitors']);
  });

  it('quick switching settles on the last choice, whichever backdrop loads last', async () => {
    const { container } = draw();
    fireEvent.focus(dots());
    fireEvent.keyDown(dots(), { key: 'ArrowRight' });
    fireEvent.keyDown(dots(), { key: 'End' });
    fireEvent.keyDown(dots(), { key: 'Home' });

    await load(container, 2);
    await load(container, 1);

    expect(dots().getAttribute('aria-valuenow')).toBe('1');
    expect(onShow(container)).toEqual(['The White Lotus']);
  });
});
