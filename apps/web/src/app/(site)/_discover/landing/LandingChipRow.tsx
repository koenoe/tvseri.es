import 'server-only';

import RowError from '@/components/ui/row/RowError';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import type { ChipTab } from '@/lib/discover/data/rowSources';
import { keywordLabel } from '@/lib/discover/format';
import type { RowLoader } from '@/lib/discover/landing/planRow';
import LandingRow from './LandingRow';

type Props = Readonly<{
  id: string;
  /** this row's index in `loaders` */
  index: number;
  loaders: ReadonlyArray<RowLoader>;
  loadTabs: (slug: string) => Promise<ReadonlyArray<ChipTab> | Unavailable>;
  slug: string;
  switchLabel: string;
  title: string;
}>;

/**
 * The failed row when the facts are `Unavailable`, nothing without tabs. Put it
 * in a `LandingRowSlot` with `switcher`.
 */
export default async function LandingChipRow({
  id,
  index,
  loaders,
  loadTabs,
  slug,
  switchLabel,
  title,
}: Props) {
  const found = await loadTabs(slug);
  if (isUnavailable(found)) {
    return <RowError id={id} state="unavailable" title={title} />;
  }
  if (found.length === 0) {
    return null;
  }
  const labels = found.map((tab) => ({
    key: tab.key,
    label: keywordLabel(tab.name),
  }));
  return (
    <LandingRow
      id={id}
      index={index}
      loaders={loaders}
      switchLabel={switchLabel}
      tabs={labels}
      title={title}
    />
  );
}
