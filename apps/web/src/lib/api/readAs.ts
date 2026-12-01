import * as v from 'valibot';

/**
 * A JSON answer from one of the site's own routes, checked against `schema`
 * (the browser can't take a body on trust: a route may be older or newer
 * than this page, and a bot challenge answers with HTML); null for anything
 * else: no answer (offline), a failed one, or one off the schema.
 */
export async function readAs<S extends v.GenericSchema>(
  request: Promise<Response>,
  schema: S,
): Promise<v.InferOutput<S> | null> {
  const response = await request.catch(() => null);
  if (!response?.ok) {
    return null;
  }
  const parsed = v.safeParse(schema, await response.json().catch(() => null));
  return parsed.success ? parsed.output : null;
}
