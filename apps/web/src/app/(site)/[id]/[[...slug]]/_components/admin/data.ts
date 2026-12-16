import type { SeriesImages } from '@tvseri.es/schemas';

import { fetchJson } from '@/lib/series/useCachedJson';

import { adminStore, rememberColours, setImagesLoad } from './adminStore';
import { availability, type Served } from './picker';

/** Both are deduplicated while in flight. */

export type ServedSeries = Served &
  Readonly<{ backdropColor: string; id: number }>;

const imagesUrl = (seriesId: number) => `/api/admin/series/${seriesId}/images`;

const coloursUrl = (seriesId: number, paths: ReadonlyArray<string>) =>
  `/api/admin/series/${seriesId}/backdrop-colours?${new URLSearchParams(
    paths.map((path) => ['path', path]),
  )}`;

const imagesInFlight = new Map<number, Promise<void>>();
/** Each path's colour request while it runs (one request asks for several) */
const coloursInFlight = new Map<string, Promise<void>>();

function seedColours(images: SeriesImages, served: ServedSeries) {
  const known: Record<string, string> = {};
  const servedPath = images.preferred
    ? images.preferred.backdropImagePath
    : (images.automatic.backdropPath ?? served.backdropPath);
  if (servedPath) {
    known[servedPath] = served.backdropColor;
  }
  if (images.preferred) {
    known[images.preferred.backdropImagePath] = images.preferred.backdropColor;
  }
  rememberColours(known);
}

export function setImages(images: SeriesImages, served: ServedSeries): void {
  setImagesLoad(served.id, {
    availability: availability(images, served),
    images,
    status: 'ready',
  });
}

export function ensureImages(
  served: ServedSeries,
  { retry = false }: Readonly<{ retry?: boolean }> = {},
): Promise<void> {
  const current = adminStore.getState().images[served.id];
  if (current?.status === 'ready' || (current?.status === 'error' && !retry)) {
    return Promise.resolve();
  }
  const running = imagesInFlight.get(served.id);
  if (running) {
    return running;
  }
  setImagesLoad(served.id, { status: 'loading' });
  const request = fetchJson<SeriesImages>(imagesUrl(served.id))
    .then((images) => {
      seedColours(images, served);
      setImages(images, served);
    })
    .catch(() => setImagesLoad(served.id, { status: 'error' }))
    .finally(() => imagesInFlight.delete(served.id));
  imagesInFlight.set(served.id, request);
  return request;
}

export const colourOf = (path: string | null): string | undefined =>
  path ? adminStore.getState().colours[path] : undefined;

/**
 * Asks for the page colours of `paths` that aren't known or on their way
 * (the picked backdrop first, then its neighbours). Resolves when they're in.
 */
export function fetchColours(
  seriesId: number,
  paths: ReadonlyArray<string>,
): Promise<void> {
  const known = adminStore.getState().colours;
  const missing = paths
    .filter((path) => !known[path] && !coloursInFlight.has(path))
    .slice(0, 8);
  if (missing.length === 0) {
    return Promise.resolve();
  }
  const request = fetchJson<Readonly<Record<string, string>>>(
    coloursUrl(seriesId, missing),
  )
    .then(rememberColours)
    // The swatch keeps the last colour; the next pick asks again.
    .catch(() => {})
    .finally(() => {
      for (const path of missing) {
        coloursInFlight.delete(path);
      }
    });
  for (const path of missing) {
    coloursInFlight.set(path, request);
  }
  return request;
}

/**
 * Resolves with the colour once known, or undefined once the request that
 * asked for it (this one or another already running) is done without it.
 */
export async function waitForColour(
  seriesId: number,
  path: string,
  neighbours: ReadonlyArray<string>,
): Promise<string | undefined> {
  const known = colourOf(path);
  if (known) {
    return known;
  }
  const asked = fetchColours(seriesId, [path, ...neighbours]);
  // the request that has `path`: one already running, else the one just made
  await (coloursInFlight.get(path) ?? asked);
  return colourOf(path);
}
