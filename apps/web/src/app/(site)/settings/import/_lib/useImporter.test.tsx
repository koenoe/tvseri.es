// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ImportProblem, ImportRequest } from '@/lib/import/contract';

vi.mock('./lastImportStatus', () => ({
  readLastImport: vi.fn(async () => null),
}));
vi.mock('./actions', () => ({
  startImport: vi.fn(async () => ({
    data: { createdAt: 1_700_000_000_000, importId: 'imp-1' },
    ok: true,
  })),
  undoImport: vi.fn(async () => ({ data: { requestedAt: 1 }, ok: true })),
}));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast: vi.fn() }));
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

const { showToast } = await import('@/components/ui/toast/showToast');
const { startImport, undoImport } = await import('./actions');
const { readLastImport } = await import('./lastImportStatus');
const { importedCount } = await import('./importState');
const { useImporter } = await import('./useImporter');
const { pollUntilUndone } = await import('./undo');

const CSV = [
  'Title,Date',
  '"Top Boy: Season 1: Episode 1","9/14/26"',
  '"Top Boy: Season 1: Episode 2","9/15/26"',
  '"Dark: Season 1: Secrets","9/16/26"',
].join('\n');

const topBoy = (index: number, episode: string): ImportProblem => ({
  candidates: [
    {
      id: 19,
      network: 'Netflix',
      posterImage: null,
      title: 'Top Boy',
      year: '2019',
    },
    {
      id: 11,
      network: 'Channel 4',
      posterImage: null,
      title: 'Top Boy',
      year: '2011',
    },
  ],
  index,
  kind: 'ambiguous',
  row: { episode, season: 'Season 1', title: 'Top Boy' },
});

const line = (value: unknown) => `${JSON.stringify(value)}\n`;

type Call = Readonly<{
  url: string;
  body: ImportRequest;
  signal: AbortSignal | null | undefined;
}>;

let calls: Call[];
/** While set, a fix's write waits for it (an in-flight pick) */
let holdFixes: Promise<void> | null;
/** While set, the import's own chunks wait for it */
let holdImport: Promise<void> | null;

