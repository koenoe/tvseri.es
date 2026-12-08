import { FORBIDDEN_SCENE } from '@tvseri.es/constants';
import type { ReactNode } from 'react';

import ErrorState from './ErrorState';
import { FORBIDDEN_STILL } from './forbiddenStill';
import HomeButton from './HomeButton';

/** The 403. `forbidden()` renders it through `app/forbidden.tsx`. */
export default function ForbiddenView({
  header,
}: Readonly<{ header?: ReactNode }>) {
  const actions = <HomeButton />;
  return (
    <ErrorState
      actions={actions}
      body={FORBIDDEN_SCENE.body}
      code={FORBIDDEN_SCENE.code}
      header={header}
      kicker={FORBIDDEN_SCENE.kicker}
      still={FORBIDDEN_STILL}
      title={FORBIDDEN_SCENE.title}
    />
  );
}
