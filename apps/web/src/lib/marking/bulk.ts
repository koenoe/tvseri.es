import type {
  BulkLibraryInput,
  BulkLibraryOp,
  BulkLibraryResult,
  LibraryList,
} from '@tvseri.es/schemas';
import type { ActionResult } from '@/lib/actions/result';
import { settled } from './chain';
import { STOPPED_NOTICE } from './copy';
import { withMembership } from './state';
import type { MarkingStoreApi } from './store';
import { reportFailure, type ToastInput } from './toasts';

/** One selected show: its id and its date on the shelf (Undo re-adds with it) */
export type BulkItem = Readonly<{ id: number; addedAt?: number }>;

export type BulkDeps = Readonly<{
  bulkLibrary: (
    input: BulkLibraryInput,
  ) => Promise<ActionResult<BulkLibraryResult>>;
  isSignedIn: () => boolean;
  promptSignIn: () => void;
  store: MarkingStoreApi;
  toast: (input: ToastInput) => void;
}>;

export type BulkOptions = Readonly<{
  /** At once, the shows this call writes (an add skips ones already on the list) */
  onApply?: (ids: ReadonlyArray<number>) => void;
  /** The applied shows whose write failed, put back */
  onRollBack?: (ids: ReadonlyArray<number>) => void;
  /** After Undo put everything back (the page reloads its list) */
  onUndone?: () => void;
}>;

const INVERSE: Readonly<Record<BulkLibraryOp, BulkLibraryOp>> = {
  'favourites-add': 'favourites-remove',
  'favourites-remove': 'favourites-add',
  // Undo of Watching again stops it again (at the same place, so its date stays)
  resume: 'stop',
  stop: 'unstop',
  unstop: 'stop',
  'watchlist-add': 'watchlist-remove',
  'watchlist-remove': 'watchlist-add',
};

const shows = (count: number) => `${count} series`;

/** "Removed 4 series from your watchlist" */
const DONE: Readonly<Record<BulkLibraryOp, (count: number) => string>> = {
  'favourites-add': (n) => `Added ${shows(n)} to your favourites`,
  'favourites-remove': (n) => `Removed ${shows(n)} from your favourites`,
  resume: (n) => `Watching ${shows(n)} again`,
  stop: (n) => `Stopped ${shows(n)}`,
  unstop: (n) => `${shows(n)} no longer stopped`,
  'watchlist-add': (n) => `Added ${shows(n)} to your watchlist`,
  'watchlist-remove': (n) => `Removed ${shows(n)} from your watchlist`,
};

/** An add whose shows were all on the list already */
const ALREADY: Readonly<Partial<Record<BulkLibraryOp, string>>> = {
  'favourites-add': 'Already in your favourites',
  'watchlist-add': 'Already on your watchlist',
};

/** "2 couldn't be removed" */
const FAILED: Readonly<Record<BulkLibraryOp, string>> = {
  'favourites-add': 'added',
  'favourites-remove': 'removed',
  resume: 'set to watching again',
  stop: 'stopped',
  unstop: 'put back',
  'watchlist-add': 'added',
  'watchlist-remove': 'removed',
};

/** Whether an op stops the shows (`true`) or ends their stop (`false`) */
const STOP_CHANGE: Readonly<Partial<Record<BulkLibraryOp, boolean>>> = {
  resume: false,
  stop: true,
  unstop: false,
};

/** The list an op changes in the library ids, and how */
const LIST_CHANGE: Readonly<
  Partial<Record<BulkLibraryOp, readonly [LibraryList, boolean]>>
> = {
  'favourites-add': ['favorites', true],
  'favourites-remove': ['favorites', false],
  'watchlist-add': ['watchlist', true],
  'watchlist-remove': ['watchlist', false],
};

/**
 * The Library's bulk actions: the library ids change at once, one server
 * action does the writes (6 at a time, on the server), one toast says what
 * happened with Undo (the inverse op, with each show's original date), and
 * shows that failed roll back with "2 couldn't be removed · Try again".
 * An add skips the shows already on its list. Lists and prefs only: no
 * watched write exists here. Resolves which shows were done and which failed.
 */
export function createBulk(deps: BulkDeps) {
  const { store } = deps;

  function applyIds(op: BulkLibraryOp, ids: ReadonlyArray<number>) {
    const stops = STOP_CHANGE[op];
    if (stops !== undefined) {
      // every lane and shelf drops (or brings back) the shows at once
      for (const id of ids) {
        store.getState().setStopped(id, stops);
      }
      store
        .getState()
        .updateLibraryIds((library) =>
          withMembership(library, 'stopped', ids, stops),
        );
    }
    const change = LIST_CHANGE[op];
    if (change) {
      const [list, on] = change;
      store
        .getState()
        .updateLibraryIds((library) => withMembership(library, list, ids, on));
    }
  }

  /**
   * An add leaves out the shows already on its list: rewriting one would
   * replace its date, and Undo or a rollback would take it off the list
   */
  function toWrite(op: BulkLibraryOp, items: ReadonlyArray<BulkItem>) {
    const change = LIST_CHANGE[op];
    const library = store.getState().library;
    if (!change?.[1] || library.status !== 'ready') {
      return items;
    }
    const on = new Set(library.ids[change[0]]);
    return items.filter((item) => !on.has(item.id));
  }

  async function bulk(
    op: BulkLibraryOp,
    picked: ReadonlyArray<BulkItem>,
    options: BulkOptions & Readonly<{ quiet?: boolean }> = {},
  ): Promise<BulkLibraryResult> {
    if (picked.length === 0) {
      return { done: [], failed: [] };
    }
    if (!deps.isSignedIn()) {
      deps.promptSignIn();
      return { done: [], failed: picked.map((item) => item.id) };
    }
    const items = toWrite(op, picked);
    if (items.length === 0) {
      const title = ALREADY[op];
      if (title && !options.quiet) {
        deps.toast({ title });
      }
      return { done: [], failed: [] };
    }
    const ids = items.map((item) => item.id);
    const rollBack = (back: ReadonlyArray<number>) => {
      applyIds(INVERSE[op], back);
      if (back.length > 0) {
        options.onRollBack?.(back);
      }
    };
    applyIds(op, ids);
    options.onApply?.(ids);
    const result = await settled(() =>
      deps.bulkLibrary({
        items: items.map(({ addedAt, id }) =>
          addedAt === undefined ? { id } : { addedAt, id },
        ),
        op,
      }),
    );
    if (!result.ok) {
      rollBack(ids);
      reportFailure(deps, result.error);
      return { done: [], failed: ids };
    }
    const { done, failed } = result.data;
    rollBack(failed);
    if (failed.length > 0) {
      const retry = items.filter((item) => failed.includes(item.id));
      deps.toast({
        action: {
          label: 'Try again',
          onClick: () => {
            void bulk(op, retry, options);
          },
        },
        title: `${failed.length} couldn’t be ${FAILED[op]}`,
        tone: 'error',
      });
    } else if (!options.quiet) {
      const undo = items.filter((item) => done.includes(item.id));
      deps.toast({
        action: {
          label: 'Undo',
          onClick: () => {
            void bulk(INVERSE[op], undo, { quiet: true }).then((back) => {
              if (back.done.length > 0) {
                options.onUndone?.();
              }
            });
          },
        },
        ...(result.data.firstStop && { note: STOPPED_NOTICE }),
        title: DONE[op](done.length),
      });
    }
    return { done, failed };
  }

  return bulk;
}

export type Bulk = ReturnType<typeof createBulk>;
