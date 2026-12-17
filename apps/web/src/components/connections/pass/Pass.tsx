import type { AppBrandColours } from '@tvseri.es/schemas';
import type { CSSProperties, ReactNode } from 'react';

import cn from '@/lib/cn';
import { passVars } from '@/lib/connections/passVars';

export type PassDepth = 'behind' | 'front' | 'lifted';

const DEPTH: Readonly<Record<PassDepth, string>> = {
  behind: 'pass-behind',
  front: 'pass-front',
  lifted: 'pass-lifted',
};

/**
 * A service's pass (`passes-spec` §1.1): its brand's ground with a lit
 * corner, no border at rest, as tall as its content. A container, so its
 * face lays across from 500 wide (`@min-[500px]/pass`) on every page.
 * The head and the zone are its children (`PassHead`, then the body).
 */
export default function Pass({
  children,
  className,
  colours,
  depth = 'front',
  id,
}: Readonly<{
  children: ReactNode;
  className?: string;
  colours: AppBrandColours;
  depth?: PassDepth;
  id?: string;
}>) {
  const style = passVars(colours) as CSSProperties;
  const classes = cn(
    'pass-ground @container/pass relative overflow-hidden rounded-[22px] text-white transition-shadow duration-240',
    DEPTH[depth],
    className,
  );
  return (
    <article className={classes} id={id} style={style}>
      {children}
    </article>
  );
}

/**
 * The body under the head: 8 below it, 16 at the sides and the foot. A
 * body that is only the issuing bar ends 15 down, so that pass is 122, as
 * one with its head alone (`PassHead`'s `alone`).
 */
export function PassZone({
  children,
  className,
}: Readonly<{ children: ReactNode; className?: string }>) {
  const classes = cn('mx-4 mt-2 mb-4', className);
  return <div className={classes}>{children}</div>;
}
