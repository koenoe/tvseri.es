import Link from 'next/link';

import InstallStep from './InstallStep';
import {
  AddExtensionPicture,
  ConnectPicture,
  PinPicture,
  StorePicture,
} from './StepPictures';

const LINK =
  'font-medium text-white underline decoration-white/30 underline-offset-3 transition-colors hover:decoration-white';

export default function InstallSection() {
  return (
    <section aria-labelledby="install" className="mt-16 flex flex-col gap-5">
      <h2 className="scroll-mt-24 text-title-2" id="install">
        Install it
      </h2>
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <InstallStep
          number={1}
          picture={<StorePicture />}
          title="Add to Chrome"
        >
          Press Add to Chrome at the top of this page. The Chrome Web Store
          opens in a new tab: press Add to Chrome there too.
        </InstallStep>
        <InstallStep
          number={2}
          picture={<AddExtensionPicture />}
          title="Click “Add extension”"
        >
          Chrome asks if you’re sure. Click Add extension.
        </InstallStep>
        <InstallStep number={3} picture={<PinPicture />} title="Pin it">
          Click the puzzle piece, then the pin next to tvseri.es.
        </InstallStep>
        <InstallStep
          number={4}
          picture={<ConnectPicture />}
          title="Connect a service"
        >
          Go to{' '}
          <Link className={LINK} href="/settings/connected-apps">
            Settings › Connected apps
          </Link>{' '}
          and press Connect on a service. Then confirm in the extension, top
          right of Chrome.
        </InstallStep>
      </ol>
    </section>
  );
}
