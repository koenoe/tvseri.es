// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { swipe } from '@/components/ui/dots/swipeTesting';
import FactDeck from './FactDeck';

afterEach(cleanup);

const SENTENCES = ['One', 'Two', 'Three'];
const TITLES = ['Breaking Bad', 'The Wire', 'Lost'];
const SLIDES = SENTENCES.map((text) => <p key={text}>{text}</p>);

const draw = () =>
  render(<FactDeck sentences={SENTENCES} slides={SLIDES} titles={TITLES} />);

const dots = () => screen.getByRole('slider', { name: 'Facts' });

const deck = () => screen.getByRole('region', { name: 'Did you know' });

/** The fact on show: the one layer that is not hidden */
const shown = (container: HTMLElement) =>
  container.querySelector('[data-shown="true"]')?.textContent;

const announced = (container: HTMLElement) =>
  container.querySelector('[aria-live="polite"]')?.textContent;

/** A press at `x` along the dots (jsdom: the row's left is 0, its padding 12px) */
const pressAt = (x: number) =>
  fireEvent.click(dots(), { clientX: 12 + x, detail: 1 });

describe('Did you know’s deck', () => {
  it('shows the first fact, its dot current, and announces nothing yet', () => {
    const { container } = draw();
    expect(shown(container)).toBe('One');
    expect(dots().getAttribute('aria-valuetext')).toBe('1 of 3: Breaking Bad');
    expect(announced(container)).toBe('');
  });

  it('pressing a dot shows its fact and says it', () => {
    const { container } = draw();
    // current 0: the pill 0–24, then 32–40, 48–56
    pressAt(52);
    expect(shown(container)).toBe('Three');
    expect(announced(container)).toBe('Three');
    expect(dots().getAttribute('aria-valuenow')).toBe('3');
  });

  it('the arrows move between the facts', () => {
    const { container } = draw();
    fireEvent.keyDown(dots(), { key: 'ArrowRight' });
    expect(shown(container)).toBe('Two');
    expect(announced(container)).toBe('Two');
  });

  it('the dots are the only control: no “Another”', () => {
    draw();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('with one fact: no dots', () => {
    render(
      <FactDeck sentences={['One']} slides={[SLIDES[0]]} titles={['Lost']} />,
    );
    expect(screen.queryByRole('slider')).toBeNull();
  });

  describe('on a phone, a swipe', () => {
    it('to the left shows the next fact, moves the dots and says it', async () => {
      const { container } = draw();
      await swipe(deck(), -80, 6);
      expect(shown(container)).toBe('Two');
      expect(dots().getAttribute('aria-valuenow')).toBe('2');
      expect(announced(container)).toBe('Two');
    });

    it('to the right goes back', async () => {
      const { container } = draw();
      fireEvent.keyDown(dots(), { key: 'End' });
      await swipe(deck(), 80, -6);
      expect(shown(container)).toBe('Two');
    });

    it('stops at the ends, as the dots’ arrows do', async () => {
      const { container } = draw();
      await swipe(deck(), 80, 0);
      expect(shown(container)).toBe('One');
      fireEvent.keyDown(dots(), { key: 'End' });
      await swipe(deck(), -80, 0);
      expect(shown(container)).toBe('Three');
    });

    it('leaves a short move, a vertical scroll and a mouse drag alone', async () => {
      const { container } = draw();
      await swipe(deck(), -20, 0);
      await swipe(deck(), -60, 140);
      await swipe(deck(), -80, 0, { pointerType: 'mouse' });
      expect(shown(container)).toBe('One');
    });

    it('leaves a move the browser took over alone (a pinch, an edge swipe)', async () => {
      const { container } = draw();
      await swipe(deck(), -80, 0, { end: 'pointercancel' });
      expect(shown(container)).toBe('One');
    });

    it('on the dots is their scrub, not a swipe of the deck', async () => {
      const { container } = draw();
      await swipe(dots(), -80, 0);
      expect(shown(container)).toBe('One');
    });
  });
});
