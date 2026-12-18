import type { AppConnectionCard } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import type { PassView } from '@/lib/connections/passView';
import { PASS_WORDS } from '@/lib/connections/passWords';
import LastLine from './LastLine';
import { PassDot } from './PassStatus';

/**
 * A signed-out pass (`passes-spec` §1.1, signed out): why nothing syncs,
 * then the way back from here (a code with the extension), or where to do
 * it when this browser can't, then what was last watched.
 */
export default function SignedOutZone({
  action,
  elsewhere,
  last,
  reconnect,
  way,
}: Readonly<{
  /** Connect again, where this browser can link */
  action: ReactNode;
  /** Where it connects when this browser can't ("… for Chrome on a computer.") */
  elsewhere: string;
  last: AppConnectionCard['lastWatched'];
  reconnect: string | null;
  way: PassView['reconnect'];
}>) {
  return (
    <div className="flex flex-col">
      {reconnect ? (
        <p className="text-body-sm text-pretty text-white/85">{reconnect}</p>
      ) : null}
      {way === 'button' ? <div className="mt-3.5">{action}</div> : null}
      {/* The extension is being asked: the button's room, so what's under it
          doesn't move when the answer comes */}
      {way === null ? (
        <div aria-hidden="true" className="invisible mt-3.5" inert>
          {action}
        </div>
      ) : null}
      {way === 'waiting' ? (
        <p className="mt-4 flex items-center gap-2 text-meta text-white/85">
          <PassDot dot="running" />
          {PASS_WORDS.waiting}
        </p>
      ) : null}
      {way === 'elsewhere' ? (
        <p className="mt-4 text-meta text-white/85">{elsewhere}</p>
      ) : null}
      {last ? <LastLine className="mt-4" last={last} /> : null}
    </div>
  );
}
