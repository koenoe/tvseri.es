import type * as v from 'valibot';
import { describe, expectTypeOf, it } from 'vitest';

import type { UpNextItem } from './profile-page';
import type { UpNextItemSchema } from './write-state';

describe('UpNextItemSchema', () => {
  it('describes the UpNextItem type exactly', () => {
    expectTypeOf<
      Readonly<v.InferOutput<typeof UpNextItemSchema>>
    >().toEqualTypeOf<UpNextItem>();
  });
});
