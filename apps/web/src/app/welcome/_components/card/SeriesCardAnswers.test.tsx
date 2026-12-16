// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { welcomeAnswer } from '@/lib/welcome/answer';

import SeriesCardAnswers from './SeriesCardAnswers';

const welcome = welcomeAnswer({
  generate: () => 'calm-otter-1',
  hasServices: false,
  region: 'GB',
  setup: null,
  top: null,
  username: 'calm-otter-1',
});

afterEach(cleanup);

const renderAnswers = (mode: 'watched' | 'watching') =>
  render(
    <SeriesCardAnswers
      mode={mode}
      onChoose={vi.fn()}
      onOpenUpTo={vi.fn()}
      premiere={null}
      seasons={[1, 2]}
      welcome={welcome}
    />,
  );

/** "What are you watching?" never offers a series as finished: that is Watched's question */
describe('SeriesCardAnswers', () => {
  it('offers I’m up to… and Just started on Watching, never Seen it all', () => {
    renderAnswers('watching');
    expect(screen.getByRole('button', { name: 'I’m up to…' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Just started' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Seen it all' })).toBeNull();
  });

  it('still offers All of it on Watched', () => {
    renderAnswers('watched');
    expect(screen.getByRole('button', { name: 'All of it' })).toBeTruthy();
  });
});
