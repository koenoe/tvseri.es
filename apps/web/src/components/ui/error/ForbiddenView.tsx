import { ERROR_SCENES } from '@tvseri.es/constants';
import type { ReactNode } from 'react';

import ErrorState from './ErrorState';
import HomeButton from './HomeButton';
import { FORBIDDEN_STILL } from './stills';

/** The 403. `forbidden()` renders it through `app/forbidden.tsx`. */
export default function ForbiddenView({
  header,
}: Readonly<{ header?: ReactNode }>) {
  const actions = <HomeButton />;
  return (
    <ErrorState
      actions={actions}
      body={ERROR_SCENES.forbidden.body}
      code={ERROR_SCENES.forbidden.code}
      header={header}
      kicker={ERROR_SCENES.forbidden.kicker}
      still={FORBIDDEN_STILL}
      title={ERROR_SCENES.forbidden.title}
    />
  );
}
