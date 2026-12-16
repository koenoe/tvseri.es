import { describe, expect, it } from 'vitest';

import nextScene from './nextScene';

const IDS = ['severance', 'twin-peaks', 'the-bear'];

describe('nextScene', () => {
  it('never draws the scene the tab saw last', () => {
    for (const random of [0, 0.34, 0.5, 0.67, 0.999]) {
      expect(nextScene(IDS, 'twin-peaks', () => random)).not.toBe('twin-peaks');
    }
  });

  it('draws every other scene, so the rotation reaches them all', () => {
    expect(nextScene(IDS, 'twin-peaks', () => 0)).toBe('severance');
    expect(nextScene(IDS, 'twin-peaks', () => 0.999)).toBe('the-bear');
  });

  it('draws from all of them on a first visit or an id it no longer has', () => {
    expect(nextScene(IDS, null, () => 0)).toBe('severance');
    expect(nextScene(IDS, null, () => 0.999)).toBe('the-bear');
    expect(nextScene(IDS, 'dark', () => 0.5)).toBe('twin-peaks');
  });

  it('keeps a lone scene, as there is nothing else to show', () => {
    expect(nextScene(['severance'], 'severance', () => 0.5)).toBe('severance');
  });
});
