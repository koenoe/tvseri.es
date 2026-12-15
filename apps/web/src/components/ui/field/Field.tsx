import type { ReactNode } from 'react';

import cn from '@/lib/cn';

/** The hint's tone: a verdict (`bad`, `ok`) or a plain note */
export type FieldTone = 'bad' | 'neutral' | 'ok';

const HINT_TONE: Readonly<Record<FieldTone, string>> = {
  bad: 'text-white',
  neutral: 'text-white/60',
  ok: 'text-white/80',
};

/**
 * A labelled field: the caller's input takes `id` and
 * `aria-describedby={hintId}`, so the label names it and the hint describes
 * it. Only a verdict (`bad`, `ok`) is announced, not every "Checking…" while
 * typing. `hideLabel` where the heading above already names it; `icon` leads
 * the hint.
 */
export default function Field({
  children,
  className,
  hideLabel = false,
  hint,
  hintId,
  icon,
  id,
  label,
  tone = 'neutral',
}: Readonly<{
  children: ReactNode;
  className?: string;
  hideLabel?: boolean;
  hint: string;
  hintId: string;
  icon?: ReactNode;
  id: string;
  label: string;
  tone?: FieldTone;
}>) {
  const fieldClass = cn('flex flex-col gap-2', className);
  const labelClass = hideLabel
    ? 'sr-only'
    : 'text-body-sm font-semibold text-white';
  const hintClass = cn(
    'text-caption',
    icon && 'flex items-center gap-1.5',
    HINT_TONE[tone],
  );
  const announced = tone === 'neutral' ? '' : hint;
  return (
    <div className={fieldClass}>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      {children}
      <span className={hintClass} id={hintId}>
        {icon}
        <span>{hint}</span>
      </span>
      <span aria-live="polite" className="sr-only">
        {announced}
      </span>
    </div>
  );
}
