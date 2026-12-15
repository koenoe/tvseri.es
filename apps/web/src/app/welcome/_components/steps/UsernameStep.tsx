'use client';

import type { AppWelcome, AppWelcomeTile } from '@tvseri.es/schemas';
import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react';

import Button from '@/components/ui/button/Button';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import InputShell, { INPUT_CLASS } from '@/components/ui/field/InputShell';
import {
  checkGlyph,
  closeGlyph,
  linkGlyph,
  pendingGlyph,
  shuffleGlyph,
} from '@/components/ui/icon/glyphs';
import IconSwap from '@/components/ui/icon/IconSwap';
import { showToast } from '@/components/ui/toast/showToast';
import { updateProfile } from '@/lib/account/updateProfile';
import { usernameHint } from '@/lib/account/usernameHint';
import { useUsernameAvailability } from '@/lib/account/useUsernameAvailability';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import cn from '@/lib/cn';
import { keepUsername } from '@/lib/welcome/actions';

import { useTiles } from '../../_lib/TilesContext';
import type { WelcomeView } from '../../_lib/types';
import { NARROW_COLUMN } from '../layout';
import ProfileRail from '../ProfileRail';
import StepHead from '../StepHead';
import type { StepNav } from '../Welcome';
import WelcomeScroll from '../WelcomeScroll';

const HINT_TONE = {
  bad: 'text-danger',
  neutral: 'text-white/60',
  ok: 'text-white',
} as const;

export type UsernameBarState = Readonly<{
  disabled: boolean;
  submit: () => void;
}>;

type Props = Readonly<{
  nav: StepNav;
  onBarChange: (bar: UsernameBarState) => void;
  onUsernameChange: (username: string, confirmed: boolean) => void;
  onUsernameConfirmed: () => void;
  saved: WelcomeView['saved'];
  welcome: AppWelcome;
}>;

/**
 * Step 4 (Username): keeps the generated handle or saves a new one with live
 * availability checks and cycling alternatives ("Another one").
 */
