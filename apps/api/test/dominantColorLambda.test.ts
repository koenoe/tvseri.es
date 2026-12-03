import type { Context } from 'aws-lambda';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { handler } from '@/lambdas/dominantColor';

/**
 * The image Lambda reads the image's bytes whatever the CDN says they are:
 * it logged `TypeError: n.arrayBuffer is not a function` when an answer came
 * without an image content type (the fetch parsed it as JSON or text).
 */

const IMAGE_URL = 'https://image.tmdb.org/t/p/w780/backdrop.jpg';

const png = () =>
  sharp({
    create: {
      background: '#336699',
      channels: 3,
      height: 8,
      width: 8,
    },
  })
    .png()
    .toBuffer();

const answer = (body: BodyInit, headers: Record<string, string>) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(body, { headers }));

const run = (event: Parameters<typeof handler>[0]) =>
  handler(event, {} as Context, () => undefined);

beforeEach(() => {
  // The Lambda logs every failure
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the DominantColor Lambda', () => {
  it('reads an image served as one', async () => {
    answer(new Uint8Array(await png()), { 'content-type': 'image/png' });

    expect(await run({ url: IMAGE_URL })).toEqual({
      color: expect.stringMatching(/^#[0-9a-f]{6}$/i),
    });
  });

  it('reads an image served without a content type', async () => {
    answer(new Uint8Array(await png()), {});

    expect(await run({ url: IMAGE_URL })).toEqual({
      color: expect.stringMatching(/^#[0-9a-f]{6}$/i),
    });
  });

  it('refuses a page that is not an image, in either mode, so nothing is stored', async () => {
    for (const mode of ['color', 'logo'] as const) {
      answer('<html>Busy</html>', { 'content-type': 'text/html' });

      await expect(run({ mode, url: IMAGE_URL })).rejects.toThrow(
        /not an image/,
      );
    }
  });

  // A logo sharp can't read is stored as drawn white: an empty answer is the
  // CDN failing, not the logo
  it('refuses an empty answer, in either mode', async () => {
    for (const mode of ['color', 'logo'] as const) {
      answer(new Uint8Array(), {});

      await expect(run({ mode, url: IMAGE_URL })).rejects.toThrow(/empty/);
    }
  });
});
