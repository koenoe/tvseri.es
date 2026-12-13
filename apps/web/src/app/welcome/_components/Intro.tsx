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
    <main className="relative z-1 mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-[1088px] flex-col justify-end px-4 pb-16 md:min-h-[calc(100dvh-80px)] md:px-8 md:pb-24">
      <div className="flex max-w-[600px] flex-col items-start gap-4">
        <TopPill top={top} />
        <h1 className={HEAD_TITLE}>{welcome.intro.title}</h1>
        <p className={HEAD_BODY}>{welcome.intro.body}</p>
        <div className="pt-2">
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
