import { VERSUS_LABEL } from './layout';

/** Shared by the card and its placeholder. */
export default function RowLabel({
  label,
  role,
}: Readonly<{ label: string; role?: 'rowheader' }>) {
  return (
    <span className={VERSUS_LABEL} role={role}>
      {label}
    </span>
  );
}
