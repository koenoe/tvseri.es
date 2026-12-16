import SetupRow from '@/components/setup/SetupRow';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { setupAnswer } from '@/lib/welcome/setup';
import {
  BECAUSE_YOU_WATCHED,
  DEXTER_RESURRECTION,
  MORE_GENRE,
  SETUP_NEW,
  SETUP_PARTLY,
  upNext,
} from '../../../../../../e2e/fixtures/home/personal.ts';
import BecauseYouWatchedRow from '../../../_home/personal/BecauseYouWatchedRow';
import ContinueWatching from '../../../_home/personal/ContinueWatching';
import MoreGenreRow from '../../../_home/personal/MoreGenreRow';

/** The sample clock: Wed 11 Nov 2026, midday UTC */
const NOW = Date.UTC(2026, 10, 11, 12);
const USERNAME = 'nina';

const ITEMS = upNext(NOW);

const SETUP = [
  ['new', setupAnswer(SETUP_NEW)],
  ['partly', setupAnswer(SETUP_PARTLY)],
] as const;

/**
 * The signed-in touches with the sample
 * data: Continue watching, Finish setting up (0 of 5, partly done),
 * Because you watched and More {genre}, each in its own `id`.
 */
export default function PersonalPreview() {
  return (
    <>
      <div id="personal-continue-watching">
        <ContinueWatching
          count={ITEMS.length}
          first={DEXTER_RESURRECTION}
          items={ITEMS}
          now={NOW}
          username={USERNAME}
        />
      </div>
      {SETUP.map(([name, setup]) =>
        setup ? (
          <div id={`personal-setup-${name}`} key={name}>
            <SetupRow className={PAGE_COLUMN} setup={setup} />
          </div>
        ) : null,
      )}
      <div id="personal-because-you-watched">
        <BecauseYouWatchedRow data={BECAUSE_YOU_WATCHED} />
      </div>
      <div id="personal-more-genre">
        <MoreGenreRow data={MORE_GENRE} />
      </div>
    </>
  );
}
