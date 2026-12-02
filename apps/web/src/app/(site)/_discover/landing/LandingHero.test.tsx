// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LandingHero } from './LandingHero';

const frameOf = (title: HTMLElement) =>
  title.closest('section')?.lastElementChild as HTMLElement;

describe('LandingHero', () => {
  // the frame stays hidden from lg until this marker is parsed, so it must
  // come after the tile: a frame painted mid-parse can't drop the copy
  it('ends a hero with a tile with its end marker, after the tile', () => {
    render(
      <LandingHero aside={<div data-testid="tile" />} labelledBy="t">
        <h1 id="t">Netflix</h1>
      </LandingHero>,
    );
    const frame = frameOf(screen.getByRole('heading', { name: 'Netflix' }));
    const marker = frame.lastElementChild as HTMLElement;
    expect(marker.hasAttribute('data-hero-end')).toBe(true);
    expect(marker.hidden).toBe(true);
    expect(
      marker.previousElementSibling?.contains(screen.getByTestId('tile')),
    ).toBe(true);
  });

  it('draws no marker in a title-led hero, which is never hidden', () => {
    render(
      <LandingHero labelledBy="t">
        <h1 id="t">Drama</h1>
      </LandingHero>,
    );
    const frame = frameOf(screen.getByRole('heading', { name: 'Drama' }));
    expect(frame.querySelector('[data-hero-end]')).toBeNull();
  });
});
