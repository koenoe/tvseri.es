import { countdown } from '@/components/ticket/ticketText';
import cn from '@/lib/cn';

type Props = Readonly<{
  daysAway: number;
}>;

export const TICKET_STUB =
  'flex flex-col items-center justify-center gap-1 border-r-2 border-dashed border-white/14';

const STUB = cn(TICKET_STUB, 'bg-pink/7');

export default function TicketStub({ daysAway }: Props) {
  const { n, unit } = countdown(daysAway);
  return (
    <span aria-hidden="true" className={STUB}>
      {n ? (
        <b className="text-title-2 text-pink-light tabular-nums">{n}</b>
      ) : null}
      <small className="text-overline text-white/60 uppercase">{unit}</small>
    </span>
  );
}
