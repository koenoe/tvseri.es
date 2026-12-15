'use client';

import type { AppWelcome, AppWelcomeTop } from '@tvseri.es/schemas';

import Button from '@/components/ui/button/Button';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';

import { HEAD_BODY, HEAD_TITLE } from './layout';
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
    <main className="relative z-1 mx-auto flex h-full w-full max-w-page flex-col justify-end px-gutter pt-20 pb-20 md:pt-24 md:pb-28">
      <div className="flex max-w-[600px] flex-col items-start gap-5">
        <TopPill top={top} />
        <h1 className={HEAD_TITLE}>{welcome.intro.title}</h1>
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
  );
}
