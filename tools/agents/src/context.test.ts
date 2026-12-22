import { describe, expect, it } from 'vitest';
import { sharedDirFor } from './context.ts';

describe('sharedDirFor', () => {
  it('sits next to the main checkout unless overridden', () => {
    expect(sharedDirFor('/work/repo', {})).toBe('/work/.tvseries-agents');
    expect(sharedDirFor('/work/repo', { TVSERIES_AGENTS_DIR: '/x/y' })).toBe(
      '/x/y',
    );
  });
});
