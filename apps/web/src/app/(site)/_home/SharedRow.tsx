import { type ComponentType, type ReactNode, Suspense } from 'react';

import { cookieViewer } from '@/auth/viewerContext';
import { SIGNED_IN_ONLY, SIGNED_OUT_ONLY } from '@/components/ui/viewer/reveal';
import cn from '@/lib/cn';

import { getSharedRows, type SharedRows } from './data/home';
import { getViewerRows } from './data/viewer';

type RowKey = keyof SharedRows;

/** Which of the row's two copies a view draws */
export type RowCopy = 'shared' | 'viewer';

/**
 * A row's element id for its copy. Signed in, the page holds both copies
 * (the shared one hidden), so the viewer's ids carry `-viewer`: each id is
 * on the page once, and the arrows, `aria-controls` and Back's scroll
 * restore find the row that shows, not the hidden one.
 */
export const copyId = (id: string, copy: RowCopy) =>
  copy === 'viewer' ? `${id}-viewer` : id;

/** What a section draws of its row, signed out and signed in alike */
export type RowViewProps<K extends RowKey> = Readonly<{
  /** which copy this is; its element ids go through `copyId` */
  copy: RowCopy;
  day: string;
  /** The page's placeholder for the section, which its failure keeps */
  placeholder: ReactNode;
  row: SharedRows[K];
}>;

type Props<K extends RowKey> = Readonly<{
  day: string;
  placeholder: ReactNode;
  row: K;
  view: ComponentType<RowViewProps<K>>;
}>;

const signedOut = { [SIGNED_OUT_ONLY]: '' };
const signedIn = { [SIGNED_IN_ONLY]: '' };

/**
 * The shared copy against what the request streams in. The display
 * cookie's pre-paint hint (`reveal.ts`) already picks the shared row or the
 * placeholder; these two catch a wrong hint: a viewer's row arriving hides
 * the shared copy (signed in without the hint), and no viewer (the hint
 * outlived the session) brings it back.
 */
const ROW = cn(
  'contents',
  '[&:has(>[data-viewer-row])>[data-shared-row]]:hidden!',
  '[&:has(>[data-viewer-none])>[data-shared-row]]:contents!',
);

/**
 * The signed-in viewer's own row; signed out (or the session unreadable)
 * an empty marker, so nothing is rendered or sent twice
 */
async function ViewerRow<K extends RowKey>({
  day,
  placeholder,
  row,
  view: View,
}: Props<K>) {
  const rows = await cookieViewer()
    .then((ctx) => getViewerRows(ctx, day))
    .catch(() => null);
  if (!rows) {
    return <span data-viewer-none="" hidden />;
  }
  const drawn = (await rows[row]) as SharedRows[K];
  return (
    <div className="contents" data-viewer-row="">
      <View copy="viewer" day={day} placeholder={placeholder} row={drawn} />
    </div>
  );
}

/**
 * A shared row: the signed-out page's (`getSharedRows`) in the static
 * shell, outside the request's hole, so a signed-out visitor gets it once.
 * A signed-in viewer (the display cookie says so before the first paint)
 * gets the section's placeholder instead while their own row streams in:
 * the rows above them and their library change what it draws, so the
 * first row they see is final and nothing moves after it.
 */
export default async function SharedRow<K extends RowKey>({
  day,
  placeholder,
  row,
  view: View,
}: Props<K>) {
  const shared = await getSharedRows(day);
  const ghost = (
    <div {...signedIn} className="hidden">
      {placeholder}
    </div>
  );
  return (
    <div className={ROW}>
      <div {...signedOut} className="contents" data-shared-row="">
        <View
          copy="shared"
          day={day}
          placeholder={placeholder}
          row={shared[row]}
        />
      </div>
      <Suspense fallback={ghost}>
        <ViewerRow day={day} placeholder={placeholder} row={row} view={View} />
      </Suspense>
    </div>
  );
}
