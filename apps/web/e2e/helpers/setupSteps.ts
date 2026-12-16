import { SETUP_PARTS, type SetupPart } from '@tvseri.es/schemas';

import { FAN_SLOT } from '../../src/components/setup/setupStage';
import { markWatched, type StubViewer, stubApiAs } from './session';

/** Breaking Bad in the stub: ended, five seasons (`fixtures/show/catalog.ts`) */
const FINISHED = { id: 1396, seasons: [7, 13, 13, 13, 16] } as const;
/** Harbour Lights (`SHOW_IDS.typical`): its first episode puts it on Watching */
const STARTED = 900_004;
/** Netflix: one service picked */
const SERVICE = { id: 8, name: 'Netflix' } as const;

/** What finishes each step in the stub, by the API's rule (`setupStatusOf`) */
const DO: Readonly<
  Record<Exclude<SetupPart, 'history'>, (viewer: StubViewer) => Promise<void>>
> = {
  services: async (viewer) => {
    await stubApiAs(viewer, '/me/watch-providers', {
      body: { watchProviders: [SERVICE] },
      method: 'PUT',
    });
  },
  username: async (viewer) => {
    await stubApiAs(viewer, '/me/welcome', {
      body: { usernameChosen: true },
      method: 'PUT',
    });
  },
  watched: async (viewer) => {
    for (const [index, count] of FINISHED.seasons.entries()) {
      const episodes = Array.from({ length: count }, (_, at) => at + 1);
      await markWatched(viewer, FINISHED.id, index + 1, episodes);
    }
  },
  watching: (viewer) => markWatched(viewer, STARTED, 1, [1]),
};

/**
 * Walks a new stub viewer's Finish setting up to `step` (every step before
 * it done, in the welcome's order), in this test's copy of the stub. Call it
 * after `signInAs`. History is last and only a connection finishes it, which
 * also closes the card, so it is never done here.
 */
export async function setupAt(
  viewer: StubViewer,
  step: SetupPart,
): Promise<void> {
  for (const part of SETUP_PARTS.slice(0, SETUP_PARTS.indexOf(step))) {
    if (part !== 'history') {
      await DO[part](viewer);
    }
  }
  const status = (await (await stubApiAs(viewer, '/me/setup')).json()) as {
    parts: Readonly<Record<SetupPart, boolean>>;
  };
  const next = SETUP_PARTS.find((part) => !status.parts[part]);
  if (next !== step) {
    throw new Error(`setup is at ${next}, not ${step}`);
  }
}

/**
 * Where the card's art shows (1440), the steps whose art the parity specs
 * hold, beside the services grid: Watched's poster fan
 */
export const SETUP_ART_STEPS: ReadonlyArray<SetupPart> = [
  'services',
  'watched',
];

/**
 * The card's parity names at `step`: the card, and on Watching and Watched
 * the fan's three posters (`setupStage.ts`), where the art shows
 */
export const setupParityNames = (
  step: SetupPart,
  artShows: boolean,
): ReadonlyArray<string> =>
  artShows && (step === 'watched' || step === 'watching')
    ? ['setup', ...Object.values(FAN_SLOT)]
    : ['setup'];
