/** @jsxImportSource hono/jsx */
import { isAuthNotice } from '@tvseri.es/constants';

import { type Door, doorFor } from './door';
import { htmlPage } from './page';
import { NOTICE_COPY, StartPage } from './start';

/**
 * The issuer's `select` (its `/authorize` page with more than one
 * provider): the start page, with the ways in the pages draw (`providers`,
 * not the issuer's list, which also holds the app's own Apple button).
 * `?notice=` on the authorize URL (the site adds it when it restarts a
 * login after Google or Apple) shows one allow-listed note; any other value
 * is ignored, so no text from the URL reaches the page. The client is the
 * request's own `client_id`, which `allow` already accepted.
 */
export function SelectUI({
  providers,
  site,
}: Readonly<{ providers: Readonly<Record<string, string>>; site: string }>) {
  return async (_issuers: unknown, req: Request): Promise<Response> => {
    const params = new URL(req.url).searchParams;
    const notice = params.get('notice');
    const known = isAuthNotice(notice) ? notice : undefined;
    const note = known ? NOTICE_COPY[known] : undefined;
    // A notice that rules out the provider: the email field takes the focus
    const focus =
      known === 'google_unverified' || known === 'apple_refused'
        ? 'email'
        : undefined;
    return htmlPage(
      <StartPage
        door={doorFor(site, params.get('client_id') ?? undefined)}
        focus={focus}
        note={note}
        providers={providers}
      />,
    );
  };
}

/**
 * “Change” on the code page: the start page with the address put back in
 * the field, focused and selected (the script selects it), because the
 * usual reason is a typo. It comes from a post (`action=change`, handled in
 * `app.ts`), so the address never sits in a URL or an access log.
 */
export function changeAddressPage({
  door,
  email,
  providers,
}: Readonly<{
  door: Door;
  email: string;
  providers: Readonly<Record<string, string>>;
}>): Response {
  return htmlPage(
    <StartPage door={door} email={email} focus="email" providers={providers} />,
  );
}
