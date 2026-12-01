'use client';

import type { ExtensionCheck } from '@/lib/extension/extension';
import HowItWorks from './HowItWorks';
import ServiceConnectActions from './ServiceConnectActions';
import { useConnectedService } from './ServiceContext';
import SetupSteps from './SetupSteps';

/**
 * Not connected, laid out like Plex's: the steps and what this browser can
 * do (Connect, Add to Chrome, or why it can't), How it works in the same
 * row of buttons. Where the extension can't run there are no steps to
 * follow; How it works stays.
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
  const label = `Connect ${name}`;
  // Where the extension can't run there are no steps to follow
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
