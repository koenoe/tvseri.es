'use client';

import type { AppWelcome, AppWelcomeTop } from '@tvseri.es/schemas';

import Button from '@/components/ui/button/Button';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';

import { HEAD_BODY } from './layout';
import StepTitle from './StepTitle';
import TopPill from './TopPill';

/**
 * The welcome's Spotlight opening (`Final · D · Stage`): bottom-left aligned
 * over today's top series' full-bleed backdrop, with the rank pill above the
 * display headline, one sentence, and Start leading into step 1 (Services).
 */
export default function Intro({
  onStart,
  top,
  welcome,
}: Readonly<{
  onStart: () => void;
  top: AppWelcomeTop | null;
  welcome: AppWelcome;
}>) {
  return (
    <div className="h-full overflow-y-auto overscroll-y-contain scrollbar-none">
      <main className="relative z-1 mx-auto flex min-h-full w-full max-w-page flex-col px-gutter pt-20 pb-20 md:pt-24 md:pb-28">
        <div className="mt-auto flex max-w-[600px] flex-col items-start gap-5">
          <TopPill top={top} />
          <StepTitle>{welcome.intro.title}</StepTitle>
          <p className={HEAD_BODY}>{welcome.intro.body}</p>
          <div className="pt-3">
            <Button
              className="min-w-[160px] justify-center"
              onClick={onStart}
              size="lg"
              trailingIcon={arrowRightGlyph}
              variant="primary"
            >
              {welcome.intro.start}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
