import {
  type HistoryEntry,
  type HistorySession,
  isPastCutoff,
  type PageCursor,
  type ServiceReader,
} from '@/lib/connections/reader';

/**
 * What the sync does with a page against its cut-off (lib/connections/sync.ts
 * `syncEntries`): it takes the entries up to the first one before the
 * cut-off, and that one ends the run
 */

/** The entries the sync takes from a page: everything it writes comes from these */
export const takenBySync = (
  entries: ReadonlyArray<HistoryEntry>,
  stopBefore: number | null,
): ReadonlyArray<HistoryEntry> => {
  const at = entries.findIndex(({ watchedAt }) =>
    isPastCutoff(watchedAt, stopBefore),
  );
  return at === -1 ? entries : entries.slice(0, at);
};

/** Whether the page ends the run */
export const endsRun = (
  entries: ReadonlyArray<HistoryEntry>,
  stopBefore: number | null,
) => entries.some(({ watchedAt }) => isPastCutoff(watchedAt, stopBefore));

/**
 * The pages one run reads, as the sync loop reads them: on from page 0 by
 * each page's cursor until a page ends the run or the history does.
 * `tellReader: false` keeps the cut-off from the reader, as before readers
 * knew it: what the sync takes must be the same either way.
 */
export const readRun = async (
  session: HistorySession,
  stopBefore: number | null,
  { tellReader = true }: Readonly<{ tellReader?: boolean }> = {},
) => {
  const taken: HistoryEntry[] = [];
  let from: PageCursor | null | undefined;
  for (let page = 0; page < 100; page += 1) {
    const read = await session.readPage(page, {
      from,
      hasTime: () => true,
      ...(tellReader && { stopBefore }),
    });
    if (!read.ok || 'walking' in read) {
      throw new Error(`page ${page} not read: ${JSON.stringify(read)}`);
    }
    const { entries, more } = read.page;
    taken.push(...takenBySync(entries, stopBefore));
    if (
      endsRun(entries, stopBefore) ||
      (entries.length === 0 && !more) ||
      read.next === null
    ) {
      return { pages: page + 1, taken };
    }
    from = read.next;
  }
  throw new Error('no end');
};

/**
 * `reader` as it was before readers knew the cut-off: its pages read whole,
 * for a differential test against the reader itself
 */
export const withoutCutoff = (reader: ServiceReader): ServiceReader => ({
  ...reader,
  open: async (secret, profileId) => {
    const opened = await reader.open(secret, profileId);
    if (!opened.ok) {
      return opened;
    }
    const { session } = opened;
    return {
      ok: true,
      session: {
        readPage: (page, options) =>
          session.readPage(page, options && { ...options, stopBefore: null }),
        get secret() {
          return session.secret;
        },
      },
    };
  },
});
