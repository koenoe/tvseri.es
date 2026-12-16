/** The shelf's box: the placeholder takes the same */
export const SHELF_CARD_CLASS =
  'flex flex-col gap-4 rounded-20 bg-[linear-gradient(160deg,rgb(0_255_255/0.07),rgb(255_255_255/0.03)_45%)] p-6 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)] max-md:rounded-18 max-md:px-3.5 max-md:py-[18px]';
export const SHELF_HEAD_CLASS = 'flex items-center gap-3';
export const SHELF_HINT_CLASS =
  '-mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-2 text-meta text-white/60';
export const SHELF_LIST_CLASS = 'flex select-none flex-col gap-1.5';
/** One row: handle, place, logo, name, remove (phones: 44px targets) */
export const SHELF_ROW_CLASS =
  'relative flex h-14 items-center gap-2.5 rounded-12 bg-white/4 px-2 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.05)] max-md:gap-2 max-md:px-1';
/** The note under the list: why a connected service has no × (`SyncedNote`) */
export const SHELF_NOTE_CLASS =
  'flex items-start gap-2 text-meta text-white/60';
/** What it says up to its link (`SyncedNote` links the last words) */
export const SHELF_NOTE_LEAD =
  'Connected services stay in your list while they sync. To remove one, disconnect it in';
export const SHELF_NOTE_LINK = 'connected apps';
/** All of it, the placeholder's bar taking the same line boxes */
export const SHELF_NOTE_TEXT = `${SHELF_NOTE_LEAD} ${SHELF_NOTE_LINK}.`;
