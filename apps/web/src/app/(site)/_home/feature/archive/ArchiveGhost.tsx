import { PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { clockGlyph } from '@/components/ui/icon/glyphs';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import MomentLabel from '@/components/ui/title/MomentLabel';
import cn from '@/lib/cn';
import { FEATURE_TITLE } from '@/lib/home/homeCopy';
import { PICTURE_BLEED } from '../../pictureCard';
import { MomentFrame } from '../Moment';
import {
  ARCHIVE_CARD,
  ARCHIVE_FADE,
  ARCHIVE_LABEL,
  ARCHIVE_TEXT,
} from './FromTheArchive';

const CARD = cn(ARCHIVE_CARD, PULSE);

/** The lines take the block's width (600 from md), not their own */
const TEXT = cn(ARCHIVE_TEXT, 'w-full');

/** On a phone the sentences take four lines (the why line one, from 360) */
const BODY_PHONE = 'text-body md:hidden';

/**
 * Frame included (no title above): the text block's lines where they land, each
 * in its text's type style.
 */
export default function ArchiveGhost() {
  return (
    <MomentFrame name="feature" placeholder>
      <div className={PAGE_COLUMN}>
        <div className={CARD}>
          <span aria-hidden="true" className={PICTURE_BLEED}>
            <span className={ARCHIVE_FADE} />
          </span>
          <MomentLabel
            className={ARCHIVE_LABEL}
            glyph={clockGlyph}
            title={FEATURE_TITLE.archive}
          />
          <span className={TEXT}>
            <TextLine bar="h-5" className="text-title-1" width="w-56 md:w-72" />
            <span className="block">
              <TextLine className="text-body" width="w-full" />
              <TextLine className="text-body" width="w-11/12" />
              <TextLine className={BODY_PHONE} width="w-full" />
              <TextLine className={BODY_PHONE} width="w-1/3" />
            </span>
            <TextLine className="text-meta" width="w-48" />
            <TextLine className="text-body-sm" width="w-64" />
          </span>
        </div>
      </div>
    </MomentFrame>
  );
}
