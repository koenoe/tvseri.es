// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import Dots from './Dots';

const TITLES = ['Pluribus', 'Severance', 'The Pitt', 'Andor'];

type Props = ComponentProps<typeof Dots>;

function draw(overrides: Partial<Props> = {}) {
  const props: Props = {
    countdownKey: '1-0',
    current: 1,
    hydrated: true,
    onCountdownEnd: vi.fn(),
    onCountdownStart: vi.fn(),
    onIntent: vi.fn(),
    onSelect: vi.fn(),
    onTogglePlay: vi.fn(),
    pending: false,
    reducedMotion: false,
    running: true,
    titles: TITLES,
    userPaused: false,
    ...overrides,
  };
  const view = render(<Dots {...props} />);
  return { ...view, props };
}

const row = () => screen.getByRole('slider', { name: 'Trending series' });

const hint = () =>
  document.getElementById(row().getAttribute('aria-describedby') ?? '')
    ?.textContent;

/** A press at `x` along the dots (jsdom: the row's left is 0, its padding 12px) */
const pressAt = (x: number) =>
  fireEvent.click(row(), { clientX: 12 + x, detail: 1 });

const countdown = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-countdown]');

describe('the spotlight’s dots', () => {
  it('say which slide is up, and that Space pauses', () => {
    draw();
    expect(row().getAttribute('aria-valuetext')).toBe('2 of 4: Severance');
    expect(hint()).toBe('Press Space to pause the slideshow');
  });

  it('pressing the pill pauses or plays; it offers play while paused', () => {
    const { props } = draw({ running: false, userPaused: true });
    expect(hint()).toBe('Press Space to play the slideshow');
    // current 1: a dot at 0–8, the pill at 16–40
    pressAt(28);
    expect(props.onTogglePlay).toHaveBeenCalledOnce();
    fireEvent.keyDown(row(), { key: ' ' });
    expect(props.onTogglePlay).toHaveBeenCalledTimes(2);
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('pressing another dot goes to its slide', () => {
    const { props } = draw();
    // the last dot: 64–72
    pressAt(68);
    expect(props.onSelect).toHaveBeenCalledWith(3);
    expect(props.onTogglePlay).not.toHaveBeenCalled();
  });

  it('the arrows go to the next or previous slide', () => {
    const { props } = draw();
    fireEvent.keyDown(row(), { key: 'ArrowRight' });
    expect(props.onSelect).toHaveBeenCalledWith(2);
  });

  it('runs the countdown in the active pill; paused, it freezes and dims', () => {
    const { container, props, rerender } = draw();
    expect(countdown(container)?.style.animationPlayState).toBe('running');
    rerender(<Dots {...props} running={false} />);
    expect(countdown(container)?.style.animationPlayState).toBe('paused');
    expect(countdown(container)?.className).toContain('opacity-45');
  });

  it('holds the pressed dot’s countdown until its slide shows', () => {
    const { container } = draw({ pending: true });
    expect(countdown(container)).toBeNull();
  });

  it('with reduced motion: no countdown, a solid pill, and nothing to pause', () => {
    const { container, props } = draw({ reducedMotion: true, running: false });
    expect(countdown(container)).toBeNull();
    expect(row().hasAttribute('aria-describedby')).toBe(false);
    pressAt(28);
    fireEvent.keyDown(row(), { key: ' ' });
    expect(props.onTogglePlay).not.toHaveBeenCalled();
    expect(props.onSelect).not.toHaveBeenCalled();
  });
});
