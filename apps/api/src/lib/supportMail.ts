/**
 * Mail to support@tvseri.es, forwarded to the owner's inbox
 * (`lambdas/supportForward.ts`, infra/supportMail.ts). SES sends only as
 * our own domain, so the forward is from support, named after the sender,
 * with the sender as the reply address; the body and the rest of the
 * headers go as they came.
 */

/** Headers of the original sending: SES refuses them, or signs anew */
const DROPPED = new Set([
  'dkim-signature',
  'message-id',
  'return-path',
  'sender',
]);

type Header = Readonly<{ name: string; text: string }>;

/** Each header whole, its folded lines included */
const headersOf = (block: string): Header[] =>
  block
    .split('\r\n')
    .reduce<string[]>((headers, line) => {
      if (/^[ \t]/.test(line) && headers.length > 0) {
        headers[headers.length - 1] += `\r\n${line}`;
      } else {
        headers.push(line);
      }
      return headers;
    }, [])
    .map((text) => ({
      name: text.slice(0, text.indexOf(':')).toLowerCase(),
      text,
    }));

const headerValue = (header: Header) =>
  header.text
    .slice(header.text.indexOf(':') + 1)
    .replace(/\r\n[ \t]+/g, ' ')
    .trim();

/** "Ana Silva via tvseri.es": the sender's name, or their address without one */
const fromName = (from: string) => {
  const name = from
    .replace(/<[^>]*>/, '')
    .trim()
    .replace(/^"(.*)"$/, '$1');
  const shown = `${name || from.replace(/[<>]/g, '').trim()} via tvseri.es`;
  // an encoded word can't sit inside quotes (RFC 2047)
  return shown.includes('=?')
    ? shown
    : `"${shown.replace(/\\?(["\\])/g, (_, char: string) => `\\${char}`)}"`;
};

/** The raw message to send on: from support, replies to the sender */
export const forwardedMessage = (raw: string, support: string) => {
  const crlf = raw.includes('\r\n') ? raw : raw.replace(/\n/g, '\r\n');
  const end = crlf.indexOf('\r\n\r\n');
  const block = end === -1 ? crlf : crlf.slice(0, end);
  const body = end === -1 ? '' : crlf.slice(end);
  const headers = headersOf(block);
  const from = headers.find((header) => header.name === 'from');
  const sender = from ? headerValue(from) : support;
  const hasReplyTo = headers.some((header) => header.name === 'reply-to');
  const kept = headers
    .filter((header) => !DROPPED.has(header.name) && header.name !== 'from')
    .map((header) => header.text);
  return [
    `From: ${fromName(sender)} <${support}>`,
    ...(hasReplyTo ? [] : [`Reply-To: ${sender}`]),
    ...kept,
  ]
    .join('\r\n')
    .concat(body);
};

type Verdict = Readonly<{ status: string }>;

/** What SES's own checks call spam or a virus never reaches the inbox */
export const isJunk = (
  receipt: Readonly<{ spamVerdict: Verdict; virusVerdict: Verdict }>,
) =>
  receipt.spamVerdict.status === 'FAIL' ||
  receipt.virusVerdict.status === 'FAIL';
