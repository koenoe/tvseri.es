import Link from 'next/link';

import StepCircle, {
  type StepCircleLayout,
} from '@/components/ui/step/StepCircle';

export type Step = Readonly<{
  body: string;
  done: boolean;
  href: string;
  number: number;
  title: string;
}>;

/** The steps' surface: the passkey offer under them takes it too */
const STEP_SURFACE = 'rounded-16 bg-black/22';

/** The passkey offer's frame, shared with `GetStartedGhost` */
export const PASSKEY_OFFER_BOX = `items-center gap-4 px-6 py-4 max-md:flex-wrap ${STEP_SURFACE}`;

/** A step card, shared with the placeholder */
export const STEP_CARD = `flex flex-col gap-3 ${STEP_SURFACE} p-6`;

/** The card as a link: darker on hover, the shared 0.96 press */
const STEP_LINK = `${STEP_CARD} transition-[background-color,scale] duration-150 ease-out hover:bg-black/30 active:scale-96`;

/** The numbered circle's box (the placeholder's ghost) */
export const STEP_CIRCLE = 'size-8 rounded-full';

// The numeral's type sits on both states: a number leaving for its check
// (`MarkSwap`) keeps its own size and weight as it fades
const CIRCLE: StepCircleLayout = {
  base: 'flex size-8 items-center justify-center rounded-full text-caption font-medium tabular-nums',
  check: 13,
  done: 'bg-white text-black/90',
  todo: 'text-white/60 shadow-[inset_0_0_0_2px_rgb(255_255_255/0.2)]',
};

/** The card's title and its line of why: static copy, the same in the placeholder */
export function StepText({
  body,
  title,
}: Readonly<Pick<Step, 'body' | 'title'>>) {
  return (
    <>
      <b className="text-body font-semibold text-white">{title}</b>
      <span className="text-body-sm text-white/60">{body}</span>
    </>
  );
}

export default function GetStartedStep({ step }: Readonly<{ step: Step }>) {
  const label = step.done ? `${step.title}, done` : undefined;
  return (
    <Link aria-label={label} className={STEP_LINK} href={step.href}>
      <StepCircle done={step.done} layout={CIRCLE} number={step.number} />
      <StepText body={step.body} title={step.title} />
    </Link>
  );
}
