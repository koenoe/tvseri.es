import type { SpotlightLine } from '@tvseri.es/schemas';

/** Personalised Spotlight hook line for a signed-in viewer */
export function spotlightLineText(line: SpotlightLine): string {
  switch (line.kind) {
    case 'favorite':
      return `Like ${line.title}, which you favourited`;
    case 'finished':
      return `Like ${line.title}, which you finished`;
    case 'up-to-date':
      return `Like ${line.title}, which you are up to date with`;
    case 'top-rated':
      return `Top rated in ${line.genre} that you haven’t seen`;
  }
}
