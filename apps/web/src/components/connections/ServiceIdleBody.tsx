'use client';

import { connectLabel } from '@/lib/connections/cardWords';
import type { ExtensionCheck } from '@/lib/extension/extension';
import HowItWorks from './HowItWorks';
import ServiceConnectActions from './ServiceConnectActions';
import { useConnectedService } from './ServiceContext';
import SetupSteps from './SetupSteps';

/**
 * Not connected, laid out like Plex's. Where the extension can't run there are
 * no steps to follow; How it works stays.
 */
export default function ServiceIdleBody({
  extension,
  onConnect,
  pending,
}: Readonly<{
  extension: ExtensionCheck;
  onConnect: () => void;
  pending: boolean;
}>) {
  const { copy, name } = useConnectedService();
  const label = connectLabel(name);
  return (
    <>
      {extension === 'unsupported' ? null : <SetupSteps lines={copy.steps} />}
      <ServiceConnectActions
        extension={extension}
        label={label}
        onConnect={onConnect}
        pending={pending}
      >
        <HowItWorks />
      </ServiceConnectActions>
    </>
  );
}
