import type { Metadata } from 'next';
import Link from 'next/link';

import {
  downloadGlyph,
  extensionGlyph,
  globeGlyph,
  helpGlyph,
  inboxGlyph,
  lockGlyph,
  phoneGlyph,
  statsGlyph,
  usersGlyph,
} from '@/components/ui/icon/glyphs';
import ProsePage from '@/components/ui/page/ProsePage';
import ProseSection from '@/components/ui/page/ProseSection';
import { ISSUES_URL, SUPPORT_EMAIL } from '@/lib/contact';
import { SYNCED_SERVICES_IN_PROSE } from '@/lib/watchSource/inProse';

export const metadata: Metadata = {
  description:
    'What tvseri.es keeps about you, where it lives, and how to download or delete it.',
  title: 'Privacy',
};

/**
 * The privacy page, written from what the code does. No data, no viewer: the
 * whole page is the static shell.
 */
export default function PrivacyPage() {
  return (
    <ProsePage
      lede="What we keep about you, where it lives, and how to download or delete it."
      testId="route-privacy"
      title="Privacy"
    >
      <ProseSection icon={inboxGlyph} id="stored" title="What we store">
        <ul>
          <li>Your email address, and your name if you use Apple or Google.</li>
          <li>Your username, and the country you first signed in from.</li>
          <li>Episodes you watch or skip, with dates.</li>
          <li>Your watchlist, favourites and who you follow.</li>
          <li>Per-series choices, like hiding one from In progress.</li>
          <li>Your streaming services.</li>
          <li>
            Passkeys you add: each one’s public key, the name of the device it
            was added on, and when it was added and last used. The private key
            never leaves your device.
          </li>
          <li>
            With Apple: Apple’s ID for you, and the sign-in key Apple gave us,
            encrypted (AES-256-GCM, with a key held in AWS KMS), so deleting
            your account also disconnects it from your Apple Account.
          </li>
          <li>
            With Plex: a private webhook address, the plays it reports, and its
            account names (to pick whose plays count).
          </li>
          <li>
            With an import: only the episodes your browser matches in the file,
            plus a note to undo it.
          </li>
          <li>
            With a connected streaming service: its session, encrypted
            (AES-256-GCM, with a key held in AWS KMS), your browser’s user
            agent, the profile it reads, entries the sync couldn’t match, and
            recent episodes left unfinished there.
          </li>
        </ul>
        <p>
          Other signed-in people see your profile: what you watch, your lists
          and favourites. Signed out, only your yearly Stats show.
        </p>
      </ProseSection>

      <ProseSection
        icon={lockGlyph}
        id="cookies"
        title="Cookies and this browser"
      >
        <ul>
          <li>
            Signing in sets two one-year cookies: your session (hidden from
            scripts) and your username (for the header).
          </li>
          <li>A 10-minute cookie protects the sign-in.</li>
          <li>A 10-minute cookie says welcome once to new accounts.</li>
          <li>
            Your browser keeps recent searches, your region and placeholder
            hints (like which series you track), never sent to us.
          </li>
        </ul>
        <p>No ads, no tracking cookies.</p>
      </ProseSection>

      <ProseSection icon={phoneGlyph} id="iphone" title="The iPhone app">
        <ul>
          <li>
            Signing in opens the tvseri.es sign-in page in a private Safari
            sheet. The app keeps your session in the iPhone’s Keychain.
          </li>
          <li>
            To keep scripts out, each install proves it is the real app with
            Apple’s App Attest. We keep a key for the install, not linked to
            your account, and drop it after 400 days unused.
          </li>
          <li>
            To connect a streaming service, you sign in on its own page in the
            app. When you press Done, the app sends us that service’s session
            once, over HTTPS: its cookies. Never your password, and nothing of
            the sign-in stays on your iPhone. The sync reads your watch history
            there and marks the episodes you finished; Disconnect deletes the
            session at once.
          </li>
          <li>
            If you turn on notifications, we keep the address Apple gives your
            iPhone for them and its time zone with your account, and Apple
            delivers each message. Sign out, or turn them off in iOS, and we
            stop using it.
          </li>
          <li>
            Crash and speed reports stay on your iPhone. The app has no
            analytics of its own.
          </li>
        </ul>
        <p>No ads, no tracking.</p>
      </ProseSection>

      <ProseSection
        icon={extensionGlyph}
        id="extension"
        title="The Chrome extension"
      >
        <ul>
          <li>
            It acts only when you press Connect (or Sync now on Disney+) in{' '}
            <Link href="/settings/connected-apps">
              Settings › Connected apps
            </Link>{' '}
            and confirm in its popup (Disney+ skips that once this browser
            connected it before).
          </li>
          <li>
            It then sends us that service’s session once, over HTTPS: its
            cookies and your browser’s user agent (Netflix, Prime Video, HBO
            Max, Paramount+, Apple TV+, BBC iPlayer). Never your password. For
            HBO Max we keep only the token those cookies give us.
          </li>
          <li>
            Disney+ keeps its session in its own site storage, so the extension
            gets a token from a disneyplus.com tab it opens in the background
            and closes again. That token lasts a few hours, and we delete it
            after the sync or when it runs out. With it go the open profile,
            your Disney+ country and whether it’s a kids profile.
          </li>
          <li>
            Only the sync can read what we keep. It reads your watch history
            there and marks the episodes you finished. It never plays, changes
            or buys anything.
          </li>
          <li>
            To show what’s connected, it asks tvseri.es which services you’ve
            connected (when installed, when the browser starts, and when its
            popup or a tvseri.es page asks) and keeps that answer, each
            service’s last result and which tvseri.es account it connected in
            this browser. It doesn’t read your browsing, and runs nothing on a
            page but the Disney+ step above.
          </li>
        </ul>
        <p>
          Disconnect deletes what we stored at once. Your synced episodes stay,
          and so does where the sync got to.
        </p>
      </ProseSection>

      <ProseSection icon={statsGlyph} id="measuring" title="Measuring speed">
        <p>
          One in four page loads reports its speed: page address, device type,
          user agent and country. No cookie, no account.
        </p>
        <p>
          The server logs requests from the site and the iPhone app (address,
          searches included, status, timing, country and the app’s version) to
          spot slow or broken pages. It notes whether you were signed in, never
          who. Both go after 7 days; daily totals after 30.
        </p>
      </ProseSection>

      <ProseSection icon={globeGlyph} id="where" title="Where it lives">
        <p>
          Your account and marks are stored with Amazon Web Services in London.
          The site runs on Vercel.
        </p>
      </ProseSection>

      <ProseSection
        icon={usersGlyph}
        id="others"
        title="Who else sees something"
      >
        <ul>
          <li>Apple or Google, if you sign in with one of them.</li>
          <li>
            Amazon’s email service, which gets your email address to send
            sign-in codes.
          </li>
          <li>
            TMDB, for series data. It sees your IP address when your browser
            loads its images. We send it nothing about you.
          </li>
          <li>OMDb, for IMDb ratings. We ask about series, never you.</li>
          <li>Plex, if connected: it sends us your plays.</li>
          <li>
            {SYNCED_SERVICES_IN_PROSE}, if connected: our sync reads your watch
            history there, signed in as you.
          </li>
        </ul>
      </ProseSection>

      <ProseSection
        icon={downloadGlyph}
        id="your-data"
        title="Take it or delete it"
      >
        <p>
          In <Link href="/settings/data">Settings › Your data</Link> you can
          download your watch history (CSV) or everything (JSON).
        </p>
        <p>
          Deleting your account there removes your marks, lists, follows,
          settings, Plex link and streaming sessions, disconnects Sign in with
          Apple, then removes the account.
        </p>
      </ProseSection>

      <ProseSection icon={helpGlyph} id="questions" title="Questions">
        <p>
          Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>, or open
          an issue on{' '}
          <a href={ISSUES_URL} rel="noopener noreferrer" target="_blank">
            the project’s GitHub repository
          </a>
          . More on <Link href="/support">Support</Link>.
        </p>
      </ProseSection>
    </ProsePage>
  );
}
