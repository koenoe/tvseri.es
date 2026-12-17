import StreamedSlot from '@/components/ui/StreamedSlot';

import BroughtInGhost from './BroughtInGhost';
import BroughtInPanel from './BroughtInPanel';
import RailHowItWorks from './RailHowItWorks';

const ghost = <BroughtInGhost />;

/** Waits on the page's fact before it picks */
async function Pick({
  anythingConnected,
}: Readonly<{ anythingConnected: Promise<boolean> }>) {
  return (await anythingConnected) ? <BroughtInPanel /> : <RailHowItWorks />;
}

/**
 * Under the extension's card (`passes-spec` §1.4, §1.8): Brought in, or How
 * it works in full while nothing (no service, no Plex) is connected.
 * `anythingConnected` is the page's: known, or on its way (the part then
 * waits in its hole behind Brought in's ghost). Fits a 436 column.
 */
export default function RailBroughtIn({
  anythingConnected,
}: Readonly<{ anythingConnected: boolean | Promise<boolean> }>) {
  if (anythingConnected === false) {
    return <RailHowItWorks />;
  }
  const part =
    anythingConnected === true ? (
      <BroughtInPanel />
    ) : (
      <Pick anythingConnected={anythingConnected} />
    );
  return (
    <StreamedSlot fallback={ghost} name="brought-in">
      {part}
    </StreamedSlot>
  );
}
