import { CARD_RADIUS } from '@/components/ui/card/cardStyles';
import cn from '@/lib/cn';

/**
 * A title card's corners (the card's 16, on a phone too) and padding, which
 * its ghost (`LanguageSections`) takes too. Apart from `TitleCard`, a client
 * module, so the server-drawn ghost reads the string, not a client reference.
 */
export const WALL_CARD_BOX = cn(
  CARD_RADIUS,
  'px-4 pt-5 pb-3.5 md:px-6 md:pt-7 md:pb-5',
);
