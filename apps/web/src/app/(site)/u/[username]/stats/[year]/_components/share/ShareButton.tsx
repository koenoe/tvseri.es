import {
  buttonStyles,
  CIRCLE_ICON_SIZE,
  circleButtonStyles,
} from '@/components/ui/button/buttonStyles';
import { shareGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

import type { StatsUser } from '@/lib/stats/loaders';
import { type YearState, yearLabel } from '@/lib/stats/statsYear';
import ShareTrigger from './ShareTrigger';
import { getShareCard } from './shareInfo';

/**
 * The button is only the press target: each width draws its own look in it
 * (the look fills it, so its hover and press are the button's). Hidden until
 * the pre-paint owner hint (`data-stats-share`) marks this as the viewer's own
 * Stats page, so visitors never see it even before hydration.
 */
const TRIGGER =
  'hidden shrink-0 cursor-pointer rounded-full [html[data-stats-share]_&]:flex';

/** The phone's 40px icon circle, the show page's hero circles' size */
const CIRCLE = circleButtonStyles({ className: 'md:hidden', size: 40 });

const PILL = buttonStyles({
  className: 'px-4 has-[>svg:first-child]:pl-4 max-md:hidden',
  size: 'sm',
  variant: 'outline',
});

/**
 * "Share" (a year with its card: `hasShareCard`), beside the year's title
 * at every width: the icon circle on a phone (so it fits beside the year at
 * 360). One button: the dialog opens on desktop, the sheet on a phone
 * (`ShareTrigger`).
 */
export default async function ShareButton({
  state,
  user,
  year,
}: Readonly<{ state: YearState; user: StatsUser; year: number }>) {
  const card = await getShareCard(user, year, yearLabel(year, state));
  const label = `Share ${card.label}`;
  return (
    <ShareTrigger card={card} className={TRIGGER} label={label}>
      <span aria-hidden className={CIRCLE}>
        <Icon glyph={shareGlyph} size={CIRCLE_ICON_SIZE[40]} />
      </span>
      <span aria-hidden className={PILL}>
        <Icon glyph={shareGlyph} size={14} />
        Share
      </span>
    </ShareTrigger>
  );
}
