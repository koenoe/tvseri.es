import cn from '@/lib/cn';

import { ticketStub } from './format';

type Props = Readonly<{
  daysAway: number;
}>;

/** The stub's column: the count over its unit, the dashed tear at its edge */
export const TICKET_STUB =
  'flex flex-col items-center justify-center gap-1 border-r-2 border-dashed border-white/14';

const STUB = cn(TICKET_STUB, 'bg-pink/7');

/**
 * The ticket's stub: the countdown in pink on a faint wash of it, cut off
 * from the body by a dashed tear. Tonight is a pink dot over the word, in
 * place of the count.
 */
export default function TicketStub({ daysAway }: Props) {
  const { count, unit } = ticketStub(daysAway);
  return (
    <span aria-hidden="true" className={STUB}>
      {count === null ? (
        <i className="block size-2 rounded-full bg-pink" />
      ) : (
        <b className="text-title-2 text-pink tabular-nums">{count}</b>
      )}
      <small className="text-overline text-white/60 uppercase">{unit}</small>
    </span>
  );
}
