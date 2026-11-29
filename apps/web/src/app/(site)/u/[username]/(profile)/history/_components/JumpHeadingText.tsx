/** A sidebar heading's words: the title, and what its numbers count */
export default function JumpHeadingText({
  id,
  title,
}: Readonly<{ id?: string; title: string }>) {
  return (
    <>
      <h2 className="text-[15px] font-semibold leading-6" id={id}>
        {title}
      </h2>
      <span className="text-caption text-white/60">episodes</span>
    </>
  );
}
