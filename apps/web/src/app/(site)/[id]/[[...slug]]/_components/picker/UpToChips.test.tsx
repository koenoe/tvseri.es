// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { UpToChips } from './UpToParts';

const noop = () => undefined;
const untitled = () => undefined;

describe('the Up to dialog’s episode chips', () => {
  it('skip an episode not aired yet in the tab order', () => {
    render(
      <UpToChips
        chips={[
          { ref: { episodeNumber: 1, seasonNumber: 1 }, state: 'w' },
          { ref: { episodeNumber: 2, seasonNumber: 1 }, state: 'na' },
        ]}
        onPick={noop}
        plan={{ mark: [], unmark: [] }}
        target={null}
        titleOf={untitled}
      />,
    );
    const aired = screen.getByRole('button', { name: /Episode 1\b|E01/ });
    const unaired = screen.getByRole('button', { name: /Episode 2\b|E02/ });
    expect(aired.hasAttribute('tabindex')).toBe(false);
    expect(unaired.getAttribute('tabindex')).toBe('-1');
  });
});