export default function UsernameStep({
  nav,
  onBarChange,
  onUsernameChange,
  onUsernameConfirmed,
  saved,
  welcome,
}: Props) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const [draft, setDraft] = useState(saved.username);
  const [altIndex, setAltIndex] = useState(0);
  const { forDraft, isChecking, onDraft } = useUsernameAvailability(
    saved.username,
  );
  const { known, states } = useTiles();

  const pickedSummary = useMemo(() => {
    const tiles: AppWelcomeTile[] = [];
    let watching = 0;
    let caughtUp = 0;
    let watchlist = 0;
    for (const tile of known.values()) {
      const state = states.get(tile.seriesId) ?? tile.state;
      if (!state) {
        continue;
      }
      tiles.push(tile);
      if (state.kind === 'watching') {
        watching += 1;
      } else if (state.kind === 'finished' || state.kind === 'up-to-date') {
        caughtUp += 1;
      } else if (state.kind === 'watchlist') {
        watchlist += 1;
      }
    }
    const parts = [
      watching > 0 ? `${watching} Watching` : null,
      caughtUp > 0 ? `${caughtUp} caught up` : null,
      watchlist > 0 ? `${watchlist} on Watchlist` : null,
    ].filter((part): part is string => part !== null);
    return { line: parts.join(' · '), tiles };
  }, [known, states]);

  const availability = forDraft(draft);
  const hint = usernameHint({
    availability,
    draft,
    oldLink: false,
    saved: saved.username,
  });
  const checking = isChecking(draft);
  const blocked = !hint.canSave || checking;

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      setDraft(value);
      onDraft(value);
    },
    [onDraft],
  );

  const pickAnother = useCallback(() => {
    const pool = welcome.username.alternatives;
    if (pool.length === 0) {
      return;
    }
    let step = altIndex;
    let next = pool[step % pool.length] ?? draft;
    if (next === draft && pool.length > 1) {
      step += 1;
      next = pool[step % pool.length] ?? draft;
    }
    setAltIndex(step + 1);
    setDraft(next);
    onDraft(next);
  }, [altIndex, draft, onDraft, welcome.username.alternatives]);

  const submit = useCallback(() => {
    if (blocked) {
      return;
    }
    const chosen = draft;
    const previous = saved.username;
    nav.forward();
    if (chosen === previous) {
      onUsernameConfirmed();
      void keepUsername()
        .then((result) => {
          if (!result?.ok) {
            onUsernameChange(previous, false);
            showToast({ title: SAVE_FAILED, tone: 'error' });
          }
        })
        .catch(() => {
          onUsernameChange(previous, false);
          showToast({ title: SAVE_FAILED, tone: 'error' });
        });
      return;
    }
    onUsernameChange(chosen, true);
    void updateProfile({
      name: saved.name,
      username: chosen,
    })
      .then((result) => {
        if (result?.ok) {
          return;
        }
        onUsernameChange(previous, false);
        if (result && !result.ok && result.error === 'taken') {
          showToast({
            title: 'That username was just taken. Change it in Settings.',
            tone: 'error',
          });
          return;
        }
        showToast({ title: SAVE_FAILED, tone: 'error' });
      })
      .catch(() => {
        onUsernameChange(previous, false);
        showToast({ title: SAVE_FAILED, tone: 'error' });
      });
  }, [
    blocked,
    draft,
    nav,
    onUsernameChange,
    onUsernameConfirmed,
    saved.name,
    saved.username,
  ]);

  useEffect(() => {
    onBarChange({ disabled: blocked, submit });
  }, [blocked, onBarChange, submit]);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      submit();
    },
    [submit],
  );

  const cardClass = cn(CARD_SURFACE, CARD_PAD, 'flex flex-col gap-4 md:p-7');
  const hintClass = cn(
    'flex items-center gap-1.5 text-caption',
    checking ? HINT_TONE.neutral : HINT_TONE[hint.tone],
  );
  const hintGlyph = checking
    ? pendingGlyph
    : hint.tone === 'ok'
      ? checkGlyph
      : hint.tone === 'bad'
        ? closeGlyph
        : linkGlyph;
  const hintIconClass = cn(
    'shrink-0',
    checking
      ? 'text-white/60'
      : hint.tone === 'ok'
        ? 'text-cyan'
        : hint.tone === 'bad'
          ? 'text-danger'
          : 'text-white/60',
  );
  const announced = hint.tone === 'neutral' && !checking ? '' : hint.message;
  const invalid = hint.tone === 'bad';
  const hasAlternatives = welcome.username.alternatives.length > 0;
  const previewHandle = hint.canSave ? draft : saved.username;
  const previewCardClass = cn(
    CARD_SURFACE,
    CARD_PAD,
    'flex flex-col gap-4 md:p-7',
  );

  const handleLabel = `@${previewHandle}`;

  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={NARROW_COLUMN}>
          <StepHead
            body={welcome.username.body}
            title={welcome.username.title}
          />
          <form className={cardClass} noValidate onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor={inputId}>
              {welcome.username.title}
            </label>
            <InputShell className="h-12 px-4" invalid={invalid}>
              <span className="shrink-0 text-body-sm text-white/60">
                tvseri.es/u/
              </span>
              <input
                aria-describedby={hintId}
                aria-invalid={invalid}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                className={INPUT_CLASS}
                data-1p-ignore=""
                enterKeyHint="next"
                id={inputId}
                onChange={handleChange}
                spellCheck={false}
                type="text"
                value={draft}
              />
            </InputShell>
            <div className={hintClass} id={hintId}>
              <IconSwap className={hintIconClass} glyph={hintGlyph} size={13} />
              <span>{hint.message}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {hasAlternatives ? (
                <Button
                  icon={shuffleGlyph}
                  onClick={pickAnother}
                  size="sm"
                  variant="tonal"
                >
                  {welcome.username.another}
                </Button>
              ) : null}
              <span className="text-caption text-white/60">
                {welcome.username.rules}
              </span>
            </div>
            <span aria-live="polite" className="sr-only">
              {announced}
            </span>
          </form>
          <div className={previewCardClass}>
            <div className="flex flex-col gap-1.5">
              <span
                className="truncate text-body-sm font-semibold text-white"
                title={handleLabel}
              >
                {handleLabel}
              </span>
              {pickedSummary.tiles.length > 0 ? (
                <p className="text-caption text-white/60 tabular-nums">
                  {pickedSummary.line}
                </p>
              ) : (
                <p className="text-body-sm text-white/60">
                  Nothing picked yet. Your profile starts empty and fills as you
                  watch.
                </p>
              )}
            </div>
            <ProfileRail tiles={pickedSummary.tiles} />
          </div>
        </main>
      </WelcomeScroll>
    </div>
  );
}
