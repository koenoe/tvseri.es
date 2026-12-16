import * as v from 'valibot';

/*
 * Its own module, not home.ts: the web's Home reads it in the browser, and a
 * bundle that imports one schema from a module carries every schema built at
 * its top level.
 */

/**
 * Why a trending show in the spotlight suits this signed-in viewer (the line
 * under the meta row): like a favourite, a finished show or one they're up to
 * date with, or top rated in its genre and unseen. The web writes the sentence.
 */
export const SpotlightLineSchema = v.pipe(
  v.variant('kind', [
    v.object({
      kind: v.picklist(['favorite', 'finished', 'up-to-date']),
      title: v.string(),
    }),
    v.object({ genre: v.string(), kind: v.literal('top-rated') }),
  ]),
  v.readonly(),
);

export type SpotlightLine = v.InferOutput<typeof SpotlightLineSchema>;
