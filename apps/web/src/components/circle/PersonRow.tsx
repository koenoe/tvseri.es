import Link from 'next/link';
import type { ReactNode } from 'react';
import { FIRST_ROW, LINE, ROW_BOXES } from '@/components/circle/rowBoxes';
import Badge from '@/components/ui/button/Badge';
import { chevronRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import profilePath from '@/lib/routing/profilePath';

const NAME_LINE = `flex min-w-0 items-center gap-2.5 text-[16px] leading-6 font-semibold md:text-[17px] ${LINE.name}`;

/**
 * The whole row opens their profile: the name's link covers it, and the Follow
 * button sits above that. The phone moves the button under the text. A row
 * without a button (yourself, on someone else's Circle) puts its tags there on
 * a phone, so every row is the height of its placeholder; a row with neither
 * (the sheet) has no second line.
 */
export default function PersonRow({
  action,
  detail,
  fact,
  first = false,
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
  line?: ReactNode;
  tags: ReadonlyArray<string>;
  username: string;
}>) {
  const href = profilePath(username);
  const nameTag = action ? undefined : 'max-md:hidden';
  const boxes = ROW_BOXES;
  const rowClass = `group/person bg-white/[.035] ${boxes.row}`;
  const phoneTags = `h-8 gap-2 md:hidden ${boxes.action}`;
  const goMark = `bg-white/6 text-white/70 transition-colors group-hover/person:text-white ${boxes.go}`;
  return (
    <li
      className={rowClass}
      data-person={username}
      data-slot={first ? FIRST_ROW : undefined}
    >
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
            <Badge className={nameTag} key={tag} variant="relation">
              {tag}
            </Badge>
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
            <Badge key={tag} variant="relation">
              {tag}
            </Badge>
          ))}
        </div>
      ) : null}
      <span aria-hidden="true" className={goMark}>
        <Icon glyph={chevronRightGlyph} size={16} />
      </span>
    </li>
  );
}
