import cn from '@/lib/cn';

/**
 * Glass pill step indicator matching prototype `.stepind`: one subtle capsule
 * centred in the top bar with dots/bars (active step solid white and wider,
 * completed white/60, remaining white/20). Assistive tech hears one element
 * ("Step 2 of 5").
 */
export default function StepIndicator({
  index,
  label,
  total,
}: Readonly<{ index: number; label: string; total: number }>) {
  return (
    <div
      aria-label={label}
      className="inline-flex h-6 items-center justify-self-center rounded-full bg-white/5 px-2 shadow-[inset_0_0.5px_0.5px_0_rgb(255_255_255/0.06),inset_0_0_0_1px_rgb(255_255_255/0.08)] backdrop-blur-md sm:px-2.5 md:h-7 md:px-3"
      role="img"
    >
      <span className="flex items-center gap-1.5 md:gap-1.5">
        {Array.from({ length: total }, (_, step) => {
          const isCurrent = step === index;
          const isDone = step < index;
          const markClass = cn(
            'block h-1.5 w-2 rounded-full transition-[transform,background-color] duration-200 ease-out md:h-1 md:w-[18px]',
            isCurrent
              ? 'scale-x-125 bg-white'
              : isDone
                ? 'bg-white/60'
                : 'bg-white/20',
          );
          return <span className={markClass} key={step} />;
        })}
      </span>
    </div>
  );
}
