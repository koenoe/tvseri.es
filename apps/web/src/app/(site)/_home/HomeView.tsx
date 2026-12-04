import { Fragment } from 'react';

import Page from '@/components/background/Page';
import cn from '@/lib/cn';

import { getSpotlightColor } from './data/home';
import { HOME_SLOTS } from './data/order';
import { homeSlots } from './Slots';
import spotlightStyles from './spotlight/spotlight.module.css';

/** The ground: the spotlight's colour under the whole page, on the spotlight's own 600ms curve */
const GROUND = cn(
  '-mt-16 bg-[color:var(--home-ground,var(--color-page))] md:-mt-20',
  spotlightStyles.ground,
);

/** The first slot is the spotlight, under the header; the rows follow it */
const [HERO, ...ROWS] = HOME_SLOTS;

/**
 * Home's page for a day; `/` passes today
 * (`getHomeDay`), the dev preview any day.
 *
 * Home: discovery for everyone, no show twice on the page (`data/rows.ts`),
 * its slots in the order `HOME_SLOTS` gives (`data/order.ts`).
 * Signed out, the spotlight, the rows and the day's moments are `use cache`
 * content prerendered into the static shell and served from the CDN,
 * revalidating on its CACHE_LIFE profile (a failed read bakes the section's
 * failed state under the short `unavailable` life: `data/home.ts`). Signed
 * in, every row below the spotlight holds its placeholder while the
 * viewer's own streams in (their rows in their places, without what they
 * finished or have on their watchlist: `data/viewer.ts`); `auth()` is read
 * only in those Suspense holes, and Watched labels arrive on the client.
 *
 * The page colour is the first slide's (the same cached read the spotlight
 * makes), so the server HTML paints the page in it: the header, the footer
 * and everything drawn in the `page` colour have it on the first frame, as
 * the spotlight's ground does.
 */
export default async function HomeView({ day }: Readonly<{ day: string }>) {
  const color = await getSpotlightColor();
  const slots = homeSlots(day);

  return (
    <Page backgroundColor={color}>
      {/* the ground follows the spotlight's colour (600ms) under the whole page; the footer brings its own air above it */}
      <div className={GROUND} data-home-ground="" data-testid="route-home">
        {/* a failed spotlight leaves the header room above its row error */}
        <div className="[&:has(#spotlight-title)]:pt-16 md:[&:has(#spotlight-title)]:pt-20">
          {slots[HERO]}
        </div>
        {/* the first row's title keeps 28px under the spotlight's stage on a
            phone (its dots end there), 40px on desktop. Positioned,
            so the rows paint over the spotlight's glow running past it */}
        <div className="relative flex flex-col gap-12 pt-7 md:gap-16 md:pt-10">
          {ROWS.map((slot) => (
            <Fragment key={slot}>{slots[slot]}</Fragment>
          ))}
        </div>
      </div>
    </Page>
  );
}
