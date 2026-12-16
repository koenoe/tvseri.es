import { CARD_RADIUS } from '@/components/ui/card/cardStyles';
import InputShell from '@/components/ui/field/InputShell';
import {
  ButtonFace,
  FLAT,
  TextGhost,
  TextLine,
} from '@/components/ui/ghost/ghosts';
import { shuffleGlyph } from '@/components/ui/icon/glyphs';
import { GHOST_FILL, GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import { usernameHint } from '@/lib/account/usernameHint';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import { RULES_CLASS, rulesLine } from '../../_lib/rulesLine';
import {
  CARD_STACK,
  HANDLE_CLASS,
  NARROW_COLUMN,
  USERNAME_CARD,
} from '../layout';
import WelcomeScroll from '../WelcomeScroll';
import { FootGhost, HeadGhost } from './parts';

const CARD = cn(CARD_RADIUS, USERNAME_CARD, GHOST_FILL);
const FIELD = cn('h-12 px-4', FLAT);
const MARK = cn('size-[13px] shrink-0 rounded-full', GHOST_FILL_OVER);

/** A generated handle's usual length (`<adjective>-<noun>-<n>`) */
const STAND_IN = 'quiet-otter-123';
const HINT = usernameHint({
  availability: 'unknown',
  draft: STAND_IN,
  saved: STAND_IN,
}).message;
const [RULES_HEAD, RULES_TAIL] = rulesLine(WELCOME_COPY.username.rules);

/**
 * Step 4 (`UsernameStep`): the head, the field's card (the field, its hint,
 * Another one and the rules) and the profile preview's (the handle and the
 * line before anything is picked), in their own classes and words
 */
export default function UsernameGhost() {
  const words = WELCOME_COPY.username;
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <div className={NARROW_COLUMN}>
          <HeadGhost body={words.body} title={words.title} />
          <div className={CARD_STACK}>
            <div className={CARD} data-placeholder="welcome-username-card">
              <div className="flex flex-col gap-4">
                <InputShell className={FIELD}>
                  <span className="size-4" />
                </InputShell>
                <span className="flex items-center gap-1.5 text-caption">
                  <span className={MARK} />
                  <TextGhost as="span" className="min-w-0">
                    {HINT}
                  </TextGhost>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <ButtonFace icon={shuffleGlyph} size="sm" variant="tonal">
                  {words.another}
                </ButtonFace>
                <TextGhost as="span" className={RULES_CLASS}>
                  {RULES_HEAD}
                  <span className="whitespace-nowrap">{RULES_TAIL}</span>
                </TextGhost>
              </div>
            </div>
            <div className={CARD} data-placeholder="welcome-preview-card">
              <div className="flex flex-col gap-1.5">
                <TextLine className={HANDLE_CLASS} width="w-32" />
                <TextGhost className="text-body-sm">
                  {words.nothingPicked}
                </TextGhost>
              </div>
            </div>
          </div>
        </div>
      </WelcomeScroll>
      <FootGhost />
    </div>
  );
}
