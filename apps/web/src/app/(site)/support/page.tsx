import type { Metadata } from 'next';
import Link from 'next/link';

import {
  codeGlyph,
  flagGlyph,
  inboxGlyph,
  userGlyph,
} from '@/components/ui/icon/glyphs';
import ProsePage from '@/components/ui/page/ProsePage';
import ProseSection from '@/components/ui/page/ProseSection';
import { ISSUES_URL, SUPPORT_EMAIL } from '@/lib/contact';

export const metadata: Metadata = {
  description:
    'How to reach tvseri.es: questions, reporting a profile, and help with your account.',
  title: 'Support',
};

const MAIL = `mailto:${SUPPORT_EMAIL}`;

/**
 * Where to reach us, for members and for the App Store's Support URL. Also
 * how to report a profile: members write only a username and a display
 * name, so an email is the report.
 */
export default function SupportPage() {
  return (
    <ProsePage
      lede="Questions, a profile to report, or help with your account."
      testId="route-support"
      title="Support"
    >
      <ProseSection icon={inboxGlyph} id="contact" title="Get in touch">
        <p>
          Email <a href={MAIL}>{SUPPORT_EMAIL}</a>. We reply within two working
          days.
        </p>
      </ProseSection>

      <ProseSection icon={flagGlyph} id="report" title="Report a profile">
        <p>
          Members write only a username and a display name; the rest of a
          profile is what they watch. If one is offensive, email us the
          profile’s address (tvseri.es/u/…).
        </p>
        <p>
          We look within 24 hours and remove anything offensive, and the account
          behind it if need be.
        </p>
      </ProseSection>

      <ProseSection icon={userGlyph} id="account" title="Your account">
        <p>
          Download or delete everything in{' '}
          <Link href="/settings/data">Settings › Your data</Link>, on the site
          or in the iPhone app. What we keep is on{' '}
          <Link href="/privacy">Privacy</Link>.
        </p>
      </ProseSection>

      <ProseSection icon={codeGlyph} id="issues" title="Bugs and ideas">
        <p>
          Open an issue on{' '}
          <a href={ISSUES_URL} rel="noopener noreferrer" target="_blank">
            the project’s GitHub repository
          </a>
          .
        </p>
      </ProseSection>
    </ProsePage>
  );
}
