import type { ReactNode } from 'react';

import { HEAD, HEAD_BODY } from './layout';
import StepTitle from './StepTitle';

/** A step's title (the page's h1) and its line, centred; `children` under them */
export default function StepHead({
  body,
  children,
  title,
}: Readonly<{ body: string; children?: ReactNode; title: string }>) {
  return (
    <div className={HEAD} data-slot="welcome-head">
      <StepTitle>{title}</StepTitle>
      <p className={HEAD_BODY} data-slot="welcome-body">
        {body}
      </p>
      {children}
    </div>
  );
}
