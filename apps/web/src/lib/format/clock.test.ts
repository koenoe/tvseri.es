import { describe, expect, it } from 'vitest';

import { formatClock } from './clock';

describe('formatClock', () => {
  it('is the 24-hour time, two digits each, in the zone given', () => {
    const at = Date.parse('2026-12-01T21:05:00Z');
    expect(formatClock(at, 'UTC')).toBe('21:05');
    expect(formatClock(at, 'America/New_York')).toBe('16:05');
  });

  it('starts the day at 00, not 24', () => {
    expect(formatClock(Date.parse('2026-12-01T00:07:00Z'), 'UTC')).toBe(
      '00:07',
    );
  });

  it('is the viewer’s own time without a zone', () => {
    const at = Date.parse('2026-12-01T09:30:00Z');
    expect(formatClock(at)).toBe(
      formatClock(at, Intl.DateTimeFormat().resolvedOptions().timeZone),
    );
  });
});
