// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PickStage from './PickStage';

type Callback = (
  entries: ReadonlyArray<Partial<IntersectionObserverEntry>>,
) => void;

let seen: Callback = () => {};
let options: IntersectionObserverInit | undefined;
const observed: Element[] = [];

beforeEach(() => {
  observed.length = 0;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(run: Callback, init?: IntersectionObserverInit) {
        seen = run;
        options = init;
      }
      observe(target: Element) {
        observed.push(target);
      }
      disconnect() {}
    },
  );
});

const pick = (id: number, title: string) => ({
  ambient: <span data-testid={`ambient-${id}`} />,
  card: <a href={`/${id}`}>{title}</a>,
  id,
});

const THREE = [pick(1, 'Dark'), pick(2, 'McMafia'), pick(3, 'Frieren')];

const cards = () => screen.getAllByRole('listitem');

/** The rail reports a card mostly in view, the one before it mostly not */
const scrollTo = (index: number) =>
  act(() =>
    seen(
      cards().map((card, i) => ({
        intersectionRatio: i === index ? 1 : 0.08,
        isIntersecting: true,
        target: card,
      })),
    ),
  );

describe('From your circle’s row of picks', () => {
  it('is a list on the rail the arrows control, a card per pick', () => {
    render(<PickStage picks={THREE} railId="circle-rail" />);
    const rail = screen.getByRole('list');
    expect(rail.id).toBe('circle-rail');
    expect(cards()).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'McMafia' })).toBeTruthy();
  });

  it('dims every card but the first from the first paint', () => {
    render(<PickStage picks={THREE} railId="circle-rail" />);
    expect(cards().map((card) => card.dataset.inView)).toEqual([
      'true',
      'false',
      'false',
    ]);
  });

  it('follows the card in view, without a scroll handler', () => {
    render(<PickStage picks={THREE} railId="circle-rail" />);
    expect(options?.root).toBe(screen.getByRole('list'));
    expect(observed).toEqual(cards());
    scrollTo(2);
    expect(cards().map((card) => card.dataset.inView)).toEqual([
      'false',
      'false',
      'true',
    ]);
  });

  it('keeps the card in view while the next one is only partly in', () => {
    render(<PickStage picks={THREE} railId="circle-rail" />);
    act(() =>
      seen([
        { intersectionRatio: 0.5, isIntersecting: true, target: cards()[0] },
        { intersectionRatio: 0.5, isIntersecting: true, target: cards()[1] },
      ]),
    );
    expect(cards()[0]?.dataset.inView).toBe('true');
  });

  it('moves the blurred backdrop with the card in view', () => {
    render(<PickStage picks={THREE} railId="circle-rail" />);
    const shown = () =>
      THREE.map(
        ({ id }) =>
          screen.getByTestId(`ambient-${id}`).parentElement?.dataset.inView,
      );
    expect(shown()).toEqual(['true', 'false', 'false']);
    scrollTo(1);
    expect(shown()).toEqual(['false', 'true', 'false']);
  });

  it('casts the stage’s shadow outside the rail, where the card in view rests', () => {
    const { container } = render(
      <PickStage picks={THREE} railId="circle-rail" />,
    );
    const shadow = (rest: string) =>
      container.querySelector<HTMLElement>(`[data-rest="${rest}"]`);
    const rail = screen.getByRole('list');
    expect(rail.contains(shadow('start'))).toBe(false);
    expect(shadow('start')?.dataset.inView).toBe('true');
    expect(shadow('end')?.dataset.inView).toBe('false');
    // the last card can only reach the row's end
    scrollTo(2);
    expect(shadow('start')?.dataset.inView).toBe('false');
    expect(shadow('end')?.dataset.inView).toBe('true');
  });

  it('casts a single pick’s shadow across the row', () => {
    const { container } = render(
      <PickStage picks={[pick(1, 'Dark')]} railId="circle-rail" />,
    );
    const shadows = container.querySelectorAll<HTMLElement>('[data-rest]');
    expect(Array.from(shadows, (shadow) => shadow.dataset.rest)).toEqual([
      'alone',
    ]);
    expect(shadows[0]?.dataset.inView).toBe('true');
  });

  it('scrolls a dimmed card in when it takes focus', () => {
    render(<PickStage picks={THREE} railId="circle-rail" />);
    const third = cards()[2] as HTMLElement;
    const scrollIntoView = vi.fn();
    third.scrollIntoView = scrollIntoView;
    act(() => screen.getByRole('link', { name: 'Frieren' }).focus());
    expect(scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ block: 'nearest', inline: 'start' }),
    );
  });

  it('leaves the card in view where it is when it takes focus', () => {
    render(<PickStage picks={THREE} railId="circle-rail" />);
    const first = cards()[0] as HTMLElement;
    const scrollIntoView = vi.fn();
    first.scrollIntoView = scrollIntoView;
    act(() => screen.getByRole('link', { name: 'Dark' }).focus());
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('gives a single pick the whole row, in view', () => {
    render(<PickStage picks={[pick(1, 'Dark')]} railId="circle-rail" />);
    const [only] = cards();
    expect(only?.dataset.inView).toBe('true');
    expect(only?.className).toContain('w-full');
  });
});
