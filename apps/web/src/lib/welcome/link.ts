import type { SetupPart } from '@tvseri.es/schemas';

/**
 * The welcome's address (the page reads it back with `stepOf` and
 * `nextPathOf`): at one step (`?step=`), and where it lands after (`?next=`,
 * a validated same-origin path; Home, its default, is left out).
 */
export function welcomePath({
  next,
  step,
}: Readonly<{ next?: string; step?: SetupPart }> = {}): string {
  const query = new URLSearchParams();
  if (step) {
    query.set('step', step);
  }
  if (next && next !== '/') {
    query.set('next', next);
  }
  const search = query.toString();
  return search ? `/welcome?${search}` : '/welcome';
}
