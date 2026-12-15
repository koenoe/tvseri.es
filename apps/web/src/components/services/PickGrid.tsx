import type { WatchProvider } from '@tvseri.es/schemas';

import ServiceTile from './ServiceTile';

/**
 * The welcome's grid: a tap toggles its tile in place (`pressed`), so nothing
 * grows or moves while picking. Folded, a tile past the picked ones takes
 * its viewport slot's class: CSS shows as many as fit on frame 0.
 */
export default function PickGrid({
  className,
  folded,
  onToggle,
  picked,
  slotClass,
  tiles,
}: Readonly<{
  className: string;
  folded: boolean;
  onToggle: (provider: WatchProvider) => void;
  picked: ReadonlySet<number>;
  slotClass: (index: number) => string;
  tiles: ReadonlyArray<WatchProvider>;
}>) {
  return (
    <div className={className}>
      {tiles.map((provider, index) => {
        const tileClass =
          folded && index >= picked.size ? slotClass(index) : undefined;
        return (
          <ServiceTile
            className={tileClass}
            key={provider.id}
            onToggle={onToggle}
            pressed={picked.has(provider.id)}
            provider={provider}
          />
        );
      })}
    </div>
  );
}
