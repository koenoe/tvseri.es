import type { SeriesDetails } from '@tvseri.es/schemas';
import { Suspense } from 'react';
import ReadMoreText from '@/components/ui/fold/ReadMoreText';
import { ActionButtonsSkeleton } from '../actions/ActionButtons';
import ActionsHole from '../actions/ActionsHole';
import YourCircleSlot from '../circle/YourCircleSlot';
import FirstTrackingPrompt from '../first-tracking/FirstTrackingPrompt';
import ProgressFallback from '../progress/ProgressFallback';
import ProgressHole from '../progress/ProgressHole';
import RatingAndProvider, {
  RatingAndProviderSkeleton,
} from '../where-to-watch/RatingAndProvider';
import HeroGrid from './HeroGrid';
import HeroMeta from './HeroMeta';
import HeroTitle from './HeroTitle';
import {
  HERO_ACTIONS_ROW,
  HERO_DESCRIPTION_FIT,
  HERO_DESCRIPTION_TEXT,
  HERO_META_ROW,
  HERO_PROMPT_SLOT,
  HERO_RATING_CELL,
  HERO_SPACER,
  HERO_TITLE_GROUP,
  heroDescriptionClass,
} from './heroLayout';
import ImdbRating, { ImdbRatingSkeleton } from './ImdbRating';
import PhoneBackdrop from './PhoneBackdrop';

type Props = Readonly<{ series: SeriesDetails }>;

/**
 * The hero: title treatment,
 * facts, the age rating and provider logo, the progress line, the
 * first-tracking prompt (static shell content, hidden by a pre-paint hint
 * where it isn't for the viewer) with Your circle in it or, where it
 * doesn't show, as a line of its own (reserved by its own hint), the
 * description and the rating with the actions, in that order at every
 * width. Each viewer hole renders once; a grid places it. The title group
 * sits bottom-aligned on a fixed-height spacer (`HERO_SPACER`), so the page
 * below never moves. The cached shell draws what is the same for every
 * viewer; the viewer's parts are Suspense holes whose skeletons hold their
 * space.
 */
export default function Hero({ series }: Props) {
  const imdbId = series.externalIds?.imdbId ?? null;
  const circleInCard = <YourCircleSlot seriesId={series.id} variant="card" />;
  const description = heroDescriptionClass(series.description ?? '');
  return (
    <HeroGrid seriesId={series.id}>
      <PhoneBackdrop />
      <div aria-hidden="true" className={HERO_SPACER} />
      <div className={HERO_TITLE_GROUP}>
        <HeroTitle
          logo={series.titleTreatmentImage}
          seriesId={series.id}
          title={series.title}
        />
        <div className={HERO_META_ROW}>
          <HeroMeta series={series}>
            <Suspense fallback={<RatingAndProviderSkeleton />}>
              <RatingAndProvider seriesId={series.id} />
            </Suspense>
          </HeroMeta>
        </div>
        <Suspense fallback={<ProgressFallback seriesId={series.id} />}>
          <ProgressHole series={series} />
        </Suspense>
      </div>
      <div className={HERO_PROMPT_SLOT} data-slot="first-tracking">
        {/* Your circle: in the card while it shows, else this line */}
        <YourCircleSlot seriesId={series.id} variant="line" />
        {/* Shell content for everyone; nobody has seen a show before it airs */}
        {series.hasAired ? (
          <FirstTrackingPrompt
            circle={circleInCard}
            seriesId={series.id}
            title={series.title}
          />
        ) : null}
      </div>
      {series.description ? (
        <ReadMoreText
          className={description}
          fit={HERO_DESCRIPTION_FIT}
          subtitle={series.title}
          text={series.description}
          textClassName={HERO_DESCRIPTION_TEXT}
          title="Synopsis"
        />
      ) : null}
      <div className={HERO_ACTIONS_ROW}>
        <div className={HERO_RATING_CELL}>
          <Suspense fallback={<ImdbRatingSkeleton />}>
            <ImdbRating imdbId={imdbId} seriesId={series.id} />
          </Suspense>
        </div>
        <Suspense fallback={<ActionButtonsSkeleton />}>
          <ActionsHole series={series} />
        </Suspense>
      </div>
    </HeroGrid>
  );
}