beforeEach(() => {
  calls = [];
  holdFixes = null;
  holdImport = null;
  vi.mocked(showToast).mockClear();
  vi.mocked(undoImport).mockClear();
  refresh.mockClear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as ImportRequest;
      calls.push({ body, signal: init.signal, url });
      if (url.includes('dryRun=1')) {
        return new Response(
          line({
            alreadyWatched: 0,
            matched: 1,
            problems: [topBoy(0, 'Episode 1'), topBoy(1, 'Episode 2')],
            seriesIds: [1],
            status: 'checked',
          }),
        );
      }
      const isFix = body.rows.some((row) => row.seriesId !== undefined);
      if (isFix && holdFixes) {
        await holdFixes;
      }
      if (!isFix && holdImport) {
        await holdImport;
      }
      return new Response(
        isFix
          ? line({
              current: 'Top Boy',
              problems: [],
              shows: [],
              skipped: 0,
              status: 'progress',
              written: body.rows.length,
            })
          : line({
              current: 'Dark',
              problems: [topBoy(0, 'Episode 1'), topBoy(1, 'Episode 2')],
              shows: [],
              skipped: 0,
              status: 'progress',
              written: 1,
            }),
      );
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

type Hook = Awaited<ReturnType<typeof importedWithProblems>>;

const runOf = (hook: Hook) => {
  const { state } = hook.result.current;
  if (state.step !== 'import') {
    throw new Error(`expected the import step, got ${state.step}`);
  }
  return state.run;
};

/** "Which series?": Top Boy (2019) picked for both rows. */
const pickTopBoy = (hook: Hook) => {
  const { state } = hook.result.current;
  const rows = state.step === 'import' ? state.prepared.rows : [];
  act(() =>
    hook.result.current.pick({
      fix: {
        imported: 2,
        kind: 'picked',
        label: 'Top Boy (2019)',
        rows: 2,
        status: 'waiting',
      },
      key: 'amb:top boy',
      rows: [0, 1].map((index) => ({ ...rows[index]!, seriesId: 19 })),
      toast: 'Imported 2 episodes of Top Boy (2019)',
    }),
  );
};

/** A `beforeunload` the page would answer with "Leave site?" */
const leaveIsWarned = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

const errorToasts = () =>
  vi.mocked(showToast).mock.calls.filter(([toast]) => toast.tone === 'error');

const importedWithProblems = async () => {
  const hook = renderHook(() => useImporter());
  act(() => {
    hook.result.current.onFiles([
      new File([CSV], 'NetflixViewingHistory.csv', { type: 'text/csv' }),
    ]);
  });
  await waitFor(() => expect(hook.result.current.state.step).toBe('check'));
  await waitFor(() => {
    const { state } = hook.result.current;
    expect(state.step === 'check' && state.check.status).toBe('done');
  });
  act(() => hook.result.current.beginImport());
  await waitFor(() => {
    const { state } = hook.result.current;
    expect(state.step === 'import' && state.run.phase).toBe('done');
  });
  return hook;
};

describe('useImporter', () => {
  it('checks without writing, then imports with the new import id', async () => {
    await importedWithProblems();
    expect(calls.map((call) => [call.url, call.body.importId])).toEqual([
      ['/api/account/import?dryRun=1', undefined],
      ['/api/account/import', 'imp-1'],
    ]);
    expect(calls[0]?.body.rows.map((row) => row.title)).toEqual([
      'Top Boy',
      'Top Boy',
      'Dark',
    ]);
  });

  it('sends a picked show’s rows again with its id once Undo has passed', async () => {
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    const rows =
      hook.result.current.state.step === 'import'
        ? hook.result.current.state.prepared.rows
        : [];

    act(() =>
      hook.result.current.pick({
        fix: {
          imported: 2,
          kind: 'picked',
          label: 'Top Boy (2019)',
          rows: 2,
          status: 'waiting',
        },
        key: 'amb:top boy',
        rows: [0, 1].map((index) => ({ ...rows[index]!, seriesId: 19 })),
        toast: 'Imported 2 episodes of Top Boy (2019)',
      }),
    );
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Imported 2 episodes of Top Boy (2019)',
      }),
    );
    expect(calls).toHaveLength(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    vi.useRealTimers();
    await waitFor(() => expect(calls).toHaveLength(3));
    expect(calls[2]?.body.rows.map((row) => row.seriesId)).toEqual([19, 19]);
    await waitFor(() => {
      const { state } = hook.result.current;
      expect(
        state.step === 'import' && state.run.fixes['amb:top boy'],
      ).toMatchObject({ imported: 2, status: 'sent' });
    });
    // once for the import, once for the pick (the nav line counts it)
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('sends nothing when the pick is undone in time', async () => {
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    act(() =>
      hook.result.current.pick({
        fix: {
          imported: 2,
          kind: 'picked',
          label: 'Top Boy (2019)',
          rows: 2,
          status: 'waiting',
        },
        key: 'amb:top boy',
        rows: [],
        toast: 'Imported 2 episodes of Top Boy (2019)',
      }),
    );
    act(() => hook.result.current.clearFix('amb:top boy'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(calls).toHaveLength(2);
    const { state } = hook.result.current;
    expect(state.step === 'import' && state.run.fixes).toEqual({});
  });

  // the toast's timer pauses (hover, hidden tab) while the send's doesn't
  it('the toast’s Undo changes nothing once the pick is sent', async () => {
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    pickTopBoy(hook);
    const toast = vi.mocked(showToast).mock.lastCall?.[0];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    vi.useRealTimers();
    await waitFor(() =>
      expect(runOf(hook).fixes['amb:top boy']).toMatchObject({
        status: 'sent',
      }),
    );

    act(() => toast?.action?.onClick());
    expect(runOf(hook).fixes['amb:top boy']).toMatchObject({
      status: 'sent',
    });
  });

  it('an earlier toast’s Undo leaves a newer pick of the same row alone', async () => {
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    try {
      pickTopBoy(hook);
      const first = vi.mocked(showToast).mock.lastCall?.[0];
      act(() => first?.action?.onClick());
      expect(runOf(hook).fixes['amb:top boy']).toBeUndefined();
      pickTopBoy(hook);
      const second = runOf(hook).fixes['amb:top boy'];

      act(() => first?.action?.onClick());
      expect(runOf(hook).fixes['amb:top boy']).toBe(second);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6000);
      });
    } finally {
      vi.useRealTimers();
    }
    // The newer pick is still sent when its grace ends
    await waitFor(() =>
      expect(runOf(hook).fixes['amb:top boy']).toMatchObject({
        status: 'sent',
      }),
    );
  });

  it('counts a pick only once its write has answered', async () => {
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    const before = importedCount(runOf(hook));
    pickTopBoy(hook);
    expect(importedCount(runOf(hook))).toBe(before);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    vi.useRealTimers();
    await waitFor(() => expect(importedCount(runOf(hook))).toBe(before + 2));
  });

  it('Undo cancels a pick still in its grace: it is never sent', async () => {
    vi.mocked(readLastImport).mockResolvedValue({
      createdAt: 1,
      importId: 'imp-1',
      undoneAt: 2,
      written: 1,
    });
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    pickTopBoy(hook);

    await act(async () => {
      await hook.result.current.confirmUndo();
    });
    expect(undoImport).toHaveBeenCalledWith('imp-1');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(calls).toHaveLength(2);
    expect(runOf(hook).fixes).toEqual({});
    expect(runOf(hook).phase).toBe('undone');
    expect(errorToasts()).toEqual([]);
  });

  it('Undo waits for a pick on the wire before asking for the undo', async () => {
    let release = () => {};
    holdFixes = new Promise((resolve) => {
      release = resolve;
    });
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    pickTopBoy(hook);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    vi.useRealTimers();
    await waitFor(() => expect(calls).toHaveLength(3));

    let undoing = Promise.resolve();
    act(() => {
      undoing = hook.result.current.confirmUndo();
    });
    // Feedback at once, the request only after the write has settled
    expect(runOf(hook).phase).toBe('undoing');
    await act(async () => {
      await Promise.resolve();
    });
    expect(undoImport).not.toHaveBeenCalled();

    // The undo then waits its first poll (2 s) before it ends
    vi.useFakeTimers();
    await act(async () => {
      release();
      await vi.advanceTimersByTimeAsync(2000);
      await undoing;
    });
    expect(undoImport).toHaveBeenCalledWith('imp-1');
    expect(errorToasts()).toEqual([]);
  });

  it('a pick asked for while Undo runs is not sent', async () => {
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    act(() => {
      void hook.result.current.confirmUndo();
    });
    pickTopBoy(hook);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(calls).toHaveLength(2);
    expect(errorToasts()).toEqual([]);
  });

  it('Import another file cancels a pick still in its grace', async () => {
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    pickTopBoy(hook);
    act(() => hook.result.current.anotherFile());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(calls).toHaveLength(2);
    expect(hook.result.current.state.step).toBe('upload');
    expect(leaveIsWarned()).toBe(false);
  });

  it('warns before leaving while a pick is unsent, not after', async () => {
    const hook = await importedWithProblems();
    expect(leaveIsWarned()).toBe(false);
    vi.useFakeTimers();
    pickTopBoy(hook);
    expect(leaveIsWarned()).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    vi.useRealTimers();
    await waitFor(() =>
      expect(runOf(hook).fixes['amb:top boy']).toMatchObject({
        status: 'sent',
      }),
    );
    expect(leaveIsWarned()).toBe(false);
  });

  it('undoes the last import from before a reload: asks, undoes, polls until done', async () => {
    vi.mocked(readLastImport).mockResolvedValue({
      createdAt: 1,
      importId: 'imp-0',
      undoRequestedAt: 2,
      written: 5,
    });
    const hook = renderHook(() =>
      useImporter({ createdAt: 1, importId: 'imp-0', written: 5 }),
    );
    expect(hook.result.current.lastImport).toMatchObject({
      ask: false,
      phase: 'idle',
    });
    act(() => hook.result.current.askLastUndo(true));
    expect(hook.result.current.lastImport.ask).toBe(true);

    vi.useFakeTimers();
    await act(async () => {
      await hook.result.current.confirmLastUndo();
    });
    expect(undoImport).toHaveBeenCalledWith('imp-0');
    expect(hook.result.current.lastImport).toMatchObject({
      ask: false,
      phase: 'undoing',
    });

    vi.mocked(readLastImport).mockResolvedValue({
      createdAt: 1,
      importId: 'imp-0',
      undoneAt: 3,
      written: 5,
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(hook.result.current.lastImport.phase).toBe('undone');
  });

  it('keeps the row when Undo fails, with a toast', async () => {
    vi.mocked(undoImport).mockResolvedValueOnce({
      error: 'failed',
      ok: false,
    });
    const hook = renderHook(() =>
      useImporter({ createdAt: 1, importId: 'imp-0', written: 5 }),
    );
    await act(async () => {
      await hook.result.current.confirmLastUndo();
    });
    expect(hook.result.current.lastImport.phase).toBe('idle');
    expect(errorToasts()).toHaveLength(1);
  });

  it('makes this tab’s import the last one after Import another file', async () => {
    const hook = await importedWithProblems();
    act(() => hook.result.current.anotherFile());
    expect(hook.result.current.lastImport.last).toMatchObject({
      importId: 'imp-1',
      written: 1,
    });
  });

  it('refreshes the page once when the import finishes, and again once undone (the nav line)', async () => {
    vi.mocked(readLastImport).mockResolvedValue(null);
    const hook = await importedWithProblems();
    expect(refresh).toHaveBeenCalledTimes(1);

    vi.useFakeTimers();
    await act(async () => {
      await hook.result.current.confirmUndo();
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(runOf(hook).phase).toBe('undone');
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('stops, ready for Continue, when creating the import throws; a throwing Undo keeps the row (787f9213d)', async () => {
    vi.mocked(startImport).mockRejectedValueOnce(new Error('network'));
    const hook = renderHook(() => useImporter());
    act(() => {
      hook.result.current.onFiles([
        new File([CSV], 'NetflixViewingHistory.csv', { type: 'text/csv' }),
      ]);
    });
    await waitFor(() => {
      const { state } = hook.result.current;
      expect(state.step === 'check' && state.check.status).toBe('done');
    });
    act(() => hook.result.current.beginImport());
    await waitFor(() =>
      expect(runOf(hook)).toMatchObject({
        importId: null,
        phase: 'stopped',
        stopReason: 'failed',
      }),
    );

    vi.mocked(undoImport).mockRejectedValueOnce(new Error('network'));
    const last = renderHook(() =>
      useImporter({ createdAt: 1, importId: 'imp-0', written: 5 }),
    );
    await act(async () => {
      await last.result.current.confirmLastUndo();
    });
    expect(last.result.current.lastImport.phase).toBe('idle');
  });

  it('turns away a file that isn’t a CSV with a toast', () => {
    const hook = renderHook(() => useImporter());
    act(() =>
      hook.result.current.onFiles([
        new File(['x'], 'photo.png', { type: 'image/png' }),
      ]),
    );
    expect(showToast).toHaveBeenCalledWith({
      title: 'That isn’t a CSV file.',
      tone: 'error',
    });
    expect(hook.result.current.state.step).toBe('upload');
  });

  // Next keeps the page in <Activity> across a server action's refresh: its
  // effects are cleaned up, the import must carry on (62467ab77)
  it('keeps the import running when the hook’s effects are cleaned up', async () => {
    let release = () => {};
    holdImport = new Promise((resolve) => {
      release = resolve;
    });
    const hook = renderHook(() => useImporter());
    act(() => {
      hook.result.current.onFiles([
        new File([CSV], 'NetflixViewingHistory.csv', { type: 'text/csv' }),
      ]);
    });
    await waitFor(() => {
      const { state } = hook.result.current;
      expect(state.step === 'check' && state.check.status).toBe('done');
    });
    act(() => hook.result.current.beginImport());
    await waitFor(() => expect(calls).toHaveLength(2));
    hook.unmount();
    expect(calls[1]?.signal?.aborted).toBe(false);
    release();
  });

  it('a pick that lands after the import was left changes nothing, not even the nav (03c1d8657)', async () => {
    let release = () => {};
    holdFixes = new Promise((resolve) => {
      release = resolve;
    });
    const hook = await importedWithProblems();
    vi.useFakeTimers();
    pickTopBoy(hook);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    vi.useRealTimers();
    await waitFor(() => expect(calls).toHaveLength(3));
    act(() => hook.result.current.anotherFile());

    await act(async () => {
      release();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(hook.result.current.state.step).toBe('upload');
    // Once for the import itself; never for the left import's pick
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('counts the rows a dry run answered, batch by batch (787f9213d)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            line({
              alreadyWatched: 0,
              matched: 1,
              problems: [topBoy(0, 'Episode 1')],
              seriesIds: [1],
              status: 'checked',
            }) +
              line({
                alreadyWatched: 0,
                matched: 1,
                problems: [],
                seriesIds: [2],
                status: 'checked',
              }),
          ),
      ),
    );
    const hook = renderHook(() => useImporter());
    act(() => {
      hook.result.current.onFiles([
        new File([CSV], 'NetflixViewingHistory.csv', { type: 'text/csv' }),
      ]);
    });
    await waitFor(() => {
      const { state } = hook.result.current;
      expect(state.step === 'check' && state.check.status).toBe('done');
    });
    const { state } = hook.result.current;
    expect(state.step === 'check' && state.check.checkedRows).toBe(3);
  });

  it('keeps polling a slow Undo, ever less often, until it lands: past three minutes it says so once', async () => {
    vi.mocked(readLastImport).mockClear();
    const running = {
      createdAt: 1,
      importId: 'imp-1',
      undoRequestedAt: 2,
      written: 1,
    };
    vi.mocked(readLastImport).mockResolvedValue(running);
    vi.useFakeTimers();
    const onSlow = vi.fn();
    const onUndone = vi.fn();
    const polling = pollUntilUndone('imp-1', {
      onSlow,
      onUndone,
      signal: new AbortController().signal,
    });
    await vi.advanceTimersByTimeAsync(2 * 60 * 1000);
    expect(onSlow).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2 * 60 * 1000);
    expect(onSlow).toHaveBeenCalledOnce();
    // the waits grow to 30s: ten minutes is a few dozen reads, not 300
    await vi.advanceTimersByTimeAsync(6 * 60 * 1000);
    expect(vi.mocked(readLastImport).mock.calls.length).toBeLessThan(40);
    vi.mocked(readLastImport).mockResolvedValue({ ...running, undoneAt: 3 });
    await vi.advanceTimersByTimeAsync(30 * 1000);
    await polling;
    expect(onUndone).toHaveBeenCalledOnce();
    expect(onSlow).toHaveBeenCalledOnce();
  });

  it('stops polling an Undo the API never finishes after half an hour', async () => {
    vi.mocked(readLastImport).mockResolvedValue({
      createdAt: 1,
      importId: 'imp-1',
      undoRequestedAt: 2,
      written: 1,
    });
    vi.useFakeTimers();
    const onUndone = vi.fn();
    const polling = pollUntilUndone('imp-1', {
      onSlow: vi.fn(),
      onUndone,
      signal: new AbortController().signal,
    });
    await vi.advanceTimersByTimeAsync(31 * 60 * 1000);
    await polling;
    vi.mocked(readLastImport).mockClear();
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    expect(readLastImport).not.toHaveBeenCalled();
    expect(onUndone).not.toHaveBeenCalled();
  });

  it('a slow Undo says so on the importer, one state for every Undo button', async () => {
    vi.mocked(readLastImport).mockResolvedValue({
      createdAt: 1,
      importId: 'imp-0',
      written: 4,
    });
    vi.useFakeTimers();
    const hook = renderHook(() =>
      useImporter({ createdAt: 1, importId: 'imp-0', written: 4 }),
    );
    await act(async () => {
      void hook.result.current.confirmLastUndo();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(hook.result.current.undoSlow).toBe(false);
    vi.mocked(readLastImport).mockResolvedValue({
      createdAt: 1,
      importId: 'imp-0',
      undoRequestedAt: 2,
      written: 4,
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4 * 60 * 1000);
    });
    expect(hook.result.current.undoSlow).toBe(true);
    expect(hook.result.current.lastImport.phase).toBe('undoing');
    hook.unmount();
  });
});

describe('Undo’s poll and the page', () => {
  it('stops reading when the importer leaves the page', async () => {
    vi.mocked(readLastImport).mockResolvedValue({
      createdAt: 1,
      importId: 'imp-0',
      undoRequestedAt: 2,
      written: 4,
    });
    vi.useFakeTimers();
    const hook = renderHook(() =>
      useImporter({ createdAt: 1, importId: 'imp-0', written: 4 }),
    );
    await act(async () => {
      void hook.result.current.confirmLastUndo();
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(readLastImport).toHaveBeenCalled();
    hook.unmount();
    vi.mocked(readLastImport).mockClear();
    await vi.advanceTimersByTimeAsync(30 * 60 * 1000);
    expect(readLastImport).not.toHaveBeenCalled();
  });
});

describe('import-34: no fix write lands on a dead import', () => {
  type Op =
    | Readonly<{ kind: 'pick'; key: 'a' | 'b' }>
    | Readonly<{ kind: 'wait'; ms: number }>
    | Readonly<{ kind: 'toastUndo'; nth: number }>
    | Readonly<{ kind: 'end'; how: 'undo' | 'leave' }>;

  // Waits past the grace and toast Undos often: a toast that outlived its pick
  const op: fc.Arbitrary<Op> = fc.oneof(
    {
      arbitrary: fc.record({
        key: fc.constantFrom('a' as const, 'b' as const),
        kind: fc.constant('pick' as const),
      }),
      weight: 3,
    },
    {
      arbitrary: fc.record({
        kind: fc.constant('wait' as const),
        ms: fc.constantFrom(1000, 6000, 6000),
      }),
      weight: 3,
    },
    {
      arbitrary: fc.record({
        kind: fc.constant('toastUndo' as const),
        nth: fc.nat(5),
      }),
      weight: 3,
    },
    fc.record({
      how: fc.constantFrom('undo' as const, 'leave' as const),
      kind: fc.constant('end' as const),
    }),
  );

  const fixCalls = () =>
    calls.filter((call) =>
      call.body.rows.some((row) => row.seriesId !== undefined),
    ).length;

  it('after Undo or leaving no pick is sent; a toast’s Undo only drops its own pick while it waits', async () => {
    vi.mocked(readLastImport).mockResolvedValue(null);
    await fc.assert(
      fc.asyncProperty(
        fc.array(op, { maxLength: 10, minLength: 4 }),
        async (ops) => {
          calls = [];
          vi.mocked(showToast).mockClear();
          const hook = await importedWithProblems();
          const rows =
            hook.result.current.state.step === 'import'
              ? hook.result.current.state.prepared.rows
              : [];
          vi.useFakeTimers();
          try {
            /** The toasts' picks: key, and when it was picked */
            const picks: Array<
              Readonly<{ key: string; at: number; undo: () => void }>
            > = [];
            /** Per key: the pick that is still waiting, if any */
            const waiting = new Map<string, number>();
            let now = 0;
            let ended = false;
            let fixesAtEnd = 0;
            const settle = async (ms: number) => {
              await act(async () => {
                await vi.advanceTimersByTimeAsync(ms);
              });
              now += ms;
              for (const [key, index] of waiting) {
                if (now - picks[index]!.at >= 6000) {
                  waiting.delete(key);
                }
              }
            };

            for (const o of ops) {
              if (ended) {
                break;
              }
              if (o.kind === 'pick') {
                // The list offers a row once: a key waiting or sent is not picked again
                if (waiting.has(o.key) || runOf(hook).fixes[o.key]) {
                  continue;
                }
                act(() =>
                  hook.result.current.pick({
                    fix: {
                      imported: 0,
                      kind: 'picked',
                      label: o.key,
                      rows: 1,
                      status: 'waiting',
                    },
                    key: o.key,
                    rows: [{ ...rows[o.key === 'a' ? 0 : 1]!, seriesId: 19 }],
                    toast: o.key,
                  }),
                );
                const toast = vi.mocked(showToast).mock.lastCall?.[0];
                waiting.set(o.key, picks.length);
                picks.push({
                  at: now,
                  key: o.key,
                  undo: () => toast?.action?.onClick(),
                });
              } else if (o.kind === 'wait') {
                await settle(o.ms);
              } else if (o.kind === 'toastUndo') {
                const index = picks.length > 0 ? o.nth % picks.length : -1;
                const target = picks[index];
                if (target) {
                  const before = runOf(hook).fixes[target.key];
                  const wasWaiting = waiting.get(target.key) === index;
                  act(() => target.undo());
                  if (wasWaiting) {
                    expect(runOf(hook).fixes[target.key]).toBeUndefined();
                    waiting.delete(target.key);
                  } else {
                    expect(runOf(hook).fixes[target.key]).toBe(before);
                  }
                }
              } else {
                ended = true;
                // Picks already on the wire may land; none may start from here
                fixesAtEnd = fixCalls();
                if (o.how === 'undo') {
                  await act(async () => {
                    await hook.result.current.confirmUndo();
                  });
                } else {
                  act(() => hook.result.current.anotherFile());
                }
              }
            }
            if (ended) {
              await settle(20_000);
              expect(fixCalls()).toBe(fixesAtEnd);
            }
          } finally {
            vi.useRealTimers();
            hook.unmount();
          }
        },
      ),
      { numRuns: 20, seed: 20261130 },
    );
  });
});
