import type { CSSProperties } from 'react';

import { EASE_OUT } from '@/components/motion/ease';
import { PICTURE_SURFACE_LG } from '@/components/ui/picture/pictureSurface';
import cn from '@/lib/cn';

/**
 * The large card's picture and words, as the episode modal draws them and the
 * welcome's series card shares: a wide still behind, dimmed in the page's
 * colour (`--color-page`), the words bottom-left over it; below `56rem` the
 * still stacks over the words, 300px tall, fading into the panel.
 */
const DIM = 'color-mix(in srgb, var(--color-page) 60%, black)';
const dim = (alpha: number) =>
  `color-mix(in srgb, ${DIM} ${alpha}%, transparent)`;

export const STILL_DIM_STYLE: CSSProperties = {
  backgroundImage: `linear-gradient(0deg, ${dim(90)} 0%, transparent 45%), linear-gradient(90deg, ${dim(96)} 0%, ${dim(82)} 34%, ${dim(25)} 58%, ${dim(70)} 78%, ${dim(92)} 100%)`,
};

export const STILL_PHONE_FADE: CSSProperties = {
  backgroundImage:
    'linear-gradient(0deg, color-mix(in srgb, var(--color-page) 70%, black), transparent)',
};

/** One layer from 56rem, where the panel's rounded corners clip it */
export const STILL_LAYER = cn(
  'absolute inset-0 overflow-hidden max-[56rem]:relative max-[56rem]:h-[300px] max-[56rem]:shrink-0',
  PICTURE_SURFACE_LG,
);

/** The dim over the still, from 56rem */
export const STILL_DIM = 'absolute inset-0 max-[56rem]:hidden';

/** The still's foot fading into the panel, below 56rem */
export const STILL_FADE =
  'absolute inset-x-0 bottom-0 h-[180px] min-[56rem]:hidden';

/** The words fade in once the card has mostly grown */
export const WORDS_FADE_IN = {
  animate: { opacity: 1 },
  initial: { opacity: 0 },
  transition: { delay: 0.28, duration: 0.35, ease: EASE_OUT },
} as const;
