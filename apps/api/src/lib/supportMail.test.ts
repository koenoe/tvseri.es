import { describe, expect, it } from 'vitest';

import { forwardedMessage, isJunk } from './supportMail';

const SUPPORT = 'support@tvseri.es';

const message = (headers: string, body = 'Hello\r\n') =>
  `${headers.split('\n').join('\r\n')}\r\n\r\n${body}`;

const headersOf = (raw: string) => raw.split('\r\n\r\n')[0] ?? '';

describe('forwardedMessage', () => {
  const raw = message(
    [
      'Return-Path: <ana@example.com>',
      'DKIM-Signature: v=1; a=rsa-sha256; d=example.com;',
      '\tb=abc',
      'From: Ana Silva <ana@example.com>',
      'To: support@tvseri.es',
      'Subject: A rude username',
      'Message-ID: <1@example.com>',
      'Sender: ana@example.com',
      'Content-Type: text/plain; charset=UTF-8',
    ].join('\n'),
  );

  it('sends as support, the sender kept in the name and as the reply address', () => {
    const headers = headersOf(forwardedMessage(raw, SUPPORT));
    expect(headers).toContain(
      'From: "Ana Silva via tvseri.es" <support@tvseri.es>',
    );
    expect(headers).toContain('Reply-To: Ana Silva <ana@example.com>');
  });

  // SES refuses a From it can't send as, and our DKIM replaces theirs
  it('drops the headers that belong to the original sending', () => {
    const headers = headersOf(forwardedMessage(raw, SUPPORT));
    for (const name of [
      'Return-Path',
      'DKIM-Signature',
      'Message-ID',
      'Sender',
    ]) {
      expect(headers).not.toMatch(new RegExp(`^${name}:`, 'im'));
    }
    // a folded header goes whole
    expect(headers).not.toContain('b=abc');
  });

  it('keeps the subject, the content type and the body as they were', () => {
    const forwarded = forwardedMessage(raw, SUPPORT);
    expect(forwarded).toContain('Subject: A rude username');
    expect(forwarded).toContain('Content-Type: text/plain; charset=UTF-8');
    expect(forwarded.endsWith('\r\n\r\nHello\r\n')).toBe(true);
  });

  it('keeps a Reply-To the sender set', () => {
    const headers = headersOf(
      forwardedMessage(
        message(
          'From: ana@example.com\nReply-To: help@example.com\nSubject: Hi',
        ),
        SUPPORT,
      ),
    );
    expect(headers).toContain('Reply-To: help@example.com');
    expect(headers.match(/^Reply-To:/gim)).toHaveLength(1);
  });

  it('names a bare address by the address, and escapes quotes in a name', () => {
    expect(
      headersOf(forwardedMessage(message('From: ana@example.com'), SUPPORT)),
    ).toContain('From: "ana@example.com via tvseri.es" <support@tvseri.es>');
    expect(
      headersOf(
        forwardedMessage(
          message('From: "Ana \\"A\\" Silva" <ana@example.com>'),
          SUPPORT,
        ),
      ),
    ).toContain('From: "Ana \\"A\\" Silva via tvseri.es" <support@tvseri.es>');
  });

  // an encoded name can't sit inside quotes (RFC 2047), so it stays a word
  it('keeps an encoded name encoded', () => {
    expect(
      headersOf(
        forwardedMessage(
          message('From: =?UTF-8?B?w4FuYQ==?= <ana@example.com>'),
          SUPPORT,
        ),
      ),
    ).toContain('From: =?UTF-8?B?w4FuYQ==?= via tvseri.es <support@tvseri.es>');
  });

  it('reads a message with bare newlines too', () => {
    const forwarded = forwardedMessage(
      'From: ana@example.com\nSubject: Hi\n\nBody\n',
      SUPPORT,
    );
    expect(forwarded).toContain(
      'From: "ana@example.com via tvseri.es" <support@tvseri.es>',
    );
    expect(forwarded).toContain('Body');
  });
});

describe('isJunk', () => {
  const verdicts = (spam: string, virus: string) => ({
    spamVerdict: { status: spam },
    virusVerdict: { status: virus },
  });

  it('drops what SES marks as spam or a virus', () => {
    expect(isJunk(verdicts('FAIL', 'PASS'))).toBe(true);
    expect(isJunk(verdicts('PASS', 'FAIL'))).toBe(true);
  });

  // an unchecked verdict (GRAY, PROCESSING_FAILED) still reaches the inbox
  it('forwards the rest', () => {
    expect(isJunk(verdicts('PASS', 'PASS'))).toBe(false);
    expect(isJunk(verdicts('GRAY', 'GRAY'))).toBe(false);
  });
});
