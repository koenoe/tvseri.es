import { notFound } from 'next/navigation';

import { userGlyph } from '@/components/ui/icon/glyphs';
import GuardedSection from '@/components/ui/row/GuardedSection';
import { GHOST_LOOK, GhostLine } from '@/components/ui/row/RowGhosts';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import {
  LANGUAGE_COPY,
  languageTitles,
} from '@/lib/discover/language/languageCopy';
import { getTitleWall, languageRows } from '@/lib/discover/language/loaders';
import { languageName } from '@/lib/discover/languageName';
import {
  END_LINE,
  LandingEndCard,
  LandingRow,
  LandingRowSlot,
  LandingSections,
  type PlaceholderLook,
  SectionPlaceholder,
} from '../../../_discover/landing';
import TitleWall from './TitleWall';

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

function TitleCardGhost() {
  return (
    <>
      <GhostLine className="h-7 md:h-8" inPulse look="loading" width="w-3/4" />
      <GhostLine
        className="mt-1 h-5 md:mt-2"
        inPulse
        look="loading"
        width="w-1/2"
      />
      <GhostLine className="mt-auto h-5" inPulse look="loading" width="w-2/5" />
    </>
  );
}

/** The wall's place while it loads (or failed) */
function TitleWallSkeleton({
  look = 'loading',
  title,
}: Readonly<{ look?: PlaceholderLook; title?: string }>) {
  const card = cn(
    'flex h-[139px] flex-col rounded-14 px-4 pt-5 pb-3.5 md:h-48 md:rounded-16 md:px-6 md:pt-7 md:pb-5',
    GHOST_LOOK[look],
  );
  return (
    <SectionPlaceholder
      headingClass="min-h-8"
      look={look}
      name="wall"
      title={title}
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {Array.from({ length: 8 }, (_, index) => (
          <span
            aria-hidden
            className={card}
            data-placeholder="wall-card"
            key={index}
          >
            {look === 'loading' ? <TitleCardGhost /> : null}
          </span>
        ))}
      </div>
    </SectionPlaceholder>
  );
}

/** The page's place before the slug is known */
export function LanguageSectionsSkeleton() {
  return (
    <LandingSections placeholder start="loose">
      <RowSkeleton id="start" look="landing" title={LANGUAGE_COPY.start} />
      <TitleWallSkeleton />
      <LandingEndCard line={END_LINE.language} title="" titleGhost />
    </LandingSections>
  );
}

/** The failed look while the API can't answer */
async function Wall({
  lang,
  title,
}: Readonly<{ lang: string; title: string }>) {
  const cards = await getTitleWall(lang);
  if (isUnavailable(cards)) {
    return <TitleWallSkeleton look="failed" title={title} />;
  }
  return cards.length > 0 ? (
    <TitleWall cards={cards} lang={lang} title={title} />
  ) : null;
}

export default async function LanguageSections({ params }: Props) {
  const { slug } = await params;
  const language = languageName(slug);
  if (!language) {
    notFound();
  }
  const titles = languageTitles(language);
  const wallTitle = titles.wall;
  const skeleton = <TitleWallSkeleton title={wallTitle} />;
  const loaders = languageRows(slug);
  const endTitle = titles.end;
  return (
    <LandingSections start="loose">
      <LandingRowSlot id="start" title={LANGUAGE_COPY.start}>
        <LandingRow
          id="start"
          index={0}
          loaders={loaders}
          subtitle={LANGUAGE_COPY.startSubtitle}
          subtitleGlyph={userGlyph}
          title={LANGUAGE_COPY.start}
        />
      </LandingRowSlot>
      <GuardedSection fallback={skeleton} id="wall" title={wallTitle}>
        <Wall lang={slug} title={wallTitle} />
      </GuardedSection>
      <LandingEndCard line={END_LINE.language} title={endTitle} />
    </LandingSections>
  );
}
