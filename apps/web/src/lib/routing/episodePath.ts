export default function episodePath(
  showHref: string,
  season: number,
  episode: number,
): string {
  return `${showHref}?season=${season}&episode=${episode}`;
}
