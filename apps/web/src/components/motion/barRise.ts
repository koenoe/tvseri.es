import { EASE_OUT } from './ease';

/**
 * A bar docked at the foot of the screen (the Library's select bar). Reduced
 * motion drops the moves (`MotionProvider`); the fades stay.
 */
export const BAR_RISE = {
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.15, ease: EASE_OUT }, y: 12 },
  initial: { opacity: 0, y: '100%' },
  transition: { duration: 0.24, ease: [0.2, 0.8, 0.2, 1] },
} as const;
