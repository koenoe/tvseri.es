import { type AppLandingKind, AppLandingKindSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { AppLandingTarget } from './types';

/** `/genre/crime` or a kind's index `/country`, as the web's links write them */
const LANDING_PATH = /^\/([a-z]+)(?:\/([^/]+))?$/;

/**
 * The landing a web link opens (`landingPath`'s paths), as the app opens it.
 * Throws for any other path: the hub's tiles and the indexes link only
 * landings, so another one is a bug, not something to send.
 */
export function landingTarget(href: string): AppLandingTarget {
  const [, kind, slug] = LANDING_PATH.exec(href) ?? [];
  const parsed = v.safeParse(AppLandingKindSchema, kind);
  if (!parsed.success) {
    throw new Error(`not a landing: ${href}`);
  }
  return { kind: parsed.output, slug: slug ?? null };
}

export const landingOf = (
  kind: AppLandingKind,
  slug: string,
): AppLandingTarget => ({ kind, slug });

type Focus = Readonly<{ x: number; y: number }>;

const CENTRE: Focus = { x: 0.5, y: 0.5 };

const X_KEYWORDS: Readonly<Record<string, number>> = { left: 0, right: 1 };
const Y_KEYWORDS: Readonly<Record<string, number>> = { bottom: 1, top: 0 };

const PERCENT = /^(-?\d+(?:\.\d+)?)%$/;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** A token's place on its axis: a percentage or `center`; undefined otherwise */
const amountOf = (token: string): number | undefined => {
  if (token === 'center') {
    return 0.5;
  }
  const [, percent] = PERCENT.exec(token) ?? [];
  return percent === undefined ? undefined : clamp(Number(percent) / 100);
};

/**
 * A backdrop's CSS `object-position` ("center 30%", "top", "60% 35%") as
 * the point of it that stays in frame, 0–1 from the top left, for an app
 * that crops the picture itself. What it can't read (lengths) is the
 * centre, CSS's own default.
 */
export function focusOf(position: string): Focus {
  const tokens = position.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 2) {
    return CENTRE;
  }
  const [first = '', second = 'center'] = tokens;
  // a vertical keyword first ("top right", "top 20%") names y first
  const swapped = first in Y_KEYWORDS || second in X_KEYWORDS;
  const [xToken, yToken] = swapped ? [second, first] : [first, second];
  const x = X_KEYWORDS[xToken] ?? amountOf(xToken);
  const y = Y_KEYWORDS[yToken] ?? amountOf(yToken);
  return x === undefined || y === undefined ? CENTRE : { x, y };
}
