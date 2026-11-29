import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Context } from './context.ts';
import { writeJsonAtomic } from './fsx.ts';
import { type HeavyRecord, heavyDir, pruneStale } from './heavy.ts';
import { stopGroup } from './proc.ts';
import { entryPath, type ServerEntry } from './registry.ts';
import { gcServers, liveness } from './serve.ts';

// `ps` timing out on a loaded machine: exit code 1, nothing on stdout
vi.mock('./exec.ts', () => ({
  exec: () => ({ code: 1, stderr: '', stdout: '' }),
  git: () => undefined,
}));

const owner = { lstart: 'Thu Nov 12 10:00:00 2026', pid: 4242 };

let shared: string;
beforeEach(() => {
  shared = mkdtempSync(join(tmpdir(), 'agents-liveness-'));
});
afterEach(() => {
  rmSync(shared, { force: true, recursive: true });
  vi.restoreAllMocks();
});

describe('when ps fails', () => {
  it('keeps every heavy lock', () => {
    const slots = join(heavyDir(shared), 'slots');
    mkdirSync(slots, { recursive: true });
    const lock = join(slots, 'slot-0.json');
    const record: HeavyRecord = {
      ...owner,
      branch: 'b',
      command: 'next build',
      heartbeatAt: '2026-11-12T10:00:00.000Z',
      id: 'job',
      queuedAt: '2026-11-12T10:00:00.000Z',
      stream: 'show',
      worktreeName: 'w',
    };
    writeJsonAtomic(lock, record);
    expect(pruneStale(heavyDir(shared), liveness())).toEqual([]);
    expect(existsSync(lock)).toBe(true);
  });

  it('keeps every server entry', () => {
    const entry: ServerEntry = {
      branch: 'b',
      claim: owner,
      command: 'next dev',
      mode: 'plain',
      name: 'web',
      port: 3110,
      ports: [3110],
      procs: [
        { ...owner, command: 'next dev', log: '/l', port: 3110, role: 'web' },
      ],
      startedAt: '2026-11-12T10:00:00.000Z',
      stream: 'show',
      url: 'http://localhost:3110',
      worktree: '/w',
      worktreeName: 'w',
    };
    writeJsonAtomic(entryPath(shared, 3110), entry);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    expect(gcServers({ shared } as Context)).toBe(0);
    expect(existsSync(entryPath(shared, 3110))).toBe(true);
  });

  it('signals nothing when stopping a server', async () => {
    const kill = vi.spyOn(process, 'kill').mockImplementation(() => true);
    expect(await stopGroup(owner, 0)).toBe('unknown');
    expect(kill).not.toHaveBeenCalled();
  });
});
