import { describe, expect, it } from 'vitest';

import { profileRole } from './profileRole';

describe('profileRole', () => {
  it('is the owner on your own profile, whatever the case', () => {
    expect(profileRole('alex', 'alex')).toBe('owner');
    expect(profileRole('Alex', 'alex')).toBe('owner');
  });

  it('is a visitor on someone else’s profile', () => {
    expect(profileRole('juno', 'alex')).toBe('visitor');
  });

  it('is nobody signed out', () => {
    expect(profileRole('alex', null)).toBeNull();
    expect(profileRole('alex', '')).toBeNull();
  });

  // the pre-paint script embeds it by its source
  it('stands alone', () => {
    const embedded = new Function(`return ${profileRole}`)() as (
      page: string,
      viewer: string | null,
    ) => string | null;
    expect(embedded('Juno', 'juno')).toBe('owner');
  });
});
