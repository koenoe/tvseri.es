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
import cn from '@/lib/cn';
import profilePath from '@/lib/routing/profilePath';
import { loadCircle } from '../../_data/circle';
import { loadOverview } from '../../_data/overview';
import type { Profile } from '../../_data/profile';
import { isDayZero } from '../../_lib/dayZero';
import EmptyState from '../blocks/EmptyState';
import HeadLink from '../blocks/HeadLink';
import { LinkGhost } from '../blocks/LaneGhost';
import FindPeople from './circle/FindPeople';
import { loadPicks } from './circle/loadCircle';
import PickCard, { PICK_CONTENT } from './circle/PickCard';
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
  const circleHref = profilePath(profile.user.username, 'circle');
  // the arrows draw themselves only when the row overflows (not for one pick)
  const link = (
    <span className="flex shrink-0 items-center gap-4">
      <RowArrows railId={RAIL_ID} title={TITLE} />
      <HeadLink href={circleHref}>More picks</HeadLink>
    </span>
  );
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
  const link = <LinkGhost alone width="w-24" />;
  return (
    <div aria-hidden="true" className={FRAME_CLASS}>
      <div className={HEAD_CLASS}>
        <SectionHead id="from-your-circle-sk" link={link} title={TITLE} />
        <p className={LINE_CLASS}>{FRAME}</p>
      </div>
      <div className={GHOST_ROW}>
        <div className={GHOST_CARD}>
          <div className={PICK_CONTENT}>
            <Ghost className="h-[72px] w-[300px] max-w-full rounded-8" />
            <MetaRow className="mt-5 xl:mt-[22px]" fit="drop">
              <TextLine className="text-meta" width="w-40" />
            </MetaRow>
            <TextLine className="mt-[18px] text-body" width="w-64" />
            <span className="mt-3.5 flex gap-2">
              <Ghost className="h-8 w-36 rounded-full" />
              <Ghost className="h-8 w-28 rounded-full" />
            </span>
          </div>
          <span className={REMOTE} />
        </div>
        <div className={GHOST_CARD} />
      </div>
    </div>
  );
}
