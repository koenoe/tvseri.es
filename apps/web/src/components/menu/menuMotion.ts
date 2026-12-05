import type { Variants } from 'motion/react';

import { EASE_OUT } from '@/components/motion/ease';

/*
 * Transform and opacity only, the blur set once and never
 * animated. Every part of the open menu takes the labels `hidden`, `visible`
 * and `exit` from the dialog (AnimatePresence).
 */

export const phoneGlassVariants: Variants = {
  exit: { opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } },
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } },
};

/**
 * Phone: each word rises, from the bottom up (`custom` = its place counted from
 * the bottom; a group's label comes with the word under it); all go out
 * together.
 */
export const phoneWordVariants: Variants = {
  exit: { opacity: 0, transition: { duration: 0.12, ease: EASE_OUT } },
  hidden: { opacity: 0, y: 14 },
  visible: (fromBottom: number) => ({
    opacity: 1,
    transition: { delay: fromBottom * 0.03, duration: 0.18, ease: EASE_OUT },
    y: 0,
  }),
};

export const panelListVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { delay: 0.06, duration: 0.16 } },
};

export const MENU_ID = 'site-menu';
