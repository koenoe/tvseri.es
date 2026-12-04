import type { Person } from '@tvseri.es/schemas';

import { eyeGlyph } from '@/components/ui/icon/glyphs';
import SignedInOnly from '@/components/ui/viewer/SignedInOnly';

import { loadViewerPersonWatched } from '../../_data/watched';
import { watchedLine } from '../../_lib/watched';
import Fact, { FACTS } from '../sidebar/Fact';
import SeedWatched from './SeedWatched';

/**
 * The line's frame:
 * a 2px rule, 28px (16 on phones) above one 24px line. The placeholder and
 * the line share it, so the line lands in the space already there.
 */
const FRAME = 'border-t-2 border-white/8 pt-4 lg:pt-7';
const PLACEHOLDER_FRAME = `${FRAME} box-content h-6`;
const WATCHED_FACTS = `${FACTS} ${FRAME}`;

export function WatchedPlaceholder() {
  return (
    <SignedInOnly className={PLACEHOLDER_FRAME} placeholder="person-watched" />
  );
}

/**
 * The viewer's watched line (private): "Watched 74 episodes, 3 of 67
 * shows", and the marks for Career and Shows. A request-time hole in the
 * cached page; signed out it draws nothing.
 */
export default async function WatchedHole({
  gender,
  id,
}: Readonly<{ gender: Person['gender']; id: number }>) {
  const watched = await loadViewerPersonWatched(id, gender);
  if (!watched) {
    // Signed out, the placeholder draws nothing; a stale display cookie
    // keeps its reserved space, so nothing shifts either way
    return <WatchedPlaceholder />;
  }
  if (watched.episodes === 0) {
    // Nothing watched yet: no line, the space kept
    return (
      <span
        aria-hidden="true"
        className="block h-[42px] lg:h-[54px]"
        data-slot="person-watched"
      />
    );
  }
  const line = watchedLine(watched);
  return (
    <>
      <div
        aria-label="Watched, signed in"
        className={WATCHED_FACTS}
        data-slot="person-watched"
        role="group"
      >
        <Fact icon={eyeGlyph}>
          Watched <b className="font-semibold text-white">{line.episodes}</b>,{' '}
          {line.shows}
        </Fact>
      </div>
      <SeedWatched items={watched.items} personId={id} />
    </>
  );
}
