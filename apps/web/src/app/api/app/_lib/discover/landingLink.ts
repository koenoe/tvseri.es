import type { AppLandingLinkSchema } from '@tvseri.es/schemas';
import type * as v from 'valibot';

import { landingTarget } from './targets';

type AppLandingLink = v.InferOutput<typeof AppLandingLinkSchema>;

/**
 * Words as a web page links them: the landing its `landingPath` href opens,
 * or plain words where the page has no link (`href` undefined or null)
 */
export const landingLink = (
  text: string,
  href: string | null | undefined,
): AppLandingLink => ({ target: href ? landingTarget(href) : null, text });
