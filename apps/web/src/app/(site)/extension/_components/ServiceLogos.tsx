import { CONNECTION_SERVICES } from '@tvseri.es/schemas';

import AppTile from '@/components/brand/AppTile';

export default function ServiceLogos() {
  return (
    // One line everywhere: seven 40px tiles 6px apart need 316px, which a
    // 390px phone's column has; a narrower one shrinks them (to 31px at
    // 320px) rather than wrap the last one or two onto a line of their own
    <div className="mt-1 grid max-w-[316px] grid-cols-7 gap-1.5 md:flex md:max-w-none md:gap-2.5">
      {CONNECTION_SERVICES.map((service) => (
        <AppTile app={service} key={service} size="row" />
      ))}
    </div>
  );
}
