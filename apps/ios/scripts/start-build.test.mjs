import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { test } from 'node:test';
import { ensureBuild, token } from './start-build.mjs';

const runFor = (sha) => ({ attributes: { sourceCommit: { commitSha: sha } } });

function connect({ head = 'new', runs }) {
  const posted = [];
  let asked = 0;
  const call = async (path, body) => {
    if (body) {
      posted.push(body.data.relationships.sourceBranchOrTag.data.id);
      return { data: runFor(head) };
    }
    if (path.includes('/buildRuns')) return { data: runs(asked++).map(runFor) };
    if (path.endsWith('/repository')) return { data: { id: 'repo' } };
    if (path.includes('cursor')) {
      const attributes = { canonicalName: 'refs/heads/main', isDeleted: false };
      return { data: [{ attributes, id: 'main-ref' }] };
    }
    const attributes = { canonicalName: 'refs/heads/other', isDeleted: false };
    return {
      data: [{ attributes, id: 'other-ref' }],
      links: { next: 'https://api/v1/refs?cursor=2' },
    };
  };
  return { call, posted };
}
const wait = async () => {};

test('leaves a push alone that Xcode Cloud picked up, however late in the wait', async () => {
  const { call, posted } = connect({
    runs: (asked) => (asked < 8 ? ['old'] : ['new', 'old']),
  });
  assert.equal(await ensureBuild({ call, sha: 'new', wait }), 'apple');
  assert.deepEqual(posted, []);
});

test('starts main once when Xcode Cloud never does', async () => {
  const { call, posted } = connect({ runs: () => ['old'] });
  assert.equal(await ensureBuild({ call, sha: 'new', wait }), 'started');
  assert.deepEqual(posted, ['main-ref']);
});

test('says so when main moved on meanwhile', async () => {
  const { call } = connect({ head: 'newer', runs: () => ['old'] });
  assert.equal(await ensureBuild({ call, sha: 'new', wait }), 'superseded');
});

test('signs a token App Store Connect can verify', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  const pem = privateKey.export({ format: 'pem', type: 'pkcs8' });
  const [head, claims, signature] = token({
    issuerId: 'issuer',
    keyId: 'key',
    privateKey: pem,
  }).split('.');
  const { aud, exp, iat } = JSON.parse(Buffer.from(claims, 'base64url'));
  assert.equal(aud, 'appstoreconnect-v1');
  assert.ok(exp - iat <= 1200);
  assert.ok(
    verify(
      'sha256',
      Buffer.from(`${head}.${claims}`),
      { dsaEncoding: 'ieee-p1363', key: publicKey },
      Buffer.from(signature, 'base64url'),
    ),
  );
});
