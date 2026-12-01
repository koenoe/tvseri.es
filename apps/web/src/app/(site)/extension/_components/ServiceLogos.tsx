import { CONNECTION_SERVICES } from '@tvseri.es/schemas';

import AppTile from '@/components/brand/AppTile';

export default function ServiceLogos() {
  return (
    // Seven tiles with 8px gaps need 328px: one line from a 360px phone; a
    // 320px phone's 288px column wraps the last rather than overflow
    <div className="mt-1 flex flex-wrap gap-2 md:gap-2.5">
      {CONNECTION_SERVICES.map((service) => (
        <AppTile app={service} key={service} size="row" />
      ))}
    </div>
  );
}
