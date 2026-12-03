// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import LevelMeter from '@/components/ui/meter/LevelMeter';

afterEach(cleanup);

const meter = (container: HTMLElement) => {
  const box = container.firstElementChild as HTMLElement;
  const steps = [...box.children];
  return {
    box,
    lit: steps.filter((step) => step.hasAttribute('data-lit')).length,
    steps: steps.length,
  };
};

describe('LevelMeter', () => {
  it.each([
    ['super', 6],
    ['very-high', 5],
    ['high', 4],
    ['medium', 3],
    ['low', 2],
    ['very-low', 1],
    [null, 0],
  ] as const)('%s lights %i of six steps', (level, lit) => {
    const { container } = render(<LevelMeter level={level} size="row" />);
    expect(meter(container)).toMatchObject({ lit, steps: 6 });
  });

  it('is hidden from assistive tech: the level word beside it says it', () => {
    const { container } = render(<LevelMeter level="high" size="chip" />);
    expect(meter(container).box.getAttribute('aria-hidden')).toBe('true');
  });

  it('its ghost lights none of the six steps', () => {
    const { container } = render(<LevelMeter level="ghost" size="chip" />);
    expect(meter(container)).toMatchObject({ lit: 0, steps: 6 });
  });
});

describe('LevelMeter: an estimate’s confidence', () => {
  it.each([
    ['high', 3],
    ['medium', 2],
    ['low', 1],
  ] as const)('%s lights %i of three steps', (confidence, lit) => {
    const { container } = render(<LevelMeter confidence={confidence} />);
    expect(meter(container)).toMatchObject({ lit, steps: 3 });
  });

  it('without an estimate, three steps unlit', () => {
    const { container } = render(<LevelMeter confidence={null} />);
    expect(meter(container)).toMatchObject({ lit: 0, steps: 3 });
  });

  it('is a picture: the words beside it, or the link’s name, carry the confidence', () => {
    const { container } = render(<LevelMeter confidence="low" />);
    expect(meter(container).box.getAttribute('aria-hidden')).toBe('true');
  });
});
