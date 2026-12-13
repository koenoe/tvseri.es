import { describe, expect, it } from 'vitest';

import { welcomePath } from './link';

describe('welcomePath', () => {
  it('opens the welcome at its start, or at one step', () => {
    expect(welcomePath()).toBe('/welcome');
    expect(welcomePath({ step: 'watching' })).toBe('/welcome?step=watching');
  });

  it('carries where it goes after, but never Home: that is its default', () => {
    expect(welcomePath({ next: '/1396/breaking-bad?season=2' })).toBe(
      '/welcome?next=%2F1396%2Fbreaking-bad%3Fseason%3D2',
    );
    expect(welcomePath({ next: '/' })).toBe('/welcome');
    expect(welcomePath({ next: '/u/nina', step: 'history' })).toBe(
      '/welcome?step=history&next=%2Fu%2Fnina',
    );
  });
});
