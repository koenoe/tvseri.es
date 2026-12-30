/**
 * The page-weight ratchet (`page-weight.spec.ts`): gzip bytes per page,
 * held to a committed baseline so growth is a decision, not an accident.
 */

/** Gzip bytes by name: a route's first-load JS, or one document's body */
type Weights = Readonly<Record<string, number>>;

export type PageWeights = Readonly<{
  /** `html|rsc <path> <signed out|as viewer>` */
  documents: Weights;
  /** Per route, as `next build` lists them */
  firstLoadJs: Weights;
}>;

type RouteStats = ReadonlyArray<
  Readonly<{ firstLoadChunkPaths: ReadonlyArray<string>; route: string }>
>;

/**
 * Sums the gzip of each route's first-load scripts
 * (`.next/diagnostics/route-bundle-stats.json`); its styles are left out.
 */
export function firstLoadJs(
  stats: RouteStats,
  gzipSize: (path: string) => number,
): Record<string, number> {
  return Object.fromEntries(
    stats.map(({ firstLoadChunkPaths, route }) => [
      route,
      firstLoadChunkPaths
        .filter((path) => path.endsWith('.js'))
        .reduce((sum, path) => sum + gzipSize(path), 0),
    ]),
  );
}

/**
 * Scripts build the same bytes every time. Their 5 kB of slack lets features
 * add up without stopping a deploy and still catches a library slipping in; a
 * win past it fails too until the baseline is lowered (the ratchet). A
 * document carries the stub's data, whose dates read relative to today ("in 3
 * days", a weekday's name), so its words drift a little from day to day: 3%
 * (at least 1 kB) of slack, and only growth fails.
 */
const RULES = {
  documents: {
    keepsWins: false,
    tolerance: (bytes: number) => Math.max(1000, Math.round(bytes * 0.03)),
  },
  firstLoadJs: { keepsWins: true, tolerance: () => 5000 },
} as const;

export const UPDATE_COMMAND =
  'PAGE_WEIGHT_UPDATE=1 pnpm agents:e2e -- e2e/page-weight.spec.ts --project=chromium';

type Verdict = Readonly<{ ok: true }> | Readonly<{ ok: false; report: string }>;

const KINDS = ['firstLoadJs', 'documents'] as const;

/**
 * Every page within its tolerance of the baseline: growth fails, and so does
 * a script win, until the baseline is lowered to keep it.
 */
export function checkWeights(
  baseline: PageWeights,
  measured: PageWeights,
): Verdict {
  const lines: string[] = [];
  for (const kind of KINDS) {
    const was = baseline[kind];
    const now = measured[kind];
    for (const name of new Set([...Object.keys(was), ...Object.keys(now)])) {
      const before = was[name];
      const after = now[name];
      if (before === undefined || after === undefined) {
        lines.push(
          `${kind} ${name}: ${before === undefined ? 'not in the baseline' : 'in the baseline, no longer measured'}`,
        );
        continue;
      }
      const delta = after - before;
      const { keepsWins, tolerance } = RULES[kind];
      const limit = tolerance(before);
      if (delta > limit || (keepsWins && -delta > limit)) {
        const sign = delta > 0 ? '+' : '';
        const what = delta > 0 ? 'grew' : 'shrank: lower the baseline';
        lines.push(
          `${kind} ${name}: ${before} → ${after} (${sign}${delta} B gzip) ${what}`,
        );
      }
    }
  }
  if (!lines.length) {
    return { ok: true };
  }
  return {
    ok: false,
    report: [
      'Page weight moved past its tolerance (e2e/page-weight.json):',
      ...lines,
      `If the change is intended, record it: ${UPDATE_COMMAND}, and commit the file.`,
    ].join('\n'),
  };
}

/**
 * The baseline to commit: what moved past a quarter of its slack (either
 * way), what is new, and nothing that is gone. A value that barely moved
 * keeps the old number, so the file's diff shows only what changed, and no
 * page starts out with most of its slack spent.
 */
export function updateWeights(
  baseline: PageWeights,
  measured: PageWeights,
): PageWeights {
  const kept = (kind: (typeof KINDS)[number]) =>
    Object.fromEntries(
      Object.entries(measured[kind]).map(([name, after]) => {
        const before = baseline[kind][name];
        const inside =
          before !== undefined &&
          Math.abs(after - before) <= RULES[kind].tolerance(before) / 4;
        return [name, inside ? before : after];
      }),
    );
  return { documents: kept('documents'), firstLoadJs: kept('firstLoadJs') };
}
