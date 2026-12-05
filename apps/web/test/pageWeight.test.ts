import { describe, expect, it } from 'vitest';

import {
  checkWeights,
  firstLoadJs,
  updateWeights,
} from '../e2e/helpers/pageWeight.ts';

const BUDGET = {
  documents: { 'html / signed out': 40_000 },
  firstLoadJs: { '/': 300_000, '/discover': 250_000 },
};

describe('firstLoadJs', () => {
  it('sums the gzip of each route’s first-load scripts, not its styles', () => {
    const sizes: Record<string, number> = {
      'a.js': 100,
      'b.js': 50,
      'c.css': 999,
    };
    const stats = [
      { firstLoadChunkPaths: ['a.js', 'b.js', 'c.css'], route: '/' },
      { firstLoadChunkPaths: ['a.js'], route: '/discover' },
    ];
    expect(firstLoadJs(stats, (path) => sizes[path] ?? 0)).toEqual({
      '/': 150,
      '/discover': 100,
    });
  });
});

describe('checkWeights', () => {
  it('passes a page within its tolerance either way', () => {
    const measured = {
      documents: { 'html / signed out': 40_900 },
      firstLoadJs: { '/': 300_900, '/discover': 249_100 },
    };
    expect(checkWeights(BUDGET, measured)).toEqual({ ok: true });
  });

  it('fails a route whose first-load JS grew past 1 kB, and says how to accept it', () => {
    const measured = {
      ...BUDGET,
      firstLoadJs: { ...BUDGET.firstLoadJs, '/': 301_001 },
    };
    const verdict = checkWeights(BUDGET, measured);
    expect(verdict.ok).toBe(false);
    expect(verdict.ok ? '' : verdict.report).toContain(
      'firstLoadJs /: 300000 → 301001 (+1001 B gzip) grew',
    );
    expect(verdict.ok ? '' : verdict.report).toContain('PAGE_WEIGHT_UPDATE=1');
  });

  it('gives a document 3% (at least 1 kB): its words move with the stub’s dates', () => {
    const within = {
      ...BUDGET,
      documents: { 'html / signed out': 41_200 },
    };
    const past = {
      ...BUDGET,
      documents: { 'html / signed out': 41_201 },
    };
    expect(checkWeights(BUDGET, within).ok).toBe(true);
    expect(checkWeights(BUDGET, past).ok).toBe(false);
  });

  it('lets a document shrink: its words move with the stub’s dates', () => {
    const measured = { ...BUDGET, documents: { 'html / signed out': 30_000 } };
    expect(checkWeights(BUDGET, measured).ok).toBe(true);
  });

  it('fails a route whose first-load JS shrank past 1 kB, so the win is written down', () => {
    const measured = {
      ...BUDGET,
      firstLoadJs: { ...BUDGET.firstLoadJs, '/discover': 245_000 },
    };
    const verdict = checkWeights(BUDGET, measured);
    expect(verdict.ok).toBe(false);
    expect(verdict.ok ? '' : verdict.report).toMatch(/lower/i);
  });

  it('fails a page the baseline doesn’t list, and one it lists that is gone', () => {
    const measured = {
      documents: BUDGET.documents,
      firstLoadJs: { '/': 300_000, '/new': 1 },
    };
    const verdict = checkWeights(BUDGET, measured);
    expect(verdict.ok).toBe(false);
    const report = verdict.ok ? '' : verdict.report;
    expect(report).toContain('/new');
    expect(report).toContain('/discover');
  });
});

describe('updateWeights', () => {
  it('keeps a number that barely moved, so the diff shows only the change', () => {
    const measured = {
      documents: { 'html / signed out': 40_200, 'rsc / signed out': 9_000 },
      firstLoadJs: { '/': 297_000, '/discover': 250_002 },
    };
    expect(updateWeights(BUDGET, measured)).toEqual({
      documents: { 'html / signed out': 40_000, 'rsc / signed out': 9_000 },
      firstLoadJs: { '/': 297_000, '/discover': 250_000 },
    });
  });

  it('records a change past a quarter of its slack, so a baseline never starts out nearly spent', () => {
    // a document's slack here is 1,200 B, a script's 1,000 B
    const measured = {
      documents: { 'html / signed out': 40_301 },
      firstLoadJs: { '/': 300_251, '/discover': 250_000 },
    };
    expect(updateWeights(BUDGET, measured)).toEqual(measured);
  });

  it('drops what is no longer measured', () => {
    const measured = { documents: {}, firstLoadJs: { '/': 300_000 } };
    expect(updateWeights(BUDGET, measured)).toEqual({
      documents: {},
      firstLoadJs: { '/': 300_000 },
    });
  });
});
