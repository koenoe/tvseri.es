type Probe = Readonly<{
  apiKey: string;
  apiUrl: string;
  /** Seams for the tests; the platform's otherwise */
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
  log?: (line: string) => void;
  sleep?: (ms: number) => Promise<void>;
}>;

const TRIES = 60;
const PAUSE_MS = 5000;

/**
 * Waits until the API answers with this deploy's key: a new stage's domain
 * and routes are created in the same deploy, and a replaced key reaches the
 * edge minutes after it changes. An unknown username is the API's 404; the
 * edge refusing the key is a 401, so that (or no answer) keeps waiting, up
 * to 5 minutes. Asynchronous on purpose: it runs inside a Pulumi apply,
 * and a blocking wait (execSync) froze the deploy program, so a new
 * stage's API, the very thing it waits for, was never created.
 */
export async function waitForApiKey({
  apiKey,
  apiUrl,
  fetch = globalThis.fetch,
  log = console.log,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}: Probe): Promise<void> {
  log('|  Waiting for the API to accept the key...');
  let last = 'none';
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      const response = await fetch(`${apiUrl}/user/by-username/deploy-probe`, {
        headers: { 'x-api-key': apiKey },
        signal: AbortSignal.timeout(PAUSE_MS * 2),
      });
      if (response.status === 404) {
        return;
      }
      last = String(response.status);
    } catch {
      // No answer yet (DNS, TLS, a timeout), as curl's 000
      last = '000';
    }
    if (attempt < TRIES) {
      await sleep(PAUSE_MS);
    }
  }
  const message = `API not accepting the key after 5 minutes (last: ${last})`;
  log(message);
  throw new Error(message);
}
