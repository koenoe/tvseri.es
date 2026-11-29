// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import SeasonCompleteLine from './SeasonCompleteLine';

afterEach(cleanup);

describe('SeasonCompleteLine', () => {
  it('counts the episodes left, down to one as marks take them', () => {
    const { rerender } = render(
      <SeasonCompleteLine episodes={7} runtimeMinutes={401} />,
    );
    expect(screen.getByText('7 episodes')).toBeTruthy();
    rerender(<SeasonCompleteLine episodes={1} runtimeMinutes={null} />);
    expect(screen.getByText('1 episode')).toBeTruthy();
    expect(
      screen.getByRole('img', { name: 'Whole season out, 1 episode to watch' }),
    ).toBeTruthy();
  });
});
