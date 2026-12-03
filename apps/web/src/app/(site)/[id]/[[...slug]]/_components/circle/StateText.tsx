import type { StateWords } from './circleRules';

/**
 * A state's words as drawn, and in full for a screen reader where they
 * differ ("stopped after S1" is read "stopped after season 1")
 */
export default function StateText({
  className,
  words,
}: Readonly<{ className?: string; words: StateWords }>) {
  if (words.spoken === words.text) {
    return <span className={className}>{words.text}</span>;
  }
  return (
    <>
      <span aria-hidden="true" className={className}>
        {words.text}
      </span>
      <span className="sr-only">{words.spoken}</span>
    </>
  );
}
