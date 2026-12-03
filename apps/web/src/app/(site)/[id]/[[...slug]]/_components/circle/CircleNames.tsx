import type { SeriesCirclePerson } from '@tvseri.es/schemas';
import Link from 'next/link';
import { HIT_Y } from '@/components/ui/button/hitArea';
import LevelMeter from '@/components/ui/meter/LevelMeter';
import { levelLine } from '@/lib/circle/levels';
import cn from '@/lib/cn';
import profilePath from '@/lib/routing/profilePath';

import { PERSON } from './circleBoxes';
import { stateLine, WIDTH_ONLY } from './circleRules';
import StateText from './StateText';

/**
 * The name: white, underlined on hover; a 24px target on its 20px line. It
 * gives way first when the line runs short (a long username ends in an
 * ellipsis, the whole of it in its tooltip and its link's name); its text is
 * the part that clips, so the target's reach isn't clipped with it.
 */
const NAME = cn(
  'relative flex min-w-0 rounded-4 font-semibold text-white underline decoration-transparent underline-offset-3 transition-[text-decoration-color] duration-150 ease-out hover:decoration-white/70 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white',
  HIT_Y[2],
);

// contrast-exempt: the dot between two names is aria-hidden decoration
const DOT = `shrink-0 text-white/40 ${WIDTH_ONLY.desktop}`;

/**
 * The named people of Your circle's line: each one's taste meter, name
 * (their profile) and what they do with the show, "sable likes it · edw1n
 * stopped after S1"; the state never truncates, the name does. The level is read out, not drawn: ", Super match, ". The
 * second name and its dot are desktop only.
 */
export default function CircleNames({
  named,
}: Readonly<{ named: ReadonlyArray<SeriesCirclePerson> }>) {
  return named.map((person, index) => {
    const second = index > 0;
    const personClass = cn(PERSON, second && WIDTH_ONLY.desktop);
    const href = profilePath(person.username);
    const level = `, ${levelLine(person.level)}, `;
    return (
      <span className="contents" key={person.id}>
        {second ? (
          <span aria-hidden="true" className={DOT}>
            ·
          </span>
        ) : null}
        <span className={personClass}>
          <LevelMeter level={person.level} size="chip" />
          <Link className={NAME} href={href} title={person.username}>
            <span className="truncate">{person.username}</span>
          </Link>
          <span className="sr-only">{level}</span>
          <StateText className="shrink-0" words={stateLine(person)} />
        </span>
      </span>
    );
  });
}
