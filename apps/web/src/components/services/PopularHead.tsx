import Dot from '@/components/ui/lane/Dot';
import cn from '@/lib/cn';

import {
  PICK_COUNT_CLASS,
  PICK_TITLE_CLASS,
  PICK_TOOLS_CLASS,
  POPULAR_FILTER_CLASS,
  POPULAR_HEAD_CLASS,
  POPULAR_TITLE_CLASS,
} from './popularStyles';
import ServiceFilter from './ServiceFilter';

/** Popular's title with its dot, and the filter (with the welcome's count) */
export default function PopularHead({
  count,
  filterable,
  inColumn,
  label,
  onQuery,
  query,
  titleId,
}: Readonly<{
  /** The welcome's "2 picked": present for the picker only */
  count?: string;
  filterable: boolean;
  /** In a column with the region line, whose gap spaces them */
  inColumn: boolean;
  label: string;
  onQuery: (query: string) => void;
  query: string;
  titleId: string;
}>) {
  const pick = count !== undefined;
  const Title = pick ? 'h2' : 'h3';
  const titleClass = pick ? PICK_TITLE_CLASS : 'text-body';
  const filter =
    !pick || filterable ? (
      <ServiceFilter
        className={cn(POPULAR_FILTER_CLASS, pick && 'ml-0')}
        // Settings draws its icon a pixel smaller
        iconClassName={pick ? undefined : 'size-[15px]'}
        onQuery={onQuery}
        query={query}
      />
    ) : null;
  const headClass = cn(POPULAR_HEAD_CLASS, inColumn && 'mb-0');
  return (
    <div className={headClass}>
      <span className={POPULAR_TITLE_CLASS}>
        <Dot colour="bg-white/35" />
        <Title className={titleClass} id={titleId}>
          {label}
        </Title>
      </span>
      {pick ? (
        <div className={PICK_TOOLS_CLASS}>
          <span aria-live="polite" className={PICK_COUNT_CLASS}>
            {count}
          </span>
          {filter}
        </div>
      ) : (
        filter
      )}
    </div>
  );
}
