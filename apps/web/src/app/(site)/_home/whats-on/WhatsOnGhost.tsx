import { Ghost, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { onAirGlyph } from '@/components/ui/icon/glyphs';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import MomentLabel from '@/components/ui/title/MomentLabel';
import { TitleArtFoot } from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import { HOME_TITLE } from '@/lib/home/homeCopy';
import { ACTION_PAIR } from '../actionPair';
import {
  CAPTION_CHANNEL,
  CAPTION_META,
  CAPTION_TOP,
  CHANNEL,
  CHANNELS,
  REMOTE,
  REMOTE_HEAD,
  REMOTE_LABEL,
  SCREEN,
  WHATS_ON_GRID,
} from './layout';

// Flat ghosts only (no finished surfaces or controls in a
// skeleton): the TV is a ghost block, not its dark screen; buttons, the
// arrows and the channel numbers are ghost shapes in their boxes. The
// label row's icon and words are static copy, so they are real.
const TV = cn(SCREEN, GHOST_FILL);
const ROW = cn(CHANNEL, 'cursor-default hover:bg-transparent');
const META = cn('text-meta', CAPTION_META);
const LOGO = cn(titleArt({ variant: 'feature' }).logo.box, 'rounded-8');
const PILL = 'h-9 rounded-full';
const OPEN_PILL = cn(PILL, 'w-40');
const SECOND_PILL = cn(PILL, 'w-32');
const COLUMN = cn(PAGE_COLUMN, PULSE);
const ARROW = 'size-8 rounded-full';

/** One show per service: the API's usual count, when the day's isn't known */
const USUAL_CHANNELS = 6;

export default function WhatsOnGhost({
  count = USUAL_CHANNELS,
}: Readonly<{ count?: number }>) {
  const rows = Array.from({ length: count }, (_, index) => index);
  return (
    <div aria-hidden className={COLUMN} data-placeholder="whats-on">
      <div className={WHATS_ON_GRID}>
        <div className={TV}>
          <span className={CAPTION_TOP}>
            <TextLine bar="h-5" className={CAPTION_CHANNEL} width="w-16" />
            <TextLine className="text-body-sm" width="w-24" />
          </span>
          <TitleArtFoot as="div" variant="feature">
            <Ghost className={LOGO} />
            <TextLine className={META} width="w-48" />
            <span className={ACTION_PAIR}>
              <Ghost className={OPEN_PILL} />
              <Ghost className={SECOND_PILL} />
            </span>
          </TitleArtFoot>
        </div>
        <div className={REMOTE}>
          <div className={REMOTE_HEAD}>
            <MomentLabel
              className={REMOTE_LABEL}
              glyph={onAirGlyph}
              title={HOME_TITLE['whats-on']}
            />
            <Ghost className={ARROW} />
            <Ghost className={ARROW} />
          </div>
          <div className={CHANNELS}>
            {rows.map((n) => (
              <span className={ROW} data-channel-ghost="" key={n}>
                <TextLine className="text-meta" width="w-5" />
                <Ghost className="size-7 rounded-6" />
                <span className="flex min-w-0 flex-col">
                  <TextLine className="text-body-sm" width="w-24" />
                  <TextLine className="text-caption" width="w-32" />
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
