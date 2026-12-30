// Makes sure a push to main gets its TestFlight build. Xcode Cloud listens
// for pushes itself, but now and then it never starts one (three times on 20
// and 21 Dec 2026, with the right branch and files): it gets two minutes, then
// this starts the build through App Store Connect's API. A late start of its
// own is harmless: it builds the same commit again.
import { execFileSync } from 'node:child_process';
import { sign } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const API = 'https://api.appstoreconnect.apple.com';
/** The Default workflow; its id is in its App Store Connect address. */
const WORKFLOW = 'DBE8FA37-C1F8-43DE-BCB9-4C7B2AEFC922';

const base64url = (value) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

export function token({ issuerId, keyId, privateKey }, now = Date.now()) {
  const seconds = Math.floor(now / 1000);
  const head = base64url({ alg: 'ES256', kid: keyId, typ: 'JWT' });
  const claims = base64url({
    aud: 'appstoreconnect-v1',
    exp: seconds + 600,
    iat: seconds,
    iss: issuerId,
  });
  const signature = sign('sha256', Buffer.from(`${head}.${claims}`), {
    dsaEncoding: 'ieee-p1363',
    key: privateKey,
  }).toString('base64url');
  return `${head}.${claims}.${signature}`;
}

/**
 * @returns `apple` when Xcode Cloud started `sha` itself, `started` when this
 * did, `superseded` when main has moved on: the newer push has its own run.
 */
export async function ensureBuild({
  call,
  head,
  patience = 120_000,
  pause = 15_000,
  sha,
  wait = sleep,
}) {
  const has = async () => {
    const { data } = await call(
      `/v1/ciWorkflows/${WORKFLOW}/buildRuns?sort=-number&limit=20`,
    );
    return data.some((run) => run.attributes.sourceCommit?.commitSha === sha);
  };

  for (let waited = 0; ; waited += pause) {
    if (await has()) return 'apple';
    if (waited >= patience) break;
    await wait(pause);
  }

  // The API builds a branch, not a commit: started late, it would build the
  // newer push again
  if ((await head()) !== sha) return 'superseded';
  const { data: repository } = await call(
    `/v1/ciWorkflows/${WORKFLOW}/repository`,
  );
  let next = `/v1/scmRepositories/${repository.id}/gitReferences?limit=200`;
  let main;
  while (next && !main) {
    const page = await call(next);
    main = page.data.find(
      ({ attributes }) =>
        attributes.canonicalName === 'refs/heads/main' && !attributes.isDeleted,
    );
    next = page.links?.next;
  }
  if (!main) throw new Error("App Store Connect doesn't know the branch main");

  const { data: run } = await call('/v1/ciBuildRuns', {
    data: {
      relationships: {
        sourceBranchOrTag: { data: { id: main.id, type: 'scmGitReferences' } },
        workflow: { data: { id: WORKFLOW, type: 'ciWorkflows' } },
      },
      type: 'ciBuildRuns',
    },
  });
  const built = run.attributes?.sourceCommit?.commitSha;
  return built && built !== sha ? 'superseded' : 'started';
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { ASC_ISSUER_ID, ASC_KEY_ID, ASC_PRIVATE_KEY, GITHUB_SHA } =
    process.env;
  const key = {
    issuerId: ASC_ISSUER_ID,
    keyId: ASC_KEY_ID,
    privateKey: ASC_PRIVATE_KEY,
  };
  const call = async (path, body) => {
    const response = await fetch(new URL(path, API), {
      body: body && JSON.stringify(body),
      headers: {
        Authorization: `Bearer ${token(key)}`,
        'Content-Type': 'application/json',
      },
      method: body ? 'POST' : 'GET',
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      const { errors } = await response.json().catch(() => ({}));
      throw new Error(
        `App Store Connect answered ${response.status}: ${errors?.[0]?.detail ?? 'no reason given'}`,
      );
    }
    return response.json();
  };
  const head = async () =>
    execFileSync('git', ['ls-remote', 'origin', 'refs/heads/main'], {
      encoding: 'utf8',
      timeout: 20_000,
    }).split('\t')[0];
  const outcome = await ensureBuild({ call, head, sha: GITHUB_SHA });
  console.log(`::notice::TestFlight build: ${outcome}`);
}
