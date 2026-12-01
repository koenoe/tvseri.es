/**
 * Plex's chevron in Plex gold, the mark its app icon carries: the x's
 * chevron from https://commons.wikimedia.org/wiki/File:Plex_logo_2022.svg.
 * The viewBox is square, so the tile's box for a mark holds it as it holds
 * the others, the chevron 97% of its height (as tall as Netflix's N); set 1.5
 * units right of centre, as a chevron's weight sits in its arms on the
 * left. Drawn in its own colour, so it takes no ink.
 */
export default function PlexLogo({
  className,
}: Readonly<{ className: string }>) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="#e5a00d"
      viewBox="95.55 12.85 42 42"
    >
      <polygon points="117.9,33.9 104.1,13.5 118.3,13.5 132,33.9 118.3,54.2 104.1,54.2" />
    </svg>
  );
}
