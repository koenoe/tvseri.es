import { headers } from 'next/headers';
import ExtensionStatusLine from '@/components/connections/ExtensionStatusLine';
import {
  browserFactsFrom,
  browserSupport,
} from '@/lib/extension/browserSupport';

/**
 * Whether this browser can run it at all is the server's call from the
 * request's headers, so an unsupported browser paints its line from the first
 * frame.
 */
export default async function ExtensionStatus() {
  const browser = browserSupport(browserFactsFrom(await headers()));
  return <ExtensionStatusLine browser={browser} />;
}
