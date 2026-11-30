/**
 * Plex's chevron in Plex gold, the mark its app icon carries: the x's
 * chevron from https://commons.wikimedia.org/wiki/File:Plex_logo_2022.svg,
 * the viewBox cropped to it. Drawn in its own colour, so it takes no ink.
 */
export default function PlexLogo({
  className,
}: Readonly<{ className: string }>) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="#ebaf00"
      viewBox="104.1 13.5 27.9 40.7"
    >
      <polygon points="117.9,33.9 104.1,13.5 118.3,13.5 132,33.9 118.3,54.2 104.1,54.2" />
    </svg>
  );
}
