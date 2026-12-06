import cn from '@/lib/cn';

import { ticketStub } from '@/lib/home/premiereFormat';

type Props = Readonly<{
  daysAway: number;
}>;

export const TICKET_STUB =
  'flex flex-col items-center justify-center gap-1 border-r-2 border-dashed border-white/14';

const STUB = cn(TICKET_STUB, 'bg-pink/7');

export default function TicketStub({ daysAway }: Props) {
  const { count, unit } = ticketStub(daysAway);
  return (
    <span aria-hidden="true" className={STUB}>
      {count === null ? (
        <i className="block size-2 rounded-full bg-pink" />
      ) : (
        <b className="text-title-2 text-pink-light tabular-nums">{count}</b>
      )}
      <small className="text-overline text-white/60 uppercase">{unit}</small>
    </span>
  );
}
