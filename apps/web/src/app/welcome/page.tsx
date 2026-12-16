import type { Metadata } from 'next';

import StreamedSlot from '@/components/ui/StreamedSlot';
import getBaseUrl from '@/lib/getBaseUrl';
import { welcomeStepScript } from '@/lib/viewer/welcomeStep';

import Welcome from './_components/Welcome';
import WelcomeSkeleton from './_components/WelcomeSkeleton';
import { loadWelcome } from './_data/loadWelcome';

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: 'Welcome',
};

/** Its step's placeholder before the first paint (`applyWelcomeStep`) */
const stepScript = { __html: welcomeStepScript };

/** The member's own: read per request, after the static shell */
async function Loaded() {
  const {
    connections,
    detected,
    device,
    historyDone,
    providers,
    region,
    user,
    welcome,
  } = await loadWelcome();
  const saved = { name: user.name ?? '', username: user.username };
  return (
    <Welcome
      connections={connections}
      detected={detected}
      device={device}
      historyDone={historyDone}
      picked={user.watchProviders ?? []}
      providers={providers}
      region={region}
      regionFrom={user.country ? 'account' : 'locale'}
      saved={saved}
      siteUrl={getBaseUrl()}
      welcome={welcome}
    />
  );
}

/**
 * The welcome after sign-up, outside the site's frame (no header, no
 * footer): one task at a time. The shell is the top bar and the step's
 * head as placeholders; the member's part streams in.
 */
export default function Page() {
  return (
    <div className="relative isolate min-h-dvh" data-testid="route-welcome">
      {/* before the shell's placeholder, so it runs before that paints */}
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: a static pre-paint script
        dangerouslySetInnerHTML={stepScript}
      />
      <StreamedSlot fallback={<WelcomeSkeleton />} name="welcome">
        <Loaded />
      </StreamedSlot>
    </div>
  );
}
