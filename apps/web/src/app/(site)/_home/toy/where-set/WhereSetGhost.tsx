import { Ghost, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import { TitleArtFoot } from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import { MomentFrame } from '../../feature/Moment';
import { PAGE_COLUMN } from '../../frame';
import { TOY_TITLE } from '../../homeCopy';
import {
  DETAIL,
  DETAIL_CHIP,
  DETAIL_TITLE,
  MAP_BOX,
  WHERE_CARD,
} from './layout';

const TILE = cn(DETAIL, 'rounded-12', GHOST_FILL, PULSE);
const MAP = cn(MAP_BOX, 'rounded-12', PULSE);
const CHIP = cn(DETAIL_CHIP, 'w-32 rounded-full');
/** The Card variant's logo box, on the title box's foot */
const LOGO = cn(titleArt({ variant: 'card' }).logo.box, 'rounded-6');

/**
 * Where are they set?'s placeholder: the card with a flat ghost in the
 * map's box (the dotted map reads as the finished card: no finished
 * surfaces in a skeleton), and the place's tile beside it, from the same
 * layout: the "Set in" chip's pill, the logo's box and the facts' line.
 * No dots: a place may have one show.
 */
export default function WhereSetGhost() {
  return (
    <MomentFrame name="toy" placeholder>
      <div className={PAGE_COLUMN}>
        <h2 className="sr-only">{TOY_TITLE['where-set']}</h2>
        <div className={WHERE_CARD}>
          <Ghost className={MAP} />
          <div className={TILE}>
            <Ghost className={CHIP} />
            <TitleArtFoot variant="card">
              <span className={DETAIL_TITLE}>
                <Ghost className={LOGO} />
              </span>
              <TextLine className="text-meta" width="w-48" />
            </TitleArtFoot>
          </div>
        </div>
      </div>
    </MomentFrame>
  );
}
