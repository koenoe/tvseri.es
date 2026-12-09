import { notFound } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';

import { languageGlyph, variantTGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { LANDING_CRUMB } from '@/lib/discover/landingCopy';
import { htmlLang, scriptTabs } from '@/lib/discover/language/language';
import { LANGUAGE_COPY } from '@/lib/discover/language/languageCopy';
import { languageName } from '@/lib/discover/languageName';
import {
  LandingCrumb,
  LandingShowCount,
  LandingShowCountSkeleton,
  LandingTitle,
  PlainHeadingSkeleton,
  PlainHeroFrame,
} from '../../../_discover/landing';
import ScriptSwitch from './ScriptSwitch';

const TITLE_ID = 'language-title';

const crumb = <LandingCrumb {...LANDING_CRUMB.language} />;

/** The hero without the shared hero's tile */
export function LanguageHeroFrame({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <PlainHeroFrame crumb={crumb} labelledBy={TITLE_ID}>
      {children}
    </PlainHeroFrame>
  );
}

export function LanguageHeadingSkeleton() {
  return (
    <PlainHeadingSkeleton id={TITLE_ID}>
      <span
        aria-hidden
        className="mt-12 block h-9.5 w-60 rounded-full bg-white/5 md:mt-6"
      />
    </PlainHeadingSkeleton>
  );
}

/** Only the count needs the API (streamed in); the rest is the cached shell. */
export async function LanguageHeading({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const language = languageName(slug);
  if (!language) {
    notFound();
  }
  const tabs = scriptTabs(language);
  const countSkeleton = <LandingShowCountSkeleton />;
  const lang = htmlLang(slug);
  return (
    <>
      <LandingTitle id={TITLE_ID} name={language.native}>
        <span lang={lang}>{language.native}</span>
      </LandingTitle>
      <MetaRow className="mt-2">
        <MetaItem icon={languageGlyph}>{language.english}</MetaItem>
        <Suspense fallback={countSkeleton}>
          <LandingShowCount slug={slug} type="language" />
        </Suspense>
        <MetaItem className="max-md:hidden" icon={variantTGlyph}>
          {LANGUAGE_COPY.written}
        </MetaItem>
      </MetaRow>
      {tabs.length > 0 ? <ScriptSwitch tabs={tabs} /> : null}
    </>
  );
}
