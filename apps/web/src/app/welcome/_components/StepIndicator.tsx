import Segments from '@/components/ui/progress/Segments';

import { INDICATOR } from './layout';

/**
 * Where the member is: one bar a step, the steps up to this one lit.
 * Assistive tech hears one element ("Step 2 of 5").
 */
export default function StepIndicator({
  index,
  label,
  total,
}: Readonly<{ index: number; label: string; total: number }>) {
  const segments = Array.from({ length: total }, (_, at) => at <= index);
  return (
    <div className={INDICATOR}>
      <Segments label={label} segments={segments} />
    </div>
  );
}
