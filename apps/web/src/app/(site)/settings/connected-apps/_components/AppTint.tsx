'use client';

import { TINT_FADE } from '@/components/motion/swap';
import cn from '@/lib/cn';
import { CONNECTED_SURFACE } from '../../_lib/brand';
import { type AppBrand, brandOf } from '../../_lib/services';
import { useAppRow } from './AppsAccordion';

/** Behind the row and its body, clipped to the list's corners */
const LAYER = cn(
  'pointer-events-none absolute inset-0 -z-10',
  TINT_FADE,
  CONNECTED_SURFACE,
);

/**
 * The open row's colour: only a live app's, only while open, so a list of
 * five live apps isn't five coloured panels. It fades in behind the row and
 * its body as the row opens, and drains as it shuts or the link stops
 * (360ms, `TINT_FADE`).
 */
export default function AppTint({
  app,
  live,
}: Readonly<{ app: AppBrand; live: boolean }>) {
  const { open } = useAppRow(app);
  // The surface reads the brand's variables from its own element
  const classes = cn(
    LAYER,
    brandOf(app).surface,
    open && live ? 'opacity-100' : 'opacity-0',
  );
  return <span aria-hidden="true" className={classes} />;
}
