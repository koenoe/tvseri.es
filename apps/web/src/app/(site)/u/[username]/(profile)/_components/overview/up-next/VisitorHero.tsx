import type { TvSeries, UpNextItem } from '@tvseri.es/schemas';
import UpNextFacts from '@/components/up-next/UpNextFacts';
import UpNextItemCard from '@/components/up-next/UpNextItemCard';
import { visitorFacts } from '@/lib/profile/heroCopy';
import showPath from '@/lib/routing/showPath';
import NewToYouTag from '../../blocks/NewToYouTag';
import WatchlistAdd from '../../blocks/WatchlistAdd';

export default function VisitorHero({
  isNew,
  item,
  now,
  series,
}: Readonly<{
  isNew: boolean;
  item: UpNextItem;
  now: number;
  series: TvSeries | null;
}>) {
  const shown = series ? visitorFacts(series, item.runtime) : null;
  const facts = shown ? <UpNextFacts facts={shown} /> : null;
  const actions = (
    <WatchlistAdd
      className="bg-[rgb(15_20_20/0.35)]"
      seriesId={item.seriesId}
      title={item.title}
    />
  );
  // top left, above "Last watched …"
  const tag = isNew ? <NewToYouTag /> : null;
  const href = showPath(item.seriesId, item.slug);
  return (
    <UpNextItemCard
      actions={actions}
      art={series}
      facts={facts}
      href={href}
      item={item}
      loading="eager"
      now={now}
      tag={tag}
    />
  );
}
