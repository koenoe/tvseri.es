/**
 * Caught up (everything aired watched): Finished only once over (`isOver`:
 * ended or cancelled, nothing left to air); still running is Up to date,
 * renewal announced or not. Every place that names which of the two a caught-up
 * series is, or lists it, reads it here.
 */
export const caughtUpState = (
  facts: Readonly<{ over: boolean }>,
): 'finished' | 'up-to-date' => (facts.over ? 'finished' : 'up-to-date');
