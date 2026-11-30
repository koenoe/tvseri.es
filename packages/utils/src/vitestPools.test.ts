import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { ownProcessFiles, vitestPools } from './vitestPools';

const INCLUDE = ['src/**/*.test.ts'];

const tree = (files: Readonly<Record<string, string>>) => {
  const root = mkdtempSync(path.join(tmpdir(), 'vitest-pools-'));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  }
  return root;
};

describe('ownProcessFiles', () => {
  it('keeps the files that change the process, and the listed ones', () => {
    const root = tree({
      'src/a.test.ts': "vi.stubEnv('TZ', 'UTC');",
      'src/b.test.ts': 'expect(1).toBe(1);',
      'src/c.test.ts': "process.env.TZ = 'UTC';",
      'src/d.test.ts': "process.on('exit', () => {});",
      'src/e.test.ts': 'expect(2).toBe(2);',
      'src/f.ts': "vi.stubEnv('TZ', 'UTC');",
    });

    expect(ownProcessFiles(root, INCLUDE, ['src/e.test.ts'])).toEqual([
      'src/a.test.ts',
      'src/c.test.ts',
      'src/d.test.ts',
      'src/e.test.ts',
    ]);
  });

  it('refuses a listed file that is not a test file', () => {
    const root = tree({ 'src/a.test.ts': '' });

    expect(() => ownProcessFiles(root, INCLUDE, ['src/gone.test.ts'])).toThrow(
      'src/gone.test.ts',
    );
  });
});

describe('vitestPools', () => {
  it('runs every file once: the vm pool skips exactly the own-process files', () => {
    const root = tree({
      'src/(site)/[id]/a.test.ts': "vi.stubEnv('TZ', 'UTC');",
      'src/b.test.ts': '',
    });

    const [vm, own] = vitestPools(root, INCLUDE);

    expect(vm?.test).toMatchObject({ include: INCLUDE, pool: 'vmForks' });
    expect(vm?.test?.exclude).toContain('src/\\(site\\)/\\[id\\]/a.test.ts');
    expect(vm?.test?.exclude).toContain('**/node_modules/**');
    expect(own?.test?.include).toEqual(['src/\\(site\\)/\\[id\\]/a.test.ts']);
    expect(own?.test?.pool).toBeUndefined();
  });

  it('has no own-process project without such files (an empty include means all)', () => {
    const root = tree({ 'src/b.test.ts': '' });

    expect(vitestPools(root, INCLUDE)).toHaveLength(1);
  });
});
