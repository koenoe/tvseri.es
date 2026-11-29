import type { ReactNode } from 'react';

import cn from '@/lib/cn';
import { type TitleLogoProps, TitleTreatmentLogo } from './TitleTreatment';
import { TITLE_ART_EXTRA, type TitleArtKind, titleArt } from './titleArtSpec';

type TitleArtProps = TitleArtKind &
  Omit<TitleLogoProps, 'look' | 'src'> &
  Readonly<{
    /**
     * The written title in one line, where only the logo box's height is
     * free (an override: say why where you pass it)
     */
    oneLine?: boolean;
    /** TMDB title treatment; without one the title is written instead */
    src: string | null | undefined;
  }>;

/**
 * A show's title on its picture: its logo (the title treatment) in the
 * variant's box, on the box's bottom left, or, when the show has none, its
 * title in the variant's type. A clamped title keeps the whole of it on
 * hover. Presentational: the place picks the variant (`titleArtSpec.ts`), the
 * element, and the loading.
 */
export default function TitleArt(props: TitleArtProps) {
  const { as: Text = 'span', oneLine, src, title } = props;
  const spec = titleArt(props);
  if (!src) {
    const { lines } = spec.text;
    const text = oneLine ? cn(spec.text.text, 'line-clamp-1') : spec.text.text;
    // the clamp may cut it: the whole title on hover
    const whole = text.includes('line-clamp') ? title : undefined;
    return (
      <Text className={text} title={whole}>
        {lines === undefined ? title : <span className={lines}>{title}</span>}
      </Text>
    );
  }
  return (
    <TitleTreatmentLogo
      alt={props.alt}
      as={Text}
      draggable={props.draggable}
      loading={props.loading}
      look={spec.logo}
      src={src}
      title={title}
    />
  );
}

/**
 * The bottom-left stack the logo heads (the facts, a line, the buttons
 * under it): the variant's insets and gap. `inset` is a place's own edge
 * where something else holds it (a poster, the controls); the place says
 * why where it passes it.
 */
export function TitleArtFoot({
  as: Box = 'span',
  children,
  inset,
  passThrough,
  ...kind
}: TitleArtKind &
  Readonly<{
    /** a `div` where the stack holds blocks (buttons, a paragraph) */
    as?: 'div' | 'span';
    children: ReactNode;
    /** the place's own insets, over the variant's (an override: say why) */
    inset?: string;
    /**
     * over a whole-card link: presses between the lines reach the link, the
     * stack's own links and buttons take theirs (`pointer-events-auto`)
     */
    passThrough?: boolean;
  }>) {
  const { foot } = titleArt(kind);
  const className = cn(
    foot,
    inset,
    passThrough ? 'pointer-events-none' : undefined,
  );
  return <Box className={className}>{children}</Box>;
}

/**
 * The fade between the picture and the logo, in the picture's colour where
 * the place sets one (`pictureShade` on the layer holding them), else
 * near-black. `extra` adds a layer a place needs over its variant's (an
 * override: say why).
 */
export function TitleArtShade({
  extra,
  ...kind
}: TitleArtKind & Readonly<{ extra?: keyof typeof TITLE_ART_EXTRA }>) {
  const { shade } = titleArt(kind);
  const layers = extra ? [TITLE_ART_EXTRA[extra], ...shade] : shade;
  return layers.map((layer) => (
    <span aria-hidden="true" className={layer} key={layer} />
  ));
}
