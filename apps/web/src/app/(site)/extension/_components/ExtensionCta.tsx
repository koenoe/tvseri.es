import 'server-only';

import { headers } from 'next/headers';

import {
  browserFactsFrom,
  browserSupport,
} from '@/lib/extension/browserSupport';
import { getPublishedVersion } from '@/lib/extension/release';

import ExtensionCtaClient from './ExtensionCtaClient';

/**
 * The page's only dynamic hole: the request's headers decide support, so a
 * phone paints Copy link at once.
 */
export default async function ExtensionCta() {
  const [facts, latest] = await Promise.all([
    headers().then(browserFactsFrom),
    getPublishedVersion(),
  ]);
  const browser = browserSupport(facts);
  return <ExtensionCtaClient browser={browser} latest={latest} />;
}
