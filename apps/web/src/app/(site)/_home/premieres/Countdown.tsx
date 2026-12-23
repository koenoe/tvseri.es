import type { Premiere } from '@tvseri.es/schemas';

import ButtonContent from '@/components/ui/button/ButtonContent';
import {
  BUTTON_ICON_SIZE,
  buttonStyles,
} from '@/components/ui/button/buttonStyles';
import { arrowRightGlyph, calendarGlyph } from '@/components/ui/icon/glyphs';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import TileLink from '@/components/ui/tile/TileLink';
import MomentLabel from '@/components/ui/title/MomentLabel';
import { HOME_TITLE, openLabel } from '@/lib/home/homeCopy';
import { countdownChip } from '@/lib/home/premiereFormat';
import showPath from '@/lib/routing/showPath';
import CountdownBody from './CountdownBody';
import CountdownSwitch, { type CountdownSlide } from './CountdownSwitch';
import { COUNTDOWN_LABEL } from './countdownLayout';

/** "Open": ButtonLink's look on the show's own link (`TileLink`) */
const OPEN_BUTTON = buttonStyles({ size: 'sm' });

/**
 * Takes One season in stills' place when the nearest big premiere is 3 days away or less
 * (the API's rule). Rendered here on the server; only the switch is a client
 * island. The logo and "Open" open the show whole.
 */
export default function Countdown({
  premieres,
}: Readonly<{ premieres: ReadonlyArray<Premiere> }>) {
  const [first] = premieres;
  if (!first) {
    return null;
  }
  const alone = premieres.length === 1;
  const slides: ReadonlyArray<CountdownSlide> = premieres.map((premiere) => ({
    backdrop: premiere.series.backdropImage ?? '',
    body: <CountdownBody premiere={premiere} />,
    color: premiere.series.backdropColor,
    dot: {
      label: countdownChip(premiere.daysAway),
      title: premiere.series.title,
    },
    key: premiere.series.id,
  }));
  const firstHref = showPath(first.series.id, first.series.slug);
  const open = alone ? (
    <TileLink
      backdrop={first.series.backdropImage}
      className={OPEN_BUTTON}
      href={firstHref}
    >
      <ButtonContent icon={arrowRightGlyph} iconSize={BUTTON_ICON_SIZE.sm}>
        {openLabel(first.series.title)}
      </ButtonContent>
    </TileLink>
  ) : null;
  const label = (
    <MomentLabel
      className={COUNTDOWN_LABEL}
      glyph={calendarGlyph}
      title={HOME_TITLE.countdown}
    />
  );
  return (
    <section
      aria-label={HOME_TITLE.countdown}
      className={PAGE_COLUMN}
      data-slot="countdown"
    >
      <CountdownSwitch label={label} open={open} slides={slides} />
    </section>
  );
}
