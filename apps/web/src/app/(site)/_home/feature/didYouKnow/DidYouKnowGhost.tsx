import PageDotsGhost from '@/components/ui/dots/PageDotsGhost';
import { ButtonGhost, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { arrowRightGlyph, infoGlyph } from '@/components/ui/icon/glyphs';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import MomentLabel from '@/components/ui/title/MomentLabel';
import cn from '@/lib/cn';
import { FEATURE_TITLE } from '@/lib/home/homeCopy';
import { MomentFrame } from '../Moment';
import OverlineRow from '../OverlineRow';
import {
  DECK,
  DECK_LABEL,
  DECK_OVERLINE,
  FACT_BODY,
  FACT_NUMBER,
  FACT_NUMBER_COLUMN,
  FACT_OPEN,
  FACT_SENTENCE,
  FACT_TEXT_COLUMN,
  FACT_UNIT,
} from './layout';

const CARD = cn(DECK, PULSE);

/** The room the sentence keeps (`FACT_SENTENCE_ROOM`): four lines on a
 * phone, three from md, two in the lg band */
const SENTENCE_BELOW_LG = cn(FACT_SENTENCE, 'lg:hidden');
const SENTENCE_PHONE = cn(FACT_SENTENCE, 'md:hidden');

/** The deck's facts (the API sends up to four) */
const FACT_COUNT = 4;

const LABEL = (
  <MomentLabel
    className={DECK_LABEL}
    glyph={infoGlyph}
    title={FEATURE_TITLE['did-you-know']}
  />
);
const DOTS = <PageDotsGhost count={FACT_COUNT} fill={GHOST_FILL} />;

export default function DidYouKnowGhost() {
  return (
    <MomentFrame name="feature" placeholder>
      <div className={PAGE_COLUMN}>
        <div className={CARD}>
          <OverlineRow className={DECK_OVERLINE} dots={DOTS} label={LABEL} />
          <div className="relative h-full">
            <div className={FACT_BODY}>
              <div className={FACT_NUMBER_COLUMN}>
                <TextLine
                  bar="h-14 md:h-20"
                  className={FACT_NUMBER}
                  width="w-28 md:w-40"
                />
                <TextLine className={FACT_UNIT} width="w-24" />
              </div>
              <div className={FACT_TEXT_COLUMN}>
                <span className="block">
                  <TextLine
                    className={FACT_SENTENCE}
                    width="w-72 md:w-[480px]"
                  />
                  <TextLine
                    className={FACT_SENTENCE}
                    width="w-64 md:w-[400px]"
                  />
                  <TextLine
                    className={SENTENCE_BELOW_LG}
                    width="w-56 md:w-72"
                  />
                  <TextLine className={SENTENCE_PHONE} width="w-40" />
                </span>
                <TextLine className="text-meta" width="w-48" />
                <ButtonGhost
                  className={FACT_OPEN}
                  icon={arrowRightGlyph}
                  width="w-28"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </MomentFrame>
  );
}
