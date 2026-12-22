import { LOGIN_PATH } from '@/auth/loginHref';
import { HIT_Y } from '@/components/ui/button/hitArea';
import cn from '@/lib/cn';
import { MEMBERS_SIGN_IN, nothingFor } from '@/lib/search/sections';
import type { SessionView } from '@/lib/search/session';

/** A 32px pill, 40px to the pointer */
const ACTION = cn(
  'relative -mx-2.5 flex items-center -my-1 h-8 cursor-pointer rounded-8 px-2.5 font-medium text-rk-text underline underline-offset-3 hover:bg-black/5 focus-visible:shadow-[0_0_0_2px_var(--rk-mark)] focus-visible:outline-hidden',
  HIT_Y[4],
);

/** A sentence and what to do about it */
const LINE =
  'flex flex-wrap items-center gap-x-4.5 py-6 text-body-sm text-rk-w64';

type Props = Readonly<{
  mode: SessionView['mode'];
  onRetry: () => void;
  query: string;
}>;

/**
 * It starts on the field's edge (the list's gutter, no inset of its own), and
 * the action's 10px hover pad sits outside its word, so a wrapped "Try again"
 * starts where the sentence does.
 */
export default function StatusLine({ mode, onRetry, query }: Props) {
  if (mode === 'none') {
    return <p className="py-6 text-body-sm text-rk-w64">{nothingFor(query)}</p>;
  }
  if (mode === 'sign-in') {
    return (
      <p className={LINE}>
        {MEMBERS_SIGN_IN}
        {/* plain: the route comes back to the Referer. SignInLink here moves
            17 kB (gzip) of the overlay's shared code into every first load */}
        <a className={ACTION} href={LOGIN_PATH}>
          Sign in
        </a>
      </p>
    );
  }
  if (mode !== 'error') {
    return null;
  }
  return (
    <p className={LINE}>
      Search didn’t load for “{query}”.
      <button className={ACTION} onClick={onRetry} type="button">
        Try again
      </button>
    </p>
  );
}
