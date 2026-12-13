/**
 * Apple posts the website's sign-in back (`form_post`) with the identity
 * token, the authorization code and, the first time only, the person's name
 * (`user`). OpenAuth's OIDC provider reads the form and passes on only the
 * checked token, so the app reads the code and the name before it and hands
 * them to `success` in this header: always removed from what a caller sent,
 * set only on the callback.
 */
const APPLE_FORM_HEADER = 'x-tvs-apple-form';

export const APPLE_CALLBACK_PATH = '/apple/callback';

type AppleForm = Readonly<{ code?: string; name?: string }>;

const text = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

/** `{ "name": { "firstName", "lastName" }, "email" }`, as Apple sends it */
const nameOf = (user: string | undefined): string | undefined => {
  if (!user) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(user);
    const name =
      typeof parsed === 'object' && parsed !== null && 'name' in parsed
        ? parsed.name
        : undefined;
    if (typeof name !== 'object' || name === null) {
      return undefined;
    }
    const parts = [
      'firstName' in name ? text(name.firstName) : undefined,
      'lastName' in name ? text(name.lastName) : undefined,
    ].filter(Boolean);
    return parts.length ? parts.join(' ').slice(0, 100) : undefined;
  } catch {
    return undefined;
  }
};

/** The request with only our own Apple form header, if any */
export async function withAppleForm(req: Request): Promise<Request> {
  const headers = new Headers(req.headers);
  headers.delete(APPLE_FORM_HEADER);
  const url = new URL(req.url);
  if (req.method === 'POST' && url.pathname === APPLE_CALLBACK_PATH) {
    const form = await req
      .clone()
      .formData()
      .catch(() => undefined);
    const code = form?.get('code');
    const user = form?.get('user');
    const value: AppleForm = {
      code: typeof code === 'string' ? code : undefined,
      name: nameOf(typeof user === 'string' ? user : undefined),
    };
    // Header values are Latin-1: a name in any script goes as base64url
    headers.set(
      APPLE_FORM_HEADER,
      Buffer.from(JSON.stringify(value)).toString('base64url'),
    );
  }
  return new Request(req, { headers });
}

/** What `withAppleForm` read from Apple's post */
export function readAppleForm(req: Request): AppleForm {
  const raw = req.headers.get(APPLE_FORM_HEADER);
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf8'),
    );
    if (typeof parsed !== 'object' || parsed === null) {
      return {};
    }
    return {
      code: 'code' in parsed ? text(parsed.code) : undefined,
      name: 'name' in parsed ? text(parsed.name) : undefined,
    };
  } catch {
    return {};
  }
}
