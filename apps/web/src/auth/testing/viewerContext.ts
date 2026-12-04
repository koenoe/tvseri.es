import type { User } from '@tvseri.es/schemas';
import { vi } from 'vitest';

import type { ViewerContext } from '@/auth/viewerContext';

/** A viewer context for a core's tests: `user` is the profile it reads */
export const viewerWith = (user: Partial<User> | null) =>
  ({
    accessToken: 'token-rae',
    id: 'u-rae',
    user: vi.fn(async () =>
      user ? ({ id: 'u-rae', username: 'rae', ...user } as User) : null,
    ),
  }) satisfies ViewerContext;
