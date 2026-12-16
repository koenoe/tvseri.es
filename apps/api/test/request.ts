import app from '@/app';

export const API_KEY = 'test-api-key';

type RequestOptions = Readonly<{
  method?: string;
  /** Signed in as this user id (a fake OpenAuth token) */
  as?: string;
  admin?: boolean;
  /** The client the token was issued to (`website` otherwise) */
  client?: string;
  /** When the session signed in, epoch seconds (just now otherwise); null: none */
  signedInAt?: number | null;
  body?: unknown;
  headers?: Record<string, string>;
  apiKey?: string | null;
}>;

/** Sends a request through the whole Hono app, API key included by default */
export const request = (path: string, options: RequestOptions = {}) => {
  const headers: Record<string, string> = { ...options.headers };
  if (options.apiKey !== null) {
    headers['x-api-key'] = options.apiKey ?? API_KEY;
  }
  if (options.as) {
    const role = options.admin ? 'admin' : 'user';
    const signedIn =
      options.signedInAt === undefined
        ? ''
        : `:${options.signedInAt ?? 'none'}`;
    headers.authorization =
      options.client || signedIn
        ? `Bearer test-token:${options.as}:${role}:${options.client ?? 'website'}${signedIn}`
        : `Bearer test-token:${options.as}${options.admin ? ':admin' : ''}`;
  }
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
  }
  return app.request(path, {
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    headers,
    method: options.method ?? 'GET',
  });
};
