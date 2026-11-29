// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import FactDeck from './FactDeck';

afterEach(cleanup);

const SENTENCES = ['One', 'Two', 'Three'];
const TITLES = ['Breaking Bad', 'The Wire', 'Lost'];
const SLIDES = SENTENCES.map((text) => <p key={text}>{text}</p>);

const draw = () =>
  render(<FactDeck sentences={SENTENCES} slides={SLIDES} titles={TITLES} />);

const dots = () => screen.getByRole('slider', { name: 'Facts' });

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
});
