import { cva } from 'class-variance-authority';
import { memo } from 'react';

import type { BackgroundProps } from './Background';
import BackgroundImage from './BackgroundImage';
import HeroArt from './HeroArt';

/**
 * The backdrop's layer. Only a crossfading one (`animated`, BackgroundDynamic)
 * is kept on its own compositor layer between fades; a static backdrop never
 * animates, so it holds no viewport-sized GPU layer for nothing. Its paint
 * containment (`content-visibility`) also ends the ambient glow at the
 * backdrop's foot, where the shade's foot tint is the page colour.
 */
export const backgroundBaseStyles = cva(
  'absolute inset-0 z-0 h-screen w-screen [content-visibility:auto]',
  {
    defaultVariants: { animated: false },
    variants: {
      animated: { false: '', true: 'transform-gpu will-change-[opacity]' },
    },
  },
);

/**
 * The show page's desktop backdrop with the hero shade (`HeroArt`), in the
 * colour it is given (not the CSS variable): during a crossfade the old
 * layer keeps its own colour.
 */
function BackgroundBase({
  color,
  image,
  priority = false,
}: Pick<BackgroundProps, 'color' | 'image' | 'priority'>) {
  return (
    <HeroArt color={color} image={image} kind="show">
      {image ? <BackgroundImage priority={priority} src={image} /> : null}
    </HeroArt>
  );
}

BackgroundBase.displayName = 'BackgroundBase';

export default memo(BackgroundBase);
