import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  BARE_ROW,
  FIRST_ROW,
  LEAD_ROW,
  LINE,
  TAG,
} from '@/components/circle/rowBoxes';
import { chevronRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import profilePath from '@/lib/routing/profilePath';

const NAME_LINE = `flex min-w-0 items-center gap-2.5 text-[16px] leading-6 font-semibold md:text-[17px] ${LINE.name}`;

/**
 * One person you follow or who follows you: the Circle's rows (owner's and
 * visitor's) and Your circle's sheet on the show page. The visitor's plain
 * circle as a lead (your own rows have none), the name with an optional
 * fact and its tags, an optional line under it, the last line (`detail`:
 * what they are watching, or what they do with the show), the Follow
 * button and the chevron. The whole row opens their profile:
 * the name's link covers it, and the Follow button sits above that.
 * Desktop is one line (lead, text, button, chevron); the phone moves the
 * button under the text. A row without a button (yourself, on someone
 * else's Circle) puts its tags there on a phone, so every row is the
 * height of its placeholder; a row with neither (the sheet) has no second
 * line.
 */
export default function PersonRow({
  action,
  detail,
  fact,
  first = false,
  lead,
  line,
  tags,
  username,
}: Readonly<{
  action?: ReactNode;
  /** The last line: `WatchingLine`, or what they do with a show */
  detail: ReactNode;
  /** Beside the name: "59 shared series" */
  fact?: ReactNode;
  /** The page's first row: the one the placeholder spec measures */
  first?: boolean;
  lead?: ReactNode;
  line?: ReactNode;
  tags: ReadonlyArray<string>;
  username: string;
}>) {
  const href = profilePath(username);
  const nameTag = action ? TAG : `${TAG} max-md:hidden`;
  const boxes = lead ? LEAD_ROW : BARE_ROW;
  const rowClass = `group/person bg-white/[.035] ${boxes.row}`;
  const phoneTags = `h-8 gap-2 md:hidden ${boxes.action}`;
  const goMark = `bg-white/6 text-white/70 transition-colors group-hover/person:text-white ${boxes.go}`;
  return (
    <li
      className={rowClass}
      data-person={username}
      data-slot={first ? FIRST_ROW : undefined}
    >
      {lead}
      <div className="min-w-0">
        <div className={NAME_LINE}>
          <Link
            className="truncate outline-0 after:absolute after:inset-0 after:rounded-16 focus-visible:after:outline-2 focus-visible:after:outline-white"
            href={href}
          >
            {username}
          </Link>
          {fact}
          {tags.map((tag) => (
            <span className={nameTag} key={tag}>
              {tag}
            </span>
          ))}
        </div>
        {line}
        {detail}
      </div>
      {action ? (
        <div className={boxes.action}>{action}</div>
      ) : tags.length > 0 ? (
        <div className={phoneTags}>
          {tags.map((tag) => (
            <span className={TAG} key={tag}>
              {tag}
            </span>
          ))}
        </div>
      ) : null}
      <span aria-hidden="true" className={goMark}>
        <Icon glyph={chevronRightGlyph} size={16} />
      </span>
    </li>
  );
}
