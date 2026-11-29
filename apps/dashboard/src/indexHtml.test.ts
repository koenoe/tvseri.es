import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The deployed CSP's script-src 'self' (infra/dashboardCsp.ts) blocks inline
// scripts, and `sst dev` serves no CSP, so only a deploy would show one
describe('index.html', () => {
  it('has no inline script', () => {
    const html = readFileSync(
      new URL('../index.html', import.meta.url),
      'utf8',
    );
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    expect(scripts.filter((tag) => !/\ssrc=/.test(tag))).toEqual([]);
  });
});
