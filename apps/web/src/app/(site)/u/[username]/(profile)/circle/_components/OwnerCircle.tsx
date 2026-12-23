import type { CirclePeople } from '@tvseri.es/schemas';
import { LIST } from '@/components/circle/rowBoxes';
import EmptyState from '@/components/ui/empty/EmptyState';
import { usersGlyph } from '@/components/ui/icon/glyphs';
import { CIRCLE_COPY, followNobodyLine } from '@/lib/profile/circleCopy';
import { circleGroups } from '@/lib/profile/circleGroups';
import FindPeople from '../../_components/overview/circle/FindPeople';
import CircleSection from './CircleSection';
import OwnerPersonRow from './OwnerPersonRow';

const GROUP_LIST = `${LIST} mt-4 md:mt-5`;

/**
 * Following nobody is one calm card with Find people, as on From your circle;
 * a group with nobody in it goes (no dead ends).
 */
export default function OwnerCircle({
  people,
}: Readonly<{ people: CirclePeople }>) {
  const { capped, followers, following } = people;
  const groups = circleGroups(people);
  const followNobodySub = followNobodyLine(followers.length);
  return (
    <div className="flex flex-col gap-8">
      {following.length === 0 ? (
        <CircleSection
          count={0}
          id="circle-following"
          title={CIRCLE_COPY.following}
        >
          <div className="mt-4">
            <EmptyState
              action={<FindPeople />}
              glyph={usersGlyph}
              sub={followNobodySub}
              title={CIRCLE_COPY.followNobody}
            />
          </div>
        </CircleSection>
      ) : null}
      {groups.map(({ id, rows, title }, groupIndex) => (
        <CircleSection
          count={rows.length}
          id={`circle-${id}`}
          key={id}
          title={title}
        >
          <ul className={GROUP_LIST}>
            {rows.map((row, index) => {
              const first = groupIndex === 0 && index === 0;
              return <OwnerPersonRow first={first} key={row.id} row={row} />;
            })}
          </ul>
        </CircleSection>
      ))}
      {capped ? (
        <p className="m-0 -mt-4 text-meta text-white/60">
          {CIRCLE_COPY.capped}
        </p>
      ) : null}
    </div>
  );
}
