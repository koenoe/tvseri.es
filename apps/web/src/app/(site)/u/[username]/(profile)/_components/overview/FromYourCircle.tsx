import Image from 'next/image';
import {
  Ghost,
  ghostCircle,
  PULSE,
  TextLine,
} from '@/components/ui/ghost/ghosts';
import { usersGlyph } from '@/components/ui/icon/glyphs';
import MetaRow from '@/components/ui/meta/MetaRow';
import RowArrows from '@/components/ui/row/RowArrows';
import SectionHead from '@/components/ui/section/SectionHead';
import { TitleArtFoot } from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import { loadCircle } from '../../_data/circle';
import { loadOverview } from '../../_data/overview';
import type { Profile } from '../../_data/profile';
import { isDayZero } from '../../_lib/dayZero';
import EmptyState from '../blocks/EmptyState';
import FindPeople from './circle/FindPeople';
import { loadPicks } from './circle/loadCircle';
import PickCard, { PICK_WORDS_INSET } from './circle/PickCard';
import PickStage from './circle/PickStage';
import { PICK_BOX, PICK_FLOW, PICK_SIZES, PICK_WIDTH } from './circle/pickRow';

const FRAME =
  'Series you haven’t seen yet, picked from the people whose taste matches yours.';

/**
 * From your circle: shows the people you follow love and you haven't seen.
 * Up to three picks as a row of 400px cards, one in view and the next
 * peeking, paged by the header's arrows. Owner only: a visitor's page has
 * no circle.
 */
export default async function FromYourCircle({
  profile,
}: Readonly<{ profile: Profile }>) {
  if (profile.viewer !== 'owner') {
    return null;
  }
  const circle = await loadCircle(profile);
  const picks = await loadPicks(circle.picks);
  if (picks.length === 0) {
    const dayZero =
      circle.followingCount === 0 && isDayZero(await loadOverview(profile));
    return (
      <Frame>
        <EmptyCircle dayZero={dayZero} following={circle.followingCount} />
      </Frame>
    );
  }
  const sizes = picks.length === 1 ? PICK_SIZES.alone : PICK_SIZES.row;
  const stage = picks.map((loaded, index) => {
    const eager = index === 0;
    return {
      ambient: loaded.series.backdropImage ? (
        <Image
          alt=""
          className="object-cover object-top"
          fill
          sizes="160px"
          src={loaded.series.backdropImage}
        />
      ) : null,
      card: <PickCard eager={eager} loaded={loaded} sizes={sizes} />,
      id: loaded.series.id,
    };
  });
  // the arrows alone (no "More picks": the Circle tab is the way there);
  // they draw themselves only when the row overflows (not for one pick)
  const link = <RowArrows railId={RAIL_ID} reserve={false} title={TITLE} />;
  return (
    <Frame link={link}>
      <PickStage picks={stage} railId={RAIL_ID} />
    </Frame>
  );
}

const TITLE = 'From your circle';
const RAIL_ID = 'from-your-circle-rail';
const FRAME_CLASS = 'flex flex-col gap-5';
const HEAD_CLASS = 'flex flex-col gap-3';
const LINE_CLASS = 'm-0 text-body-sm text-white/60';

/** The row's flow; the cards pulse as one layer */
const GHOST_ROW = cn(PICK_FLOW, 'overflow-hidden', PULSE);
/** A card's box as a flat panel: the one in view and the one peeking */
const GHOST_CARD = cn(PICK_BOX, PICK_WIDTH, 'bg-black/22');
const REMOTE = ghostCircle('absolute top-4 right-4');
/** The Feature variant's logo box */
const PICK_LOGO_GHOST = cn(
  titleArt({ variant: 'feature' }).logo.box,
  'rounded-8',
);

function Frame({
  children,
  link,
}: Readonly<{ children: React.ReactNode; link?: React.ReactNode }>) {
  return (
    <section aria-labelledby="from-your-circle" className={FRAME_CLASS}>
      <div className={HEAD_CLASS}>
        <SectionHead id="from-your-circle" link={link} title={TITLE} />
        <p className={LINE_CLASS}>{FRAME}</p>
      </div>
      {children}
    </section>
  );
}

function EmptyCircle({
  dayZero,
  following,
}: Readonly<{ dayZero: boolean; following: number }>) {
  if (following > 0) {
    return (
      <EmptyState
        glyph={usersGlyph}
        sub="Series the people you follow love, and you haven’t seen, land here."
        title="No picks right now"
      />
    );
  }
  return (
    <EmptyState
      action={<FindPeople />}
      glyph={usersGlyph}
      sub={
        dayZero
          ? 'Picks start with the first person you follow.'
          : 'Follow someone whose taste you trust.'
      }
      title={dayZero ? 'Nobody followed yet' : 'Nobody in your circle yet'}
    />
  );
}

/**
 * The block while it streams: the real head and line, then the row: the
 * card in view with its words as ghosts (logo, facts, the reason, two
 * people) and the ⋯ as a flat shape, and the next card's edge peeking.
 */
export function FromYourCircleSkeleton() {
  return (
    <div aria-hidden="true" className={FRAME_CLASS}>
      <div className={HEAD_CLASS}>
        <SectionHead id="from-your-circle-sk" title={TITLE} />
        <p className={LINE_CLASS}>{FRAME}</p>
      </div>
      <div className={GHOST_ROW}>
        <div className={GHOST_CARD}>
          <TitleArtFoot as="div" inset={PICK_WORDS_INSET} variant="feature">
            <Ghost className={PICK_LOGO_GHOST} />
            <div className="flex flex-col items-start">
              <MetaRow fit="drop">
                <TextLine className="text-meta" width="w-40" />
              </MetaRow>
              <TextLine className="mt-[18px] text-body" width="w-64" />
              <span className="mt-3.5 flex gap-2">
                <Ghost className="h-8 w-36 rounded-full" />
                <Ghost className="h-8 w-28 rounded-full" />
              </span>
            </div>
          </TitleArtFoot>
          <span className={REMOTE} />
        </div>
        <div className={GHOST_CARD} />
      </div>
    </div>
  );
}
