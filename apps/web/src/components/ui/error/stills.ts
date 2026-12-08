import {
  ERROR_SCENES,
  type ErrorStillSpec,
  type NotFoundStillSpec,
} from '@tvseri.es/constants';
import type { StaticImageData } from 'next/image';

import cheers from './stills/cheers.webp';
import friends from './stills/friends.webp';
import itcrowd from './stills/itcrowd.webp';
import lost from './stills/lost.webp';
import severance from './stills/severance.webp';
import stranger from './stills/stranger.webp';
import xfiles from './stills/xfiles.webp';

/**
 * Bundled, never from TMDB at runtime: the error pages must work when TMDB or
 * the API is down. `ground` is the colour the page and scrims fade into,
 * measured from the still's calm area. Positions: desktop frame, phone frame
 * (the top 520px).
 */
export type ErrorStill = Readonly<{
  credit: string;
  ground: string;
  id: string;
  image: StaticImageData;
  phonePosition: string;
  position: string;
  quote?: string;
}>;

type ErrorStillId =
  | 'friends'
  | 'itcrowd'
  | 'lost'
  | 'severance'
  | 'stranger'
  | 'xfiles';

const STILL_IMAGES: Readonly<Record<ErrorStillId, StaticImageData>> = {
  friends,
  itcrowd,
  lost,
  severance,
  stranger,
  xfiles,
};

function withImage<Spec extends ErrorStillSpec>(
  spec: Spec & Readonly<{ id: ErrorStillId }>,
): Omit<Spec, 'quote'> & ErrorStill {
  const { quote, ...rest } = spec;
  return {
    ...rest,
    image: STILL_IMAGES[spec.id],
    ...(quote ? { quote } : {}),
  };
}

const [lostSpec, xfilesSpec, strangerSpec] = ERROR_SCENES.notFound.stills;

/** One of these per 404, picked once per cache period. */
export const NOT_FOUND_STILLS = [
  withImage(lostSpec),
  withImage(xfilesSpec),
  withImage(strangerSpec),
] as const satisfies ReadonlyArray<
  ErrorStill & Readonly<Pick<NotFoundStillSpec, 'headline'>>
>;

export type NotFoundStill = (typeof NOT_FOUND_STILLS)[number];

export const SIGN_IN_STILL: ErrorStill = {
  credit: 'Cheers · the theme song',
  ground: '#16191d',
  id: 'cheers',
  image: cheers,
  phonePosition: '78% 40%',
  position: 'center 40%',
  quote: '“Where everybody knows your name.”',
};

/** 401 on someone's profile. */
export const PROFILE_STILL: ErrorStill = withImage(
  ERROR_SCENES.forbidden.still,
);

/** 403 (admins only): the same Severance still, no quote. */
export const FORBIDDEN_STILL: ErrorStill = PROFILE_STILL;

/** 500: “Have you tried turning it off and on again?” */
export const SERVER_ERROR_STILL: ErrorStill = withImage(
  ERROR_SCENES.serverError.still,
);

export const DATA_DOWN_STILL: ErrorStill = withImage(
  ERROR_SCENES.dataDown.still,
);

/**
 * Offline: no still (it couldn't load), a CSS test card in its own
 * ground.
 */
export const TEST_CARD = {
  ground: ERROR_SCENES.offline.ground,
  id: ERROR_SCENES.offline.id,
} as const;

export type ErrorBackdrop = ErrorStill | typeof TEST_CARD;
