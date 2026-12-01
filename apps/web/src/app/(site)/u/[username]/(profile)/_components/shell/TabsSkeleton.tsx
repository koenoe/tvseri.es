import { FLAT } from '@/components/ui/ghost/ghosts';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';

import TabsFrame from './TabsFrame';
import { PROFILE_TABS, TAB, tabParts } from './tabs';

/**
 * A tab as a flat pill the size of its unseen icon and label. On a phone
 * only the open tab is a pill; a shut one is the square of its icon, on its
 * `::after` (FLAT hides the tab's contents, not its pseudo-elements), so
 * the five don't run together into one bar.
 */
const OPEN_GHOST = cn(TAB, tabParts(true).tab, FLAT, 'animate-ghost');
const SHUT_GHOST = cn(
  TAB,
  tabParts(false).tab,
  FLAT,
  'animate-ghost max-md:!bg-transparent max-md:after:absolute max-md:after:inset-0 max-md:after:m-auto max-md:after:size-5 max-md:after:rounded-6 max-md:after:bg-white/5',
);

/**
 * The tab bar in the prerendered shell, which can't know the username the
 * links need (or, signed out, until the 401): the same box and the same
 * tabs, the first one open (which tab is open isn't known here; the bar's
 * box is the same either way)
 */
export default function TabsSkeleton() {
  return (
    <TabsFrame>
      {PROFILE_TABS.map((tab, index) => {
        const open = index === 0;
        const parts = tabParts(open);
        return (
          <span
            aria-hidden="true"
            className={open ? OPEN_GHOST : SHUT_GHOST}
            key={tab.label}
          >
            <Icon className={parts.icon} glyph={tab.glyph} size={16} />
            <span className={parts.label}>{tab.label}</span>
          </span>
        );
      })}
    </TabsFrame>
  );
}
