import { Inter, Plus_Jakarta_Sans } from 'next/font/google';

import cn from '@/lib/cn';

// Variable weight + the optical-size axis: above 14px Inter moves towards its
// Display cut by itself, so Inter titles carry no negative tracking. The axis
// makes the file bigger, but without it every title renders differently.
const inter = Inter({
  axes: ['opsz'],
  display: 'swap',
  subsets: ['latin'],
  variable: '--font-inter',
});

// Page names only (the `display` token), one weight. Preloaded although it
// is only the display face: without it the page name paints in the fallback
// and swaps after first paint (a layout shift on Stats), for no FCP gain
// beyond the noise on slow 4G (Dec 2026).
const jakarta = Plus_Jakarta_Sans({
  display: 'swap',
  subsets: ['latin'],
  variable: '--font-jakarta',
  weight: '800',
});

/**
 * The font variables for `<html>`: the root layout and `global-error` (which
 * replaces the layout, so it sets them itself).
 */
export const fontVariables = cn(inter.variable, jakarta.variable);
