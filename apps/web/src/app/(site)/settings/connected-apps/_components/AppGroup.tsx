import { type ReactNode, useId } from 'react';
import {
  APP_GROUP_CLASS,
  APP_GROUP_HEAD_CLASS,
  APP_GROUP_NOTE_CLASS,
  APP_GROUP_TITLE_CLASS,
  APP_LIST_CLASS,
} from './layout';

/**
 * One kind of connection (Streaming services, Media server): its heading,
 * with how these connect on its right (the extension's line, Plex Pass),
 * then its apps as one inset list. The rows inside are the page's `<li>`s,
 * each its own streamed hole.
 */
export default function AppGroup({
  children,
  note,
  title,
}: Readonly<{ children: ReactNode; note: ReactNode; title: string }>) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={APP_GROUP_CLASS}>
      <div className={APP_GROUP_HEAD_CLASS}>
        <h3 className={APP_GROUP_TITLE_CLASS} id={id}>
          {title}
        </h3>
        <div className={APP_GROUP_NOTE_CLASS}>{note}</div>
      </div>
      <ul className={APP_LIST_CLASS}>{children}</ul>
    </section>
  );
}
