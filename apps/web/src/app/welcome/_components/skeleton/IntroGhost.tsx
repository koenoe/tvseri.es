import { ButtonFace } from '@/components/ui/ghost/ghosts';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import { BAR } from './parts';

/** The opening (`Intro`): the rank pill, the headline, its line and Start */
export default function IntroGhost() {
  return (
    <div className="flex w-full max-w-[600px] flex-col items-start gap-5">
      <span className={cn('block h-6 w-52 rounded-full', GHOST_FILL)} />
      <div className="flex h-12 w-full items-center md:h-16">
        <span className={cn(BAR, 'h-9 w-56 md:h-12 md:w-72')} />
      </div>
      <div className="flex w-full max-w-[540px] flex-col gap-2.5">
        <span className={cn(BAR, 'h-3.5 w-full md:h-4')} />
        <span className={cn(BAR, 'h-3.5 w-3/4 md:h-4')} />
      </div>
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
  );
}
