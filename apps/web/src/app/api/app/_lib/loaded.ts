import 'server-only';

import { ApiError } from '@/lib/api/client';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';

/** What the answer can't do without: an outage is a failed read, never an answer */
export function loaded<T>(value: T | Unavailable): T {
  if (isUnavailable(value)) {
    throw new ApiError(503, 'Unavailable');
  }
  return value;
}
