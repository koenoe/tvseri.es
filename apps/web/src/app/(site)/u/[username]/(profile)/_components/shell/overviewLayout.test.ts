import { describe, expect, it } from 'vitest';

import { OVERVIEW_SIDEBAR } from './overviewLayout';

describe('OVERVIEW_SIDEBAR', () => {
  it('drops the sidebar’s 64px of air on the overview, so the tail sits only the row gap under the sidebar', () => {
    expect(OVERVIEW_SIDEBAR.split(' ')).toContain('lg:profile-overview:mb-0');
  });
});
