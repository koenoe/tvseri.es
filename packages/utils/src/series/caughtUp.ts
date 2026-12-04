/**
 * Caught up on a series (everything aired watched): Finished only once it
 * is over (`isOver`: ended or cancelled, nothing left to air); one still
 * running is Up to date, renewal announced or not. Every place that says
 * which of the two a caught-up series is, or places it on its list, reads
 * it here.
 */
export const caughtUpState = (
  facts: Readonly<{ over: boolean }>,
): 'finished' | 'up-to-date' => (facts.over ? 'finished' : 'up-to-date');
