import type { Overview, WaitingFor } from '@tvseri.es/schemas';

/**
 * Nothing ahead at all: no ticket in the 30 days, no date after them and
 * no show waiting for one, so the calendar would be empty too
 */
export const nothingAhead = (
  { comingUp, datedLater }: Pick<Overview, 'comingUp' | 'datedLater'>,
  waiting: WaitingFor,
) => comingUp.length === 0 && !datedLater && waiting.items.length === 0;
