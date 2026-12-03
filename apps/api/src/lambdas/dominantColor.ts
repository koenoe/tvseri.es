import { channelsToHex } from '@tvseri.es/utils';
import type { Handler } from 'aws-lambda';
import sharp from 'sharp';

import { groundColor } from '@/lib/groundColor';
import { survivesSilhouette } from '@/lib/logoSilhouette';

const BLUR_SIGMA = 35;

/**
 * `color` (the default): the image's dominant colour as a page ground.
 * `logo`: whether a network's logo still reads as a white silhouette
 * (`survivesSilhouette`).
 */
type ProcessImageEvent = Readonly<{
  mode?: 'color' | 'logo';
  url: string;
}>;

type ProcessImageResult =
  | Readonly<{ color: string }>
  | Readonly<{ silhouette: boolean }>;

// The API stops waiting for this Lambda after 8s (lib/imageLambda.ts),
// cold start included: one attempt that leaves time for processing
const IMAGE_FETCH_TIMEOUT = 2500;

/**
 * Not an image: a page or a message in its place. A missing type (or a
 * generic binary one) is left to sharp to read.
 */
const isNotImage = (contentType: string | null) =>
  !!contentType && !/^(?:image\/|application\/octet-stream)/i.test(contentType);

/**
 * The image's bytes. Read as bytes whatever the type says: a parsing fetch
 * turned an answer without an image type into JSON or text, which has no
 * `arrayBuffer` (logged as `TypeError: n.arrayBuffer is not a function`).
 */
const fetchImage = async (url: string) => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT),
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch image: ${response.status}`);
  }
  const contentType = response.headers.get('content-type');
  // Thrown, so neither mode stores an answer for it (a logo it can't read
  // would be stored as drawn white)
  if (isNotImage(contentType)) {
    throw new Error(`Fetched a page that is not an image: ${contentType}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length === 0) {
    throw new Error('Fetched an empty answer, not an image');
  }
  return bytes;
};

export const handler: Handler<ProcessImageEvent, ProcessImageResult> = async (
  event,
) => {
  try {
    if (!event.url?.startsWith('http')) {
      throw new Error('Invalid URL provided');
    }

    const imageBuffer = await fetchImage(event.url);
    if (event.mode === 'logo') {
      // A file sharp can't read won't read next time either: it is answered
      // (drawn white) so it is stored, not retried
      const silhouette = await survivesSilhouette(imageBuffer).catch(
        (decodeError: unknown) => {
          console.error('Logo check could not read the image:', decodeError);
          return true;
        },
      );
      return { silhouette };
    }
    const { dominant } = await sharp(imageBuffer)
      .blur(BLUR_SIGMA)
      .raw()
      .stats();
    // The page colour rule (white/60 text at 4.5:1), applied where the
    // colour is detected
    const color = groundColor(
      channelsToHex([dominant.r, dominant.g, dominant.b]),
    );
    if (!color) {
      throw new Error('Invalid dominant color');
    }

    return { color };
  } catch (error) {
    console.error('Image detection failed:', error);
    throw error;
  }
};
