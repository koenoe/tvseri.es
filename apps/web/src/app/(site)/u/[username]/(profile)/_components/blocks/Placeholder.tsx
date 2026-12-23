import type { ReactNode } from 'react';

/** The block's box for the parity spec (`Hole` does the same once it streams) */
export default function Placeholder({
  children,
  name,
}: Readonly<{ children: ReactNode; name: string }>) {
  return <div data-placeholder={name}>{children}</div>;
}
