import type { CSSProperties } from 'react';

import type { AppBrand } from '@/lib/connections/services';

/** How many heads the stack holds (`pass.css`) */
export const heads = (ids: ReadonlyArray<AppBrand>) =>
  ({ '--wallet-n': ids.length }) as CSSProperties;
