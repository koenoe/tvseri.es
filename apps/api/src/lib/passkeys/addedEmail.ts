import type { User } from '@tvseri.es/schemas';
import {
  EMAIL_FONT,
  EMAIL_INK,
  EMAIL_RULED,
  EMAIL_SOFT,
  EMAIL_WORDMARK,
  type Email,
  emailDocument,
  emailLine,
  escapeEmailHtml,
  sendEmail,
} from '@tvseri.es/utils/email';

const SUBJECT = 'A passkey was added to your tvseri.es account';
const HEAD = (name: string) => `A passkey was added to your ${name} account.`;
const NOT_YOU = (name: string) =>
  `Wasn’t you? Remove it in Settings → Passkeys on ${name}.`;

const SOFT_LINE = `font-family:${EMAIL_FONT};font-size:16px;line-height:24px;color:${EMAIL_SOFT}`;

// The member's zone isn't known here: UTC, and it says so. The site's
// date order (month first), on a 24-hour clock
const formatter = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  month: 'short',
  timeZone: 'UTC',
  year: 'numeric',
});

/** "Added Dec 15, 2026 at 14:03 UTC" */
const addedLine = (at: Date) => {
  const parts = Object.fromEntries(
    formatter.formatToParts(at).map(({ type, value }) => [type, value]),
  );
  return `Added ${parts.month} ${parts.day}, ${parts.year} at ${parts.hour}:${parts.minute} UTC`;
};

/**
 * A passkey is a way in, so its owner hears of every one added: which,
 * when, and how to take it away. The name is the member's own: escaped.
 */
export function renderPasskeyAddedEmail({
  at,
  name,
}: Readonly<{ at: Date; name: string }>): Email {
  const added = addedLine(at);
  const lines =
    emailLine(`${EMAIL_RULED};${SOFT_LINE}`, HEAD(EMAIL_WORDMARK)) +
    emailLine(
      `border-left:3px solid ${EMAIL_INK};padding:16px 0 0 22px`,
      `<div style="font-family:${EMAIL_FONT};font-size:24px;line-height:32px;font-weight:700;color:${EMAIL_INK}">${escapeEmailHtml(name)}</div>`,
    ) +
    emailLine(`${EMAIL_RULED};padding-top:4px;${SOFT_LINE}`, added) +
    emailLine(
      `${EMAIL_RULED};padding-top:40px;${SOFT_LINE}`,
      NOT_YOU(EMAIL_WORDMARK),
    );

  return {
    html: emailDocument({
      lines,
      preheader: added,
      title: 'A passkey was added',
    }),
    subject: SUBJECT,
    text: `${HEAD('tvseri.es')}\n\n${name}\n${added}\n\n${NOT_YOU('tvseri.es')}\n`,
  };
}

/**
 * Tells the member a passkey was added. Awaited, so the Lambda doesn't
 * freeze mid-send; a failed send is logged and never fails the add, which
 * is kept by then. An account without an address hears nothing.
 */
export async function tellPasskeyAdded(
  user: Pick<User, 'email' | 'id'>,
  passkey: Readonly<{ at: Date; name: string }>,
): Promise<void> {
  if (!user.email) {
    return;
  }
  try {
    await sendEmail({
      ...renderPasskeyAddedEmail(passkey),
      recipient: user.email,
    });
  } catch (error) {
    console.error(`[passkeys] the added email failed: ${user.id}`, error);
  }
}
