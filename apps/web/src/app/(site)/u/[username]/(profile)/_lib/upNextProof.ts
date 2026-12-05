import type { UpNextItem } from '@tvseri.es/schemas';

import { type UpNextProof, upNextProofOf } from '@/lib/marking/upNext';

/**
 * What the show's Up next item proves for a lane row (Catching up, Almost
 * done), which lists only shows Up next lists too (`upNextProofOf`)
 */
export function upNextProofFor(
  row: Readonly<{ seriesId: number }>,
  upNext: ReadonlyArray<UpNextItem>,
): UpNextProof | undefined {
  const item = upNext.find((candidate) => candidate.seriesId === row.seriesId);
  return item ? upNextProofOf(item) : undefined;
}
