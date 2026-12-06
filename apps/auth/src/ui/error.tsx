/** @jsxImportSource hono/jsx */
import { type Door, doorFor } from './door';
import { CloseIcon, HomeIcon, RefreshIcon } from './icons';
import { Layout } from './layout';
import { htmlPage } from './page';

/**
 * The sign-in this browser started can't be found (cookies gone, another
 * browser, older than a day, a provider URL opened directly). A 400, so S04E00;
 * the picture is a CSS test card, so nothing else loads.
 */
function LostStatePage({ door }: Readonly<{ door: Door }>) {
  return (
    <Layout className="e-pg" door={door} kind="error" title="Sign-in expired">
      <div aria-hidden="true" class="e-bars">
        <i class="e-b1" />
        <i class="e-b2" />
        <i class="e-b3" />
      </div>
      <div class="e-scr" />
      <main class="e-main">
        <div class="e-kick">
          <span class="e-code">S04E00</span>
          <span class="t-overline e-ov">Sign-in expired</span>
        </div>
        <h1 class="t-title-1 t-gap-8">Start your sign-in again.</h1>
        <p class="t-body t-gap-12">
          A sign-in belongs to the browser that started it and lasts a day. We
          can’t find this one, so start a fresh one here. It takes a second.
        </p>
        <div class="e-acts">
          <a class="e-btn w" href={door.restart}>
            <RefreshIcon />
            <span>Sign in again</span>
          </a>
          {/* An app's sheet has no site to go home to: it closes instead */}
          {door.native ? (
            <a class="e-btn" href={door.notNow}>
              <CloseIcon />
              <span>Not now</span>
            </a>
          ) : (
            <a class="e-btn" href={door.home}>
              <HomeIcon />
              <span>Home</span>
            </a>
          )}
        </div>
      </main>
    </Layout>
  );
}

/**
 * There's no authorization to read here, so the pages' client hint alone
 * picks the ways out
 */
export const lostStateResponse = (site: string, clientID: string | undefined) =>
  htmlPage(<LostStatePage door={doorFor(site, clientID)} />, 400);
