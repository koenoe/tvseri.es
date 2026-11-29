// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import PageDots from './PageDots';

type Props = ComponentProps<typeof PageDots>;

const titlesOf = (count: number) =>
  Array.from({ length: count }, (_, index) => `Show ${index + 1}`);

function draw(count: number, overrides: Partial<Props> = {}) {
  const titles = titlesOf(count);
  const props: Props = {
    current: 0,
    label: 'Shows set in Tokyo',
    labels: titles.map((title, index) => `${index + 1} of ${count}: ${title}`),
    onIntent: vi.fn(),
    onSelect: vi.fn(),
    titles,
    ...overrides,
  };
  const view = render(<PageDots {...props} />);
  return { ...view, props };
}

const row = () => screen.getByRole('slider', { name: 'Shows set in Tokyo' });

/** A finger on the row, as the browser reports it: the first one is primary */
const finger = (pointerId: number) =>
  ({
    button: 0,
    isPrimary: pointerId === 1,
    pointerId,
    pointerType: 'touch',
  }) as const;
const FIRST = finger(1);
const SECOND = finger(2);

/**
 * A press at `x` along the dots. jsdom lays nothing out (the row's left is
 * 0): the row's 12px padding, then 8px dots 8px apart, the current one 24px.
 */
const pressAt = (x: number) =>
  fireEvent.click(row(), { clientX: 12 + x, detail: 1 });

/** The dots drawn in the window, the pill one of them (the rest are faded out) */
const shown = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('[data-index]')]
    .filter((dot) => !dot.className.includes('opacity-0'))
    .map((dot) => Number(dot.dataset.index) + 1)
    .sort((a, b) => a - b);

