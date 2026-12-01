import type { CircleNaming } from './circleRules';

/**
 * "+3 in your circle": the count of everyone the line doesn't name, which
 * is one more on a phone (it names one person). Both counts are in the
 * markup and the width picks one, so nothing waits on JavaScript.
 */
export default function RestCount({
  rest,
}: Readonly<{ rest: CircleNaming['rest'] }>) {
  return (
    <span>
      <span className="md:hidden">+{rest.phone}</span>
      <span className="max-md:hidden">+{rest.desktop}</span> in your circle
    </span>
  );
}

/** The opener's own visibility: none where everyone is named */
export const openerWidths = (rest: CircleNaming['rest']): string | null =>
  rest.phone === 0 ? null : rest.desktop === 0 ? 'md:hidden' : '';
