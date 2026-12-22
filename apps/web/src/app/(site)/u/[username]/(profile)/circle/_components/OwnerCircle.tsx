import type { CirclePeople } from '@tvseri.es/schemas';
import { LIST } from '@/components/circle/rowBoxes';
import EmptyState from '@/components/ui/empty/EmptyState';
import { usersGlyph } from '@/components/ui/icon/glyphs';
import { CIRCLE_COPY, followNobodyLine } from '@/lib/profile/circleCopy';
import FindPeople from '../../_components/overview/circle/FindPeople';
import CircleSection from './CircleSection';
import OwnerPersonRow from './OwnerPersonRow';

const FOLLOWING_LIST = `${LIST} mt-4 md:mt-5`;
const FOLLOWERS_LIST = `${LIST} mt-4`;

/**
 * Following nobody is one calm card with Find people, as on From your circle;
 * with no followers that section goes (no dead ends).
 */
export default function OwnerCircle({
  people,
}: Readonly<{ people: CirclePeople }>) {
  const { capped, followerCount, followers, following, followingCount } =
    people;
  const followNobodySub = followNobodyLine(followers.length);
  return (
    <div className="flex flex-col gap-8">
      <CircleSection
        count={followingCount}
        id="circle-following"
        title={CIRCLE_COPY.following}
      >
        {following.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              action={<FindPeople />}
              glyph={usersGlyph}
              sub={followNobodySub}
              title={CIRCLE_COPY.followNobody}
            />
          </div>
        ) : (
          <ul className={FOLLOWING_LIST}>
            {following.map((row, index) => {
              const first = index === 0;
              return (
                <OwnerPersonRow first={first} key={row.id} row={row} tagged />
              );
            })}
          </ul>
        )}
      </CircleSection>
      {followers.length > 0 ? (
        <CircleSection
          count={followerCount}
          id="circle-followers"
          title={CIRCLE_COPY.followsYou}
        >
          <ul className={FOLLOWERS_LIST}>
            {followers.map((row, index) => {
              const first = index === 0 && following.length === 0;
              return (
                <OwnerPersonRow
                  first={first}
                  key={row.id}
                  row={row}
                  tagged={false}
                />
              );
            })}
          </ul>
        </CircleSection>
      ) : null}
      {capped ? (
        <p className="m-0 -mt-4 text-meta text-white/60">
          {CIRCLE_COPY.capped}
        </p>
      ) : null}
    </div>
  );
}
