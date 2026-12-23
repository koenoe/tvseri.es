import { composeBingeWalls } from '@/lib/home/bingeWall/compose';
import { FIXTURE_TODAY } from '../../../../../../e2e/fixtures/home/base.ts';
import {
  BINGE_WALLS,
  MEMBER_WALLS,
} from '../../../../../../e2e/fixtures/home/bingeWall.ts';
import BingeWallView from '../../../_home/binge-wall/BingeWallView';
import { BingeWallSkeleton } from '../../../_home/Skeletons';

const nothing = () => false;
const RULES = {
  claimed: new Set<number>(),
  leaveOut: nothing,
  saved: nothing,
} as const;

const EVERYONES = composeBingeWalls([], BINGE_WALLS, RULES);
const MEMBERS = composeBingeWalls(MEMBER_WALLS, BINGE_WALLS, RULES);

/** What to binge as everyone gets it, a member's with theirs first, and its placeholder */
export default function BingeWallPreview() {
  return (
    <>
      <div id="binge-wall">
        <BingeWallView day={FIXTURE_TODAY} walls={EVERYONES} />
      </div>
      <div id="binge-wall-member">
        <BingeWallView day={FIXTURE_TODAY} walls={MEMBERS} />
      </div>
      <div id="binge-wall-ghost">
        <BingeWallSkeleton day={FIXTURE_TODAY} walls={EVERYONES} />
      </div>
    </>
  );
}