describe('PageDots: one row, a slider', () => {
  it('is one control that says where it is', () => {
    draw(3, { current: 1 });
    expect(row().getAttribute('aria-valuenow')).toBe('2');
    expect(row().getAttribute('aria-valuemin')).toBe('1');
    expect(row().getAttribute('aria-valuemax')).toBe('3');
    expect(row().getAttribute('aria-valuetext')).toBe('2 of 3: Show 2');
    expect(row().tabIndex).toBe(0);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('a press goes to the nearest dot', () => {
    const { props } = draw(3);
    // current 0: the pill 0–24, then 32–40, 48–56
    pressAt(52);
    expect(props.onSelect).toHaveBeenCalledWith(2);
    pressAt(35);
    expect(props.onSelect).toHaveBeenLastCalledWith(1);
  });

  it('a press on the pill calls onPressCurrent; without one it does nothing', () => {
    const onPressCurrent = vi.fn();
    const { unmount } = draw(3, { onPressCurrent });
    pressAt(10);
    expect(onPressCurrent).toHaveBeenCalledOnce();
    unmount();
    const { props } = draw(3);
    pressAt(10);
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('the arrows, Home and End move it; Space presses the pill', () => {
    const onPressCurrent = vi.fn();
    const { props } = draw(10, { current: 3, onPressCurrent });
    fireEvent.keyDown(row(), { key: 'ArrowRight' });
    expect(props.onSelect).toHaveBeenLastCalledWith(4);
    fireEvent.keyDown(row(), { key: 'End' });
    expect(props.onSelect).toHaveBeenLastCalledWith(9);
    fireEvent.keyDown(row(), { key: ' ' });
    expect(onPressCurrent).toHaveBeenCalledOnce();
  });

  it('hovering warms the dot under the pointer, and focus the neighbours', () => {
    const { props } = draw(3, { current: 1 });
    fireEvent.pointerMove(row(), { clientX: 12 + 52, pointerType: 'mouse' });
    expect(props.onIntent).toHaveBeenCalledWith(2);
    fireEvent.focus(row());
    expect(props.onIntent).toHaveBeenCalledWith(0);
  });

  it('a drag along the row scrubs a dot per 16px', () => {
    const { props } = draw(10, { current: 2 });
    fireEvent.pointerDown(row(), { ...FIRST, clientX: 100 });
    fireEvent.pointerMove(row(), { ...FIRST, clientX: 117 });
    expect(props.onSelect).toHaveBeenLastCalledWith(3);
    fireEvent.pointerMove(row(), { ...FIRST, clientX: 150 });
    expect(props.onSelect).toHaveBeenLastCalledWith(5);
    fireEvent.pointerUp(row(), { ...FIRST, clientX: 150 });
    // the click that ends a scrub selects nothing more
    fireEvent.click(row(), { clientX: 150, detail: 1 });
    expect(props.onSelect).toHaveBeenCalledTimes(2);
  });

  it('a tap that wobbles a few px but stays on its dot still presses it', () => {
    const { props } = draw(3);
    fireEvent.pointerDown(row(), { ...FIRST, clientX: 12 + 52 });
    fireEvent.pointerMove(row(), { ...FIRST, clientX: 12 + 59 });
    fireEvent.pointerUp(row(), { ...FIRST, clientX: 12 + 59 });
    fireEvent.click(row(), { clientX: 12 + 59, detail: 1 });
    expect(props.onSelect).toHaveBeenCalledWith(2);
  });

  it('a second finger mid-scrub leaves the scrub to the first', () => {
    const { props } = draw(10, { current: 2 });
    fireEvent.pointerDown(row(), { ...FIRST, clientX: 100 });
    fireEvent.pointerMove(row(), { ...FIRST, clientX: 117 });
    expect(props.onSelect).toHaveBeenLastCalledWith(3);
    fireEvent.pointerDown(row(), { ...SECOND, clientX: 300 });
    fireEvent.pointerMove(row(), { ...SECOND, clientX: 340 });
    fireEvent.pointerUp(row(), { ...SECOND, clientX: 340 });
    fireEvent.pointerMove(row(), { ...FIRST, clientX: 133 });
    expect(props.onSelect).toHaveBeenLastCalledWith(4);
    fireEvent.pointerUp(row(), { ...FIRST, clientX: 133 });
    fireEvent.click(row(), { clientX: 133, detail: 1 });
    expect(props.onSelect).toHaveBeenCalledTimes(2);
  });

  it('shows a window of eight dots past eight, the ends shrunk', () => {
    const { container } = draw(10);
    expect(shown(container)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const scale = (n: number) =>
      container.querySelector<HTMLElement>(`[data-index="${n - 1}"]`)?.style
        .scale;
    expect(scale(6)).toBe('1');
    expect(scale(7)).toBe('0.75');
    expect(scale(8)).toBe('0.5');
  });

  it('a row at its box’s left edge below lg starts the title at the dot, so it stays inside the box', () => {
    const { container } = draw(3, { tipAlign: 'start-until-lg' });
    // current 0: the last dot 48–56, after the row's 12px padding
    fireEvent.pointerMove(row(), { clientX: 12 + 52, pointerType: 'mouse' });
    expect(row().style.getPropertyValue('--tip-start')).toBe('60px');
    const tip = container.querySelector('[aria-hidden="true"]');
    expect(tip?.textContent).toBe('Show 3');
    expect(tip?.className).toContain('left-(--tip-start)');
    expect(tip?.className).toContain('lg:left-(--tip-end)');
  });

  it('places the pill and every dot by translate, so a step never resizes one', () => {
    const { container } = draw(3, { current: 1 });
    const at = (selector: string) =>
      Number.parseFloat(
        container.querySelector<HTMLElement>(selector)?.style.translate ?? '',
      );
    // 8px dots 8px apart, the pill 24px: 0–8, the pill 16–40, 48–56
    expect(at('[data-index="0"]')).toBe(0);
    expect(at('[data-current]')).toBe(16);
    expect(at('[data-index="2"]')).toBe(48);
  });

  it('without a fill the pill is solid', () => {
    const { container } = draw(3);
    expect(container.querySelector('[data-fill="solid"]')).not.toBeNull();
  });
});
