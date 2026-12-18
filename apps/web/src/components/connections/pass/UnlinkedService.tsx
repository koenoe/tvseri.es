'use client';

import type { ReactNode } from 'react';

import { connectLabel } from '@/lib/connections/cardWords';
import type { ExtensionCheck } from '@/lib/extension/extension';
import { ServiceProvider } from '../ServiceContext';
import type usePairing from '../usePairing';
import PassPairing from './PassPairing';
import type { WebPassCard } from './ServicePass';
import ServiceRow from './ServiceRow';
import useInlinePairing from './useInlinePairing';

/** A service not linked: its row, and its code beside or instead of it */
export default function UnlinkedService({
  card: { connect, id, name },
  extension,
  notThisShow,
  pairing,
}: Readonly<{
  card: WebPassCard;
  extension: ExtensionCheck;
  notThisShow: ReactNode;
  pairing: ReturnType<typeof usePairing>;
}>) {
  const inline = useInlinePairing(pairing);
  const code = (
    <PassPairing name={name} pairing={inline.pairing} service={id} />
  );
  const label = connect ?? connectLabel(name);
  const waiting = pairing.code !== null;
  return (
    <ServiceProvider service={id}>
      {inline.shown ? (
        code
      ) : (
        <>
          <ServiceRow
            connectLabel={label}
            extension={extension}
            name={name}
            notThisShow={notThisShow}
            onConnect={pairing.connect}
            pairing={waiting}
            ref={inline.rowRef}
            service={id}
          />
          {code}
        </>
      )}
    </ServiceProvider>
  );
}
