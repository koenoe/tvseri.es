import { ButtonFace, TextGhost } from '@/components/ui/ghost/ghosts';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import {
  HEAD_BODY,
  HEAD_TITLE,
  INTRO_COLUMN,
  INTRO_SCROLL,
  INTRO_STACK,
} from '../layout';
import { TopPillGhost } from '../TopPill';

/**
 * The opening (`Intro`) in its own pane and column: the rank pill, the
 * headline and its line in their words (unseen), and Start
 */
export default function IntroGhost({
  className,
}: Readonly<{ className?: string }>) {
  const scrollClass = className ? `${INTRO_SCROLL} ${className}` : INTRO_SCROLL;
  return (
    <div className={scrollClass}>
      <div className={INTRO_COLUMN}>
        <div className={INTRO_STACK} data-placeholder="welcome-intro">
          <TopPillGhost />
          <TextGhost
            as="div"
            className={HEAD_TITLE}
            placeholder="welcome-title"
          >
            {WELCOME_COPY.intro.title}
          </TextGhost>
          <TextGhost className={HEAD_BODY} placeholder="welcome-body">
            {WELCOME_COPY.intro.body}
          </TextGhost>
          <div className="pt-3">
            <ButtonFace
              className="min-w-[160px] justify-center"
              size="lg"
              trailingIcon={arrowRightGlyph}
              variant="primary"
            >
              {WELCOME_COPY.intro.start}
            </ButtonFace>
          </div>
        </div>
      </div>
    </div>
  );
}
