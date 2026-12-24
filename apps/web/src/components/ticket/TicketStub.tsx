import cn from '@/lib/cn';
import { countdown, type TicketText } from './ticketText';

/** The stub's column of words (a ghost ticket has them too) */
export const TICKET_STUB =
  'flex flex-col items-center justify-center gap-1 rounded-l-12';

/** The tear line beside it */
const TEAR = 'border-r-2 border-dashed border-white/14';

const GROUND: Readonly<Record<TicketText['kind'], string>> = {
  episode: '',
  finale: 'bg-[rgb(0_255_255/0.05)]',
  premiere: 'bg-[rgb(255_0_128/0.07)]',
};

const COUNT: Readonly<Record<TicketText['kind'], string>> = {
  episode: 'text-white',
  finale: 'text-cyan',
  premiere: 'text-pink-light',
};

/**
 * `lane` lies beside its poster. `upright` is Premieres' (an override): the
 * stub under a poster is 60px, so its words are half a step smaller and
 * closer, and MONTHS keeps clear of the tear line.
 */
const LOOK = {
  lane: { count: 'text-title-3', stub: '', unit: 'text-overline' },
  upright: {
    count: 'text-[17px]/6 font-semibold',
    stub: 'gap-0 rounded-l-none',
    unit: 'text-[10.5px]/[19px] font-semibold tracking-[0.08em]',
  },
} as const;

/** What tears off a ticket: how long until it airs ("3 days", "Today") */
export default function TicketStub({
  daysToGo,
  kind,
  look = 'lane',
}: Readonly<{
  daysToGo: number;
  kind: TicketText['kind'];
  look?: keyof typeof LOOK;
}>) {
  const { n, unit } = countdown(daysToGo);
  const style = LOOK[look];
  const stub = cn(TICKET_STUB, TEAR, GROUND[kind], style.stub);
  const countClass = cn('tabular-nums', style.count, COUNT[kind]);
  const unitClass = cn('uppercase text-white/60', style.unit);
  return (
    <span className={stub}>
      {n ? <span className={countClass}>{n}</span> : null}
      <span className={unitClass}>{unit}</span>
    </span>
  );
}
