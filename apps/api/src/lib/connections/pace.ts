import { sleep } from '@tvseri.es/utils';

/** `min` ms to `min + spread`, never the same twice: a fixed beat is a script's signature */
export const pauseMs = (
  min: number,
  spread: number,
  random: () => number = Math.random,
) => min + Math.floor(random() * spread);

/** A person's pace between pages: 1.5 to 4 seconds */
export const humanPauseMs = () => pauseMs(1500, 2500);

/** Spaces one session's requests like a person's; time already spent counts towards the pause */
export const createPacer = (
  wait: (ms: number) => Promise<unknown> = sleep,
  now: () => number = Date.now,
  pause: () => number = humanPauseMs,
) => {
  let last: number | null = null;
  return async () => {
    if (last !== null) {
      const left = pause() - (now() - last);
      if (left > 0) {
        await wait(left);
      }
    }
    last = now();
  };
};
