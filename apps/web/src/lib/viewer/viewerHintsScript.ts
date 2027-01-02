import { STAY_ON_WEB } from '@tvseri.es/constants';

import { USER_DISPLAY_COOKIE_NAME, WELCOME_COOKIE_NAME } from '@/auth/cookies';
import { readCookieUser } from '@/auth/displayUsername';
import {
  applyOwnerVisitor,
  OWNER_VISITOR_SHEET,
  VISITOR_RULE,
} from '@/components/ui/viewer/ownerVisitorRule';
import { SIGNED_IN_RULE } from '@/components/ui/viewer/reveal';
import {
  applyRegionHint,
  REGION_HINT_KEY,
  REGION_HINT_MAX_AGE_MS,
  REGION_HINT_VERSION,
  readRegionHint,
} from '@/lib/region/regionHint';
import { regionLine } from '@/lib/region/regionLine';
import { lastCardYear } from '@/lib/stats/statsYear';

import {
  applyHtmlHints,
  HINT_KEYS,
  LANES_SHEET,
  VIEWER_HINT_KEYS,
} from './htmlHints';
import { profileRole } from './profileRole';

const json = JSON.stringify;

/**
 * The root layout's viewer pre-paint script, inlined in every document
 * (the other one is NavigationTracker's, for the history keys): it reads
 * the display cookie once (`readCookieUser`, the header's reading too) and
 * storage once, and runs every rule that must be right at the first paint,
 * outside what React hydrates (attributes of `<html>` and adopted
 * stylesheets):
 *
 * - signed in (`u`): `SIGNED_IN_RULE`, the signed-in-only space
 *   (`components/ui/viewer/reveal`), and on a profile the owner's or a
 *   visitor's placeholders (`applyOwnerVisitor`);
 * - `applyHtmlHints`: Home, Stats and Connected apps placeholders, and the show page's
 *   first-tracking prompt (`data-show-prompt`; the welcome cookie says a
 *   new account, whose library is empty) and Your circle's line
 *   (`data-show-circle`); and the rules for an overview's lanes, in a sheet
 *   of their own (`LANES_SHEET`);
 * - `applyRegionHint`: Discover's "Streaming in …" line, on Discover only:
 *   its country name comes from `Intl.DisplayNames`, whose data loads on
 *   first use (6.6ms on a fast desktop, more on a phone, in front of the
 *   first paint); every width pays it, as the line shows on every width
 *   and "Updated" after it must not move; a client navigation there
 *   applies it (`ensureRegionHint`);
 * - `--viewer-handle`: the header's username slot draws the name before
 *   hydration. `JSON.stringify` gives a CSS string a value can't
 *   leave (quotes and backslashes escaped, no raw newline);
 * - `data-flat-glass` on 4 cores or fewer: the open menu's glass without
 *   the blur, the pill without its distortion. Not on Apple's WebKit
 *   (every iOS browser): it caps the reported count, so every iPhone
 *   would lose the blur;
 * - the address loses the fragment a sign-in returned with (`STAY_ON_WEB`),
 *   before the router reads it: a copied one must still open the app.
 *
 * Small on purpose (every HTML response carries it): the functions are
 * embedded by `.toString()` (minified in a production build) and share one
 * cookie read, one storage handle, one owner check (`o`, `profileRole`) and
 * one stylesheet helper (`b` adds a sheet, `a` one with `:root` custom
 * properties). The stylesheet rules run first, in their own `try`, so a
 * failing hint can't leave signed-in space hidden. The size is pinned in
 * `viewerHintsScript.test.ts`.
 */
export const viewerHintsScript = `(function(){var d=document,r=d.documentElement,n=navigator,l=location,s=null,k=${readCookieUser},o=${profileRole},u=k(d.cookie,${json(USER_DISPLAY_COOKIE_NAME)}),b=function(c){var t=new CSSStyleSheet;t.replaceSync(c);d.adoptedStyleSheets=[...d.adoptedStyleSheets,t];return t},a=function(c){b(":root{"+c+"}")};try{u&&b(${json(SIGNED_IN_RULE)});(${applyOwnerVisitor})(l.pathname,u,b,${json(VISITOR_RULE)},${json(OWNER_VISITOR_SHEET)},window,o)}catch(e){}try{s=localStorage}catch(e){}(${applyHtmlHints})({root:r,app:(/[?&]app=(\\w+)/.exec(l.search)||[])[1],path:l.pathname,role:o,user:u,storage:s,year:new Date().getUTCFullYear(),cardYear:(${lastCardYear})(new Date()),extensionMissing:!((window.chrome||{}).runtime||{}).sendMessage,keys:${json(HINT_KEYS)},lanes:function(c){window.${LANES_SHEET}=b(c)},viewerKeys:${json(VIEWER_HINT_KEYS)},newAccount:!!k(d.cookie,${json(WELCOME_COOKIE_NAME)})});l.pathname==="/discover"&&(${applyRegionHint})(r,a,s,u,Date.now(),n.language||"",${json(REGION_HINT_KEY)},${REGION_HINT_VERSION},${REGION_HINT_MAX_AGE_MS},${readRegionHint},${regionLine});n.hardwareConcurrency<=4&&!/^Apple/.test(n.vendor)&&r.setAttribute("data-flat-glass","");try{u&&a("--viewer-handle:"+JSON.stringify(u))}catch(e){}l.hash===${json(`#${STAY_ON_WEB}`)}&&history.replaceState(null,"",l.pathname+l.search)})();`;
