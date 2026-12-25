// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import HowItWorksDrawing from './HowItWorksDrawing';
import { DOWN_LAYOUT } from './howItWorksData';

describe('HowItWorksDrawing', () => {
  it('draws twice on one page, each arrowhead its own drawing’s marker', () => {
    const { container } = render(
      <>
        <HowItWorksDrawing />
        <HowItWorksDrawing />
      </>,
    );
    const ids = [...container.querySelectorAll('marker')].map(
      (marker) => marker.id,
    );
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);

    for (const svg of container.querySelectorAll('svg[role="img"]')) {
      const own = new Set(
        [...svg.querySelectorAll('marker')].map((marker) => marker.id),
      );
      const ends = [...svg.querySelectorAll('[marker-end]')].map(
        (line) =>
          /^url\(#(.+)\)$/.exec(line.getAttribute('marker-end') ?? '')?.[1],
      );
      expect(ends.length).toBeGreaterThan(0);
      for (const end of ends) {
        expect(own.has(end ?? '')).toBe(true);
      }
    }
  });

  it('skips the panel’s delay in both layouts only when it mounts late', () => {
    const { container, rerender } = render(<HowItWorksDrawing />);
    const svgs = () => [...container.querySelectorAll('svg[role="img"]')];
    expect(svgs()).toHaveLength(2);
    for (const svg of svgs()) {
      expect(svg.hasAttribute('data-late')).toBe(false);
    }
    rerender(<HowItWorksDrawing late />);
    for (const svg of svgs()) {
      expect(svg.hasAttribute('data-late')).toBe(true);
    }
  });

  it('draws six service logos (BBC iPlayer in place of Disney+) and tints surfaces from CSS variables', () => {
    const { container } = render(<HowItWorksDrawing />);
    expect(container.querySelectorAll('.text-disney')).toHaveLength(0);
    expect(container.querySelectorAll('.text-iplayer')).toHaveLength(2);
    expect(container.querySelectorAll('[fill="#222a2b"]')).toHaveLength(0);
    expect(container.querySelectorAll('[fill="#15191a"]')).toHaveLength(0);
    expect(
      container.querySelectorAll('[fill="var(--node-fill)"]').length,
    ).toBeGreaterThan(0);
    expect(
      container.querySelectorAll('[fill="var(--pill-fill)"]').length,
    ).toBeGreaterThan(0);
  });

  it('stands its boxes as far from a zone’s foot as from its sides, top to bottom', () => {
    const boxes = [
      ...DOWN_LAYOUT.nodes.map(({ lines, width, x, y }) => ({
        height: 42 + lines.length * 16,
        width,
        x,
        y,
      })),
      { ...DOWN_LAYOUT.service, height: 114 },
    ];
    let placed = 0;
    for (const zone of DOWN_LAYOUT.zones) {
      const foot = zone.y + zone.height;
      const own = boxes.filter((box) => box.y > zone.y && box.y < foot);
      placed += own.length;
      expect(foot - Math.max(...own.map((box) => box.y + box.height))).toBe(14);
      for (const box of own) {
        expect(box.x - zone.x).toBeGreaterThanOrEqual(14);
        expect(
          zone.x + zone.width - (box.x + box.width),
        ).toBeGreaterThanOrEqual(14);
      }
    }
    expect(placed).toBe(boxes.length);
  });
});
