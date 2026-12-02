/**
 * A hub meta item still loading: the item itself is laid out invisibly
 * (icon and text), so the row wraps as it will with the real line, and one
 * pulsing bar covers all of it, from the icon's left edge like the line
 * that replaces it.
 */
export const META_ITEM_GHOST =
  'relative invisible before:visible before:absolute before:inset-x-0 before:top-1/2 before:h-3 before:-translate-y-1/2 before:rounded-4 before:bg-white/5 before:animate-ghost';
