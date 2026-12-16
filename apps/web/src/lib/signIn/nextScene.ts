/**
 * The sign-in scene to draw on this visit: any but the one this tab drew
 * last (`lastId`), so the page never shows the same scene twice in a row.
 * `random` is `Math.random` outside tests.
 */
export default function nextScene(
  ids: ReadonlyArray<string>,
  lastId: string | null,
  random: () => number,
): string | undefined {
  const others = ids.filter((id) => id !== lastId);
  const pool = others.length > 0 ? others : ids;
  return pool[Math.floor(random() * pool.length)];
}
