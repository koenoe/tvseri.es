import { SETTINGS_COLUMN } from '../layout';
import HistoryGhost from '../steps/HistoryGhost';
import WelcomeScroll from '../WelcomeScroll';
import { HeadGhost } from './parts';

/** Bring in the rest's page while it loads: its head and its cards */
export default function HistoryStepGhost() {
  return (
    <WelcomeScroll>
      <div className={SETTINGS_COLUMN}>
        <HeadGhost bodyLines={2} titleWidth="w-[min(380px,76vw)]" />
        <HistoryGhost />
      </div>
    </WelcomeScroll>
  );
}
