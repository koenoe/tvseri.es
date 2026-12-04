/**
 * Under the diary: while older months remain, that they load as
 * you scroll; at the true end, where the undated episodes are (they have no
 * day to sit on). Nothing at the end when every episode has a date.
 */
export default function DiaryEnd({
  more,
  undated,
}: Readonly<{
  more: boolean;
  /** `undatedLine`'s, null when every episode has a date */
  undated: string | null;
}>) {
  const text = more ? 'Older months load as you scroll.' : undated;
  return text ? (
    <p className="pt-5 text-caption text-white/60">{text}</p>
  ) : null;
}
