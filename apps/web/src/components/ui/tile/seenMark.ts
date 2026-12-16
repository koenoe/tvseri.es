/**
 * A poster marked as seen: dimmed art with a white check disc and its word
 * over it, and the small eye at its corner while it isn't (the Library's
 * Seen it tile, the welcome's grids)
 */
export const SEEN_MARK =
  'absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-caption font-medium';
export const EYE_MARK =
  'absolute right-1.5 bottom-1.5 flex size-7 items-center justify-center rounded-full border-2 border-white/20 bg-[rgb(15_20_20/0.5)] backdrop-blur-[6px]';
export const SEEN_DISC =
  'flex size-7 items-center justify-center rounded-full bg-white text-ink';
/** On the poster's image while it is seen */
export const SEEN_IMAGE = 'brightness-[0.35] saturate-50';
