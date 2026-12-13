// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import { SETUP_PARTS, type SetupStatus } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it } from 'vitest';

import { setupAnswer } from '@/lib/welcome/setup';

import SetupRow from './SetupRow';

afterEach(cleanup);

const status = (done: ReadonlyArray<string>): SetupStatus => ({
  doneCount: done.length,
  hidden: false,
  parts: Object.fromEntries(
    SETUP_PARTS.map((part) => [part, done.includes(part)]),
  ) as SetupStatus['parts'],
  welcomeSeen: true,
});

const draw = (done: ReadonlyArray<string>, next?: string) => {
  const setup = setupAnswer(status(done));
  if (!setup) {
    throw new Error('open setup expected');
  }
  render(<SetupRow next={next} setup={setup} />);
  return screen.getByRole('region', { name: 'Finish setting up' });
};

describe('SetupRow', () => {
  it('says what is next and how far along, and Continue opens that step', () => {
    const row = draw(['services', 'watching']);
    expect(row.textContent).toContain('What you’ve watched next · 2 of 5 done');
    expect(
      within(row).getByRole('link', { name: 'Continue' }).getAttribute('href'),
    ).toBe('/welcome?step=watched');
  });

  it('draws one bar per part, the done ones filled', () => {
    const row = draw(['services', 'username']);
    const bars = row.querySelectorAll('[data-bar]');
    expect([...bars].map((bar) => bar.getAttribute('data-bar'))).toEqual([
      'done',
      'open',
      'open',
      'done',
      'open',
    ]);
  });

  it('comes back to where it was opened from', () => {
    const row = draw([], '/u/nina');
    expect(
      within(row).getByRole('link', { name: 'Continue' }).getAttribute('href'),
    ).toBe('/welcome?step=services&next=%2Fu%2Fnina');
  });
});
