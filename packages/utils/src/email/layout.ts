/**
 * Our emails' one look (the sign-in code, a passkey added): nothing to
 * click, no image, nothing hosted. Built for mail clients: tables, inline
 * styles, system fonts, and one small `<style>` for Apple's data detectors
 * and the phone sizes. Nothing a client could turn into a link: the
 * wordmark's dot sits behind a zero-width non-joiner, and
 * `format-detection` is off.
 */

export const EMAIL_FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const GROUND = '#1c2223';
export const EMAIL_INK = '#ffffff';
export const EMAIL_SOFT = '#c4c8c9';
const QUIET_INK = '#8d9394';
const RULE = '#5b6364';

/**
 * Our name inside a line of HTML: Gmail and iOS link a domain in a text
 * node; the joiner in its own span breaks the match without showing.
 */
export const EMAIL_WORDMARK =
  'tvseri<span style="font:inherit;color:inherit">&zwnj;.</span>es';

// Fills the inbox preview after the preheader, so it doesn't run on into
// the body text.
const PREVIEW_FILLER = '&#847;&zwnj;&nbsp;'.repeat(40);

const DETECTORS =
  'a[x-apple-data-detectors],.x-gmail-data-detectors,.x-gmail-data-detectors *{color:inherit!important;text-decoration:none!important;font:inherit!important;border:0!important}';

const table = (inner: string, style = '', attributes = '') =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"${attributes} style="border-collapse:collapse;${style}">${inner}</table>`;

const row = (style: string, content: string, attributes = '') =>
  `<tr><td align="left"${attributes} style="${style}">${content}</td></tr>`;

/** Left of the rule, as every line of the message is */
export const EMAIL_RULED = `border-left:1px solid ${RULE};padding:0 0 0 24px`;
const SPACER = `${EMAIL_RULED};height:24px;font-size:0;line-height:0`;

/** One line of the message, beside the rule */
export const emailLine = (style: string, content: string) =>
  row(style, content);

/** The quiet last line ("Didn’t ask for it? Ignore this email.") */
export const emailQuietLine = (content: string) =>
  row(
    `${EMAIL_RULED};padding-top:40px;font-family:${EMAIL_FONT};font-size:13px;line-height:20px;color:${QUIET_INK}`,
    content,
  );

const ESCAPES: Readonly<Record<string, string>> = {
  "'": '&#39;',
  '"': '&quot;',
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
};

/** Text someone else wrote (a passkey's name), safe inside the HTML */
export const escapeEmailHtml = (text: string): string =>
  text.replace(/["&'<>]/g, (character) => ESCAPES[character] ?? character);

export type Email = Readonly<{
  html: string;
  subject: string;
  text: string;
}>;

/**
 * The whole document: the wordmark, then `lines` (`emailLine`,
 * `emailQuietLine`) beside the rule. `preheader` is the inbox preview;
 * `phoneCss` adds rules for the phone sizes.
 */
export function emailDocument({
  lines,
  phoneCss = '',
  preheader,
  title,
}: Readonly<{
  lines: string;
  phoneCss?: string;
  preheader: string;
  title: string;
}>): string {
  const ruled = table(row(SPACER, '&nbsp;') + lines + row(SPACER, '&nbsp;'));
  const column = table(
    row(
      'padding:0 0 32px 0',
      `<span style="font-family:${EMAIL_FONT};font-size:18px;line-height:24px;font-weight:800;letter-spacing:-.01em;color:${EMAIL_INK}">${EMAIL_WORDMARK}</span>`,
    ) + row('', ruled),
    'max-width:480px',
  );
  const body = table(
    `<tr><td align="center" class="em-pad" style="padding:56px 24px 64px">${column}</td></tr>`,
    `background:${GROUND}`,
    ` bgcolor="${GROUND}"`,
  );
  const phone = `@media (max-width:480px){.em-pad{padding:40px 20px 48px!important}${phoneCss}}`;

  return `<!doctype html>
<html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no"><meta name="x-apple-disable-message-reformatting"><title>${title}</title><style>${DETECTORS}${phone}</style></head><body style="margin:0;padding:0;-webkit-text-size-adjust:100%;background:${GROUND}"><div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${preheader}${PREVIEW_FILLER}</div>${body}</body></html>
`;
}
