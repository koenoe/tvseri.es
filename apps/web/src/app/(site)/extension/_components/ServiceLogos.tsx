import { CONNECTION_SERVICES } from '@tvseri.es/schemas';

import AppTile from '@/components/brand/AppTile';

export default function ServiceLogos() {
  return (
    // Six tiles fit 288px (a 320px phone's column) only with 8px gaps
    <div className="mt-1 flex gap-2 md:gap-2.5">
      {CONNECTION_SERVICES.map((service) => (
        <AppTile app={service} key={service} size="row" />
      ))}
    </div>
  );
}
