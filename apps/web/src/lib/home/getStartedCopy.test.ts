import { describe, expect, it } from 'vitest';

import { STEP_COPY, stepCopyFor } from './getStartedCopy';

describe('getStartedCopy', () => {
  it('offers CSV import on web only', () => {
    expect(stepCopyFor('web')).toEqual(STEP_COPY);
    expect(stepCopyFor('web').history.body).toContain('or import a CSV.');
    expect(stepCopyFor('ios').history.body).not.toContain('CSV');
    expect(stepCopyFor('ios').history.body.endsWith('.')).toBe(true);
  });
});
