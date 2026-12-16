import type { CSSProperties, ReactNode } from 'react';

import Badge from '@/components/ui/button/Badge';
import cn from '@/lib/cn';

import ErrorScene from './ErrorScene';
import ErrorTitle from './ErrorTitle';
import type { ErrorBackdrop, ErrorStill } from './stills';

/**
 * No site footer under an error view. A `notFound()` or a thrown error inside
 * a page is caught below the `(site)` layout, so the layout's footer stays in
 * the tree beside the error view: the view's own rule hides it, in the server
 * HTML and from the first frame, with no client code, and goes with the view.
 * A plain rule, not `body:has()`, which re-checks the whole page on every
 * DOM change. The root 404/401/403/500 pages that replace the layout never
 * render a footer.
 */
const HIDE_SITE_FOOTER = '[data-site-footer],[data-footer-air]{display:none}';

type Props = Readonly<{
  /** Buttons, left to right (shared width on phones, 44px tall). */
  actions: ReactNode;
  body: ReactNode;
  /**
   * The episode-code kicker: 404 → S04E04, 401 → S04E01, 403 → S04E03,
   * 500 → S05E00, data down → S05E03, offline → Off air.
   */
  code: string;
  /** Under the actions, 48px down: “Or start something new” + posters. */
  discovery?: ReactNode;
  /** A caption 16px under the actions (the 500's Error ID). */
  footnote?: ReactNode;
  /** The site header, drawn over the still. */
  header?: ReactNode;
  /** The overline beside the code: “Page not found”. */
  kicker: string;
  /**
   * The still is picked in the browser after hydration (the 401's scenes),
   * under words already on screen. On phones the credit keeps the room of
   * the longest one (a two-line quote and its caption), so the
   * bottom-anchored words above it never move when it lands; the page's
   * ground eases to the still's as the picture fades in (with reduced
   * motion both swap at once).
   */
  pickedInBrowser?: boolean;
  /** Between the body and the actions (the 404's search field). */
  search?: ReactNode;
  /** The still, or the test card when offline. */
  still: ErrorBackdrop;
  title: ReactNode;
}>;

/**
 * An error page: a still from a show everyone knows, faded into its own ground
 * colour. Static: no request data. Its own `<style>` hides the site footer
 * while it is on the page.
 */
export default function ErrorState({
  actions,
  body,
  code,
  discovery,
  footnote,
  header,
  kicker,
  pickedInBrowser = false,
  search,
  still,
  title,
}: Props) {
  const page: CSSProperties = { backgroundColor: still.ground };
  const pageClasses = cn(
    'relative isolate flex min-h-dvh flex-col',
    pickedInBrowser &&
      'transition-[background-color] duration-500 motion-reduce:transition-none',
  );
  const actionsGap = search ? 'mt-4' : 'mt-6';
  const actionsClasses = `${actionsGap} flex w-full items-center gap-2 md:gap-3 *:max-md:h-11 *:max-md:flex-1 *:max-md:px-3`;

  return (
    <div className={pageClasses} style={page}>
      <style>{HIDE_SITE_FOOTER}</style>
      <ErrorScene backdrop={still} pickedInBrowser={pickedInBrowser} />
      {header}
      {/* The header's page container: 112px side margins at 1440 */}
      <main className="relative mx-auto mt-auto w-full max-w-page px-gutter pt-12 pb-10 md:pb-16">
        <div className="flex flex-col items-start md:w-140">
          <div className="flex items-center gap-3">
            <Badge className="min-w-0 bg-white/16 px-2" variant="code">
              {code}
            </Badge>
            <span className="text-overline text-white/80 uppercase">
              {kicker}
            </span>
          </div>
          <ErrorTitle>{title}</ErrorTitle>
          <p className="mt-3 max-w-130 text-body text-white/80">{body}</p>
          {search ? <div className="mt-6 w-full md:w-120">{search}</div> : null}
          <div className={actionsClasses}>{actions}</div>
          {footnote ? (
            <p className="mt-4 text-caption text-white/60 tabular-nums">
              {footnote}
            </p>
          ) : null}
          {discovery ? (
            <div className="mt-8 max-w-full md:mt-12">{discovery}</div>
          ) : null}
        </div>
        {'credit' in still ? (
          <StillCredit reserve={pickedInBrowser} still={still} />
        ) : pickedInBrowser ? (
          <div aria-hidden className={CREDIT_ROOM} />
        ) : null}
      </main>
    </div>
  );
}

/** Two `text-body-sm` lines (24px) and a `text-caption` one (20px) */
const CREDIT_ROOM = 'mt-6 min-h-17 md:hidden';

function StillCredit({
  reserve,
  still,
}: Readonly<{ reserve: boolean; still: ErrorStill }>) {
  const classes = cn(
    'mt-6 flex flex-col md:absolute md:right-gutter md:bottom-16 md:mt-0 md:max-w-90 md:items-end md:text-right',
    reserve && 'max-md:min-h-17',
  );
  return (
    <figure className={classes}>
      {still.quote ? (
        <span className="text-body-sm text-white/80">{still.quote}</span>
      ) : null}
      <figcaption className="text-caption text-white/60">
        {still.credit}
      </figcaption>
    </figure>
  );
}
