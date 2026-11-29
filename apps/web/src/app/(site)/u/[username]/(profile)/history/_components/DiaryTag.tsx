import SourceTag, { SourceMark } from '@/components/ui/source/SourceTag';
import type { DiaryTag as Tag } from '@/lib/profile/diary';
import { sourceHref } from '@/lib/watchSource/look';

/**
 * The tag on a row's head, just left of the runtime (the end cell's gap
 * puts it as far from the runtime as the runtime is from the ⋯: 20px, a
 * phone's 12): the badge on desktop, the owner's a link to where that
 * source is managed (above the row's own link); on a phone the logo alone,
 * never pressable.
 */
export function HeadTag({
  owner,
  tag,
}: Readonly<{ owner: boolean; tag: Tag }>) {
  const href = owner ? sourceHref(tag.source, tag.lastImport) : null;
  return (
    <>
      <SourceTag
        className="relative z-10 max-md:hidden"
        href={href}
        source={tag.source}
      />
      <SourceMark className="md:hidden" source={tag.source} />
    </>
  );
}

/**
 * A mixed run's line: its own tag, 16px from its runtime (the line's 8px
 * gap and 8 more), a phone's logo 12px. Plain: the whole line is the
 * episode's link.
 */
export function LineTag({ tag }: Readonly<{ tag: Tag }>) {
  return (
    <>
      <SourceTag className="mr-2 max-md:hidden" source={tag.source} />
      <SourceMark className="mr-1 md:hidden" source={tag.source} />
    </>
  );
}
