import type { WatchSource } from '@tvseri.es/schemas';
import Link from 'next/link';

import { badgeStyles } from '@/components/ui/button/buttonStyles';
import { eyeGlyph, importGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import ServiceIcon, {
  type ServiceIconLayout,
} from '@/components/ui/service/ServiceIcon';
import cn from '@/lib/cn';
import { sourceLabel, sourceLogo, sourceName } from '@/lib/watchSource/look';

/**
 * Where a watch came from, drawn the same everywhere (History's rows and
 * lines, the show's history sheet, the episode modal): the quiet outline
 * badge (`badgeStyles` label, the spotlight's "#3 trending this week") with
 * the source's 16px logo 3px in. Presentational: each place decides
 * whether it shows, and whether it is the owner's link (`href`).
 */

/** The 16px round logo (ServiceIcon's own rim keeps a black logo off the ground) */
const LOGO: ServiceIconLayout = {
  className: 'size-4 shrink-0 rounded-full',
  size: 16,
};

/**
 * The tag's own 14px logo: 4px clear of the 24px badge's rim all round,
 * where the 16px one touched it
 */
const TAG_LOGO: ServiceIconLayout = {
  className: 'size-3.5 shrink-0 rounded-full',
  size: 14,
};

/** CSV and here have no logo: their glyph, in the logo's box */
const GLYPH = 'flex size-4 shrink-0 items-center justify-center';
const TAG_GLYPH = 'flex size-3.5 shrink-0 items-center justify-center';

/**
 * The logo or glyph alone, decorative: the words or a name come with it.
 * `small`: the tag's 14px one
 */
export function SourceLogo({
  small = false,
  source,
}: Readonly<{ small?: boolean; source: WatchSource }>) {
  const logo = sourceLogo(source);
  if (logo) {
    const layout = small ? TAG_LOGO : LOGO;
    return <ServiceIcon alt="" layout={layout} loading="lazy" logo={logo} />;
  }
  const glyph = source === 'here' ? eyeGlyph : importGlyph;
  return (
    <span className={small ? TAG_GLYPH : GLYPH}>
      <Icon glyph={glyph} size={small ? 12 : 14} />
    </span>
  );
}

/** "Imported CSV: open your last import" / "Netflix sync: open Netflix in Connected apps" */
const linkName = (source: WatchSource) =>
  source === 'csv'
    ? `${sourceLabel(source)}: open your last import`
    : `${sourceLabel(source)}: open ${sourceName(source)} in Connected apps`;

/**
 * Its glyph a step brighter than its words (white/70 on white/60). The
 * caption size, not the label's 13px: beside the row's runtime it reads as
 * a note on it; the logo 4px in, the words 10px from the end
 */
const TAG = badgeStyles({
  className: 'pl-1 text-caption [&>span:first-child]:text-white/70',
  variant: 'label',
});

/** The owner's tag lifts on hover: it goes somewhere */
const LINK_TAG = cn(
  TAG,
  'transition-colors duration-150 hover:border-white/45 hover:text-white/90',
);

/**
 * The tag: `[logo] Netflix sync`. With `href` (the owner's, desktop) a link
 * to where that source is managed; without it plain, nothing to press.
 */
export default function SourceTag({
  className,
  href,
  source,
}: Readonly<{
  className?: string;
  href?: string | null;
  source: WatchSource;
}>) {
  const content = (
    <>
      <SourceLogo small source={source} />
      <span>{sourceLabel(source)}</span>
    </>
  );
  if (href) {
    const classes = cn(LINK_TAG, className);
    return (
      <Link aria-label={linkName(source)} className={classes} href={href}>
        {content}
      </Link>
    );
  }
  const classes = cn(TAG, className);
  return <span className={classes}>{content}</span>;
}

/**
 * The phone's mark: the 16px logo alone, named for assistive tech and as a
 * tooltip; never pressable (a 16px target in a stretched-link row)
 */
export function SourceMark({
  className,
  source,
}: Readonly<{ className?: string; source: WatchSource }>) {
  const label = sourceLabel(source);
  const classes = cn('flex shrink-0', className);
  return (
    <span aria-label={label} className={classes} role="img" title={label}>
      <SourceLogo source={source} />
    </span>
  );
}
