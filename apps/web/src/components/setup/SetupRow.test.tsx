// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { SETUP_PARTS, type SetupStatus } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { setupAnswer } from '@/lib/welcome/setup';

import SetupRow from './SetupRow';

const dismissWelcomeMock = vi.fn(async () => ({ data: undefined, ok: true }));

vi.mock('@/lib/welcome/actions', () => ({
  dismissWelcome: () => dismissWelcomeMock(),
}));

afterEach(() => {
  cleanup();
  dismissWelcomeMock.mockClear();
});

const status = (done: ReadonlyArray<string>): SetupStatus => ({
  doneCount: done.length,
  hidden: false,
  parts: Object.fromEntries(
    SETUP_PARTS.map((part) => [part, done.includes(part)]),
  ) as SetupStatus['parts'],
  welcomeSeen: true,
});

const draw = (
  done: ReadonlyArray<string>,
  next?: string,
  options?: { handle?: string; posters?: ReadonlyArray<string> },
) => {
  const setup = setupAnswer(status(done), options);
  if (!setup) {
    throw new Error('open setup expected');
  }
  render(<SetupRow next={next} setup={setup} />);
  return screen.getByRole('region', { name: 'Finish setting up' });
};

describe('SetupRow', () => {
  it('shows the next step heading, count, and step-specific CTA into welcome', () => {
    const row = draw(['services', 'watching']);
    expect(row.textContent).toContain('2 of 5 done');
    expect(
      within(row).getByRole('heading', { name: 'Mark what you’ve seen' }),
    ).toBeTruthy();
    expect(
      within(row)
        .getByRole('link', { name: 'Mark what you’ve seen' })
        .getAttribute('href'),
    ).toBe('/welcome?step=watched');
  });

  it('draws five progress pills: done, next, and open', () => {
    const row = draw(['services', 'username']);
    const bars = row.querySelectorAll('[data-bar]');
    expect([...bars].map((bar) => bar.getAttribute('data-bar'))).toEqual([
      'done',
      'next',
      'open',
      'done',
      'open',
    ]);
  });

  it('comes back to where it was opened from', () => {
    const row = draw([], '/u/nina');
    expect(
      within(row)
        .getByRole('link', { name: 'Pick your services' })
        .getAttribute('href'),
    ).toBe('/welcome?step=services&next=%2Fu%2Fnina');
  });

  it('renders real poster artwork and colour aura on the watching stage', () => {
    const row = draw(['services'], undefined, {
      posters: [
        'https://img.test/center.jpg',
        'https://img.test/left.jpg',
        'https://img.test/right.jpg',
      ],
    });
    const imgs = [...row.querySelectorAll('img')].map((img) =>
      img.getAttribute('src'),
    );
    expect(imgs).toContain('https://img.test/center.jpg');
    expect(imgs).toContain('https://img.test/left.jpg');
    expect(imgs).toContain('https://img.test/right.jpg');
  });

  it('offers Finish without connecting on the final step and hides the card when clicked', () => {
    const row = draw(['services', 'watching', 'watched', 'username']);
    const dismiss = within(row).getByRole('button', {
      name: 'Finish without connecting',
    });
    fireEvent.click(dismiss);
    expect(dismissWelcomeMock).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole('region', { name: 'Finish setting up' }),
    ).toBeNull();
  });
});
