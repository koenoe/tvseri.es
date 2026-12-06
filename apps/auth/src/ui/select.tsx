/** @jsxImportSource hono/jsx */
import { isAuthNotice } from '@tvseri.es/constants';

import { type Door, doorFor } from './door';
import { htmlPage } from './page';
import { NOTICE_COPY, StartPage } from './start';

/**
 * The issuer's `select` (its `/authorize` page with more than one
 * provider): the start page. `?notice=` on the authorize URL (the site adds
 * it when it restarts a login after Google) shows one allow-listed note;
 * any other value is ignored, so no text from the URL reaches the page.
 * The client is the request's own `client_id`, which `allow` already
 * accepted.
 */
export function SelectUI({ site }: Readonly<{ site: string }>) {
  return async (
    providers: Record<string, string>,
    req: Request,
  ): Promise<Response> => {
    const params = new URL(req.url).searchParams;
    const notice = params.get('notice');
    const known = isAuthNotice(notice) ? notice : undefined;
    const note = known ? NOTICE_COPY[known] : undefined;
    return htmlPage(
      <StartPage
        door={doorFor(site, params.get('client_id') ?? undefined)}
        focus={known === 'google_unverified' ? 'email' : undefined}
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
