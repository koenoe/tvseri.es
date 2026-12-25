import { answer, loadRoutes } from './dispatch.ts';

/**
 * The stub API (`e2e/stub-api`) in-process, as `fetch`: an app handler's
 * test runs the handler, its loaders and the API client for real against
 * the e2e suite's data, so its contract fixture is a real answer. Pass it
 * to `vi.stubGlobal('fetch', …)` with `API_URL` and `API_KEY` set.
 */
export async function stubApiFetch(): Promise<typeof fetch> {
  const routes = await loadRoutes();
  return async (input, init) => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    const result = await answer(routes, {
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      headers: { authorization: headers.get('authorization') ?? undefined },
      method: init?.method ?? 'GET',
      path: url.pathname,
      query: url.searchParams,
    });
    // No body may ride with a 204: `Response.json` throws on one
    if (result?.status === 204) {
      return new Response(null, { headers: result.headers, status: 204 });
    }
    return result
      ? Response.json(result.body ?? null, {
          headers: result.headers,
          status: result.status ?? 200,
        })
      : Response.json({ message: 'Not Found' }, { status: 404 });
  };
}

/**
 * A Bearer token the stub reads as the viewer `id`: it decodes the
 * payload's `properties.id` and nothing else (the auth server's verify is
 * the test's own fake)
 */
export const stubToken = (id: string): string =>
  `stub.${Buffer.from(JSON.stringify({ properties: { id } })).toString('base64url')}.stub`;
