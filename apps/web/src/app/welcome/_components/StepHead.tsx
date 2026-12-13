import type { ReactNode } from 'react';

import { HEAD, HEAD_BODY, HEAD_TITLE } from './layout';

/** A step's title (the page's h1) and its line, centred; `children` under them */
export default function StepHead({
  body,
  children,
  title,
}: Readonly<{ body: string; children?: ReactNode; title: string }>) {
  return (
    <div className={HEAD}>
      <h1 className={HEAD_TITLE}>{title}</h1>
      <p className={HEAD_BODY}>{body}</p>
      {children}
    </div>
  );
}
