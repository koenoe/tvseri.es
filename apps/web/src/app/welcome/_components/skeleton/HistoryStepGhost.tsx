import { PULSE } from '@/components/ui/ghost/ghosts';
import cn from '@/lib/cn';

import { SETTINGS_COLUMN } from '../layout';
import HistoryGhost from '../steps/HistoryGhost';
import WelcomeScroll from '../WelcomeScroll';
import { HeadGhost } from './parts';

/**
 * Bring in the rest's page while it loads: its head and its cards. `pulse`
 * on its own (the step's chunk on its way); the page's skeleton pulses as one
 */
export default function HistoryStepGhost({
  pulse = false,
}: Readonly<{ pulse?: boolean }>) {
  const columnClass = cn(SETTINGS_COLUMN, pulse && PULSE);
  return (
    <WelcomeScroll>
      <div aria-busy={pulse || undefined} className={columnClass}>
        <HeadGhost bodyLines={2} titleWidth="w-[min(380px,76vw)]" />
        <HistoryGhost />
      </div>
    </WelcomeScroll>
  );
}
