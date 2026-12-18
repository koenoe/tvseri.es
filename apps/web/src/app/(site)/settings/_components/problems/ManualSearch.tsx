'use client';

import {
  type ChangeEvent,
  type Ref,
  useDeferredValue,
  useEffect,
  useState,
} from 'react';

import Button from '@/components/ui/button/Button';
import {
  SMALL_INPUT,
  SMALL_INPUT_SLOT,
} from '@/components/ui/field/smallInput';
import { searchGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import {
  MANUAL_SEARCH_WORDS,
  noSeriesLine,
  seriesFoundLine,
} from '@/lib/import/problemWords';
import { createSearchClient } from '@/lib/search/fetchSearch';
import { searchKey } from '@/lib/search/searchKey';
import type { SearchShow } from '@/lib/search/searchView';

import OptionChip from './OptionChip';
import { SMALL_BUTTON } from './styles';

/** One client for the page: answers are kept per query, as in the overlay. */
const client = createSearchClient();

const QUERY_SLOT = `${SMALL_INPUT_SLOT} h-8`;

type Answer = Readonly<
  | { key: string; series: ReadonlyArray<SearchShow> }
  | { key: string; failed: true }
>;

/** What a search came to, for screen readers; nothing while it searches */
const spokenOf = (
  failed: boolean,
  series: ReadonlyArray<SearchShow> | null,
  query: string,
) => {
  if (failed) {
    return MANUAL_SEARCH_WORDS.failed;
  }
  if (series === null) {
    return '';
  }
  return series.length === 0
    ? noSeriesLine(query)
    : seriesFoundLine(series.length);
};

/**
 * Screen readers hear how each search went from a region mounted, empty, with
 * the box: one that mounts with its text often goes unannounced.
 */
export default function ManualSearch({
  inputRef,
  onPick,
  onSkip,
  query: initialQuery,
}: Readonly<{
  /** The box, for the press that opens it to focus */
  inputRef?: Ref<HTMLInputElement>;
  onPick: (show: SearchShow) => void;
  /** Skip it, beside the box; a place with its own Skip leaves it out */
  onSkip?: () => void;
  query: string;
}>) {
  const [query, setQuery] = useState(initialQuery);
  const key = searchKey(useDeferredValue(query));
  const [opened] = useState<Answer | null>(() => {
    const cached = client.cached(searchKey(initialQuery));
    return cached
      ? { key: searchKey(initialQuery), series: cached.series }
      : null;
  });
  const [answer, setAnswer] = useState(opened);

  // Fetching follows the typed query (a subscription to the network, not derived state)
  useEffect(() => {
    if (!key) {
      return;
    }
    const cached = client.cached(key);
    if (cached) {
      setAnswer({ key, series: cached.series });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      client
        .fetchSearch(key, controller.signal)
        .then((view) => setAnswer({ key, series: view.series }))
        .catch(() => {
          if (!controller.signal.aborted) {
            setAnswer({ failed: true, key });
          }
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  const onChange = (event: ChangeEvent<HTMLInputElement>) =>
    setQuery(event.target.value);
  const current = answer && answer.key === key ? answer : null;
  const series = current && 'series' in current ? current.series : null;
  const failed = current !== null && 'failed' in current;
  // An answer known as the box opens is drawn at once but said only when
  // the effect hands it over again: the region must be there, empty, first
  const spoken = current === opened ? '' : spokenOf(failed, series, query);

  return (
    <div className="flex flex-col gap-3 rounded-12 bg-black/22 px-4 py-3 text-meta leading-5 text-white/80 focus-within:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.45)]">
      <div className="flex items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <Icon className="shrink-0" glyph={searchGlyph} size={13} />
          <span className="sr-only">{MANUAL_SEARCH_WORDS.placeholder}</span>
          <span className={QUERY_SLOT}>
            <input
              className={SMALL_INPUT}
              onChange={onChange}
              placeholder={MANUAL_SEARCH_WORDS.placeholder}
              ref={inputRef}
              type="search"
              value={query}
            />
          </span>
        </label>
        {onSkip ? (
          <Button
            className={SMALL_BUTTON}
            onClick={onSkip}
            size="xs"
            variant="quiet"
          >
            <span className="text-body-sm">Skip it</span>
          </Button>
        ) : null}
      </div>
      {/* Out of the flow, so it takes no gap */}
      <span className="sr-only" role="status">
        {spoken}
      </span>
      <SearchResults
        failed={failed}
        onPick={onPick}
        query={query}
        series={series}
      />
    </div>
  );
}

function SearchResults({
  failed,
  onPick,
  query,
  series,
}: Readonly<{
  failed: boolean;
  onPick: (show: SearchShow) => void;
  query: string;
  series: ReadonlyArray<SearchShow> | null;
}>) {
  if (failed) {
    return <span>{MANUAL_SEARCH_WORDS.failed}</span>;
  }
  if (series === null) {
    return <span>{MANUAL_SEARCH_WORDS.searching}</span>;
  }
  if (series.length === 0) {
    const line = noSeriesLine(query);
    return <span>{line}</span>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {series.map((show) => (
        <OptionChip key={show.id} onPick={onPick} value={show}>
          {show.releaseYear
            ? `${show.title} · ${show.releaseYear}`
            : show.title}
        </OptionChip>
      ))}
    </div>
  );
}
