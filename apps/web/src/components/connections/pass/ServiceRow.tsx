'use client';

import type { ConnectionService } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import {
  type ReactNode,
  type RefCallback,
  useCallback,
  useId,
  useState,
} from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import { rowView } from '@/lib/connections/passView';
import type { ExtensionCheck } from '@/lib/extension/extension';
import { appToggleId } from '../appToggleId';
import ServiceConnectActions from '../ServiceConnectActions';
import AppRow from './AppRow';

/**
 * A service not linked yet: one row in the list beside the wallet. Where
 * this browser can link it, the row is Connect (the extension asks the
 * member to confirm); elsewhere it only says so, and the rail says why.
 * With titles its syncs won't match again (kept across a Disconnect), the
 * row opens to that list and Connect instead, so they can still be
 * forgotten.
 */
export default function ServiceRow({
  connectLabel,
  extension,
  name,
  notThisShow = null,
  onConnect,
  pairing,
  ref,
  service,
}: Readonly<{
  /** "Connect Netflix", on the opened row */
  connectLabel: string;
  extension: ExtensionCheck;
  name: string;
  /** Its remembered Not this series list (server-rendered); null for none */
  notThisShow?: ReactNode;
  onConnect: () => void;
  pairing: boolean;
  /** Where focus returns from a code in its place (`useInlinePairing`) */
  ref?: RefCallback<HTMLElement>;
  service: ConnectionService;
}>) {
  const row = rowView(extension, pairing);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggleOpen = useCallback(() => setOpen((now) => !now), []);
  if (notThisShow === null) {
    return (
      <AppRow
        app={service}
        dot={row.dot}
        id={appToggleId(service)}
        name={name}
        onPress={row.opens && !pairing ? onConnect : null}
        ref={ref}
        text={row.text}
      />
    );
  }
  const toggle = { controls: panelId, open };
  return (
    <div className="flex flex-col">
      <AppRow
        app={service}
        dot={row.dot}
        id={appToggleId(service)}
        name={name}
        onPress={toggleOpen}
        ref={ref}
        text={row.text}
        toggle={toggle}
      />
      <AnimatePresence initial={false}>
        {open ? (
          <FoldPresence key="page">
            <div className="flex flex-col gap-5 px-4 pt-1 pb-4" id={panelId}>
              {notThisShow}
              <ServiceConnectActions
                extension={extension}
                label={connectLabel}
                onConnect={onConnect}
                pending={pairing}
              />
            </div>
          </FoldPresence>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
