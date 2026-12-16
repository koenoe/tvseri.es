'use client';

import type { ChangeEvent, KeyboardEvent } from 'react';

import { HIT_ALL } from '@/components/ui/button/hitArea';
import InputShell, { INPUT_CLASS } from '@/components/ui/field/InputShell';
import { closeGlyph, searchGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import type { SearchState } from '../../_lib/useWelcomeSearch';

/**
 * The step's in-place search input: filters the same grid, with a clear button
 * and an accessible searching announcement before ghost tiles appear.
 */
export default function WelcomeSearch({
  label,
  onChange,
  query,
  state,
}: Readonly<{
  label: string;
  onChange: (value: string) => void;
  query: string;
  state: SearchState;
}>) {
  const handleInput = (event: ChangeEvent<HTMLInputElement>) =>
    onChange(event.target.value);
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && query) {
      event.preventDefault();
      onChange('');
    }
  };
  const clear = () => onChange('');
  const pendingStatus =
    state.kind === 'loading' && !state.ghosts
      ? WELCOME_COPY.search.searching
      : '';

  return (
    <div
      className="mx-auto flex w-full max-w-[560px] flex-col gap-2"
      data-slot="welcome-search"
    >
      <InputShell className="h-12 gap-2.5 rounded-full px-4">
        <Icon
          className="shrink-0 text-white/60"
          glyph={searchGlyph}
          size={18}
        />
        <input
          aria-label={label}
          autoComplete="off"
          className={INPUT_CLASS}
          enterKeyHint="search"
          inputMode="search"
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder={label}
          type="text"
          value={query}
        />
        {query ? (
          <button
            aria-label={WELCOME_COPY.search.clear}
            className={`${HIT_ALL[8]} relative flex size-7 shrink-0 cursor-pointer select-none items-center justify-center rounded-full text-white/60 transition-[background-color,color,scale] duration-150 ease-out hover:bg-white/10 hover:text-white active:scale-96`}
            onClick={clear}
            type="button"
          >
            <Icon glyph={closeGlyph} size={14} />
          </button>
        ) : null}
      </InputShell>
      {pendingStatus ? (
        <p aria-live="polite" className="sr-only">
          {pendingStatus}
        </p>
      ) : null}
    </div>
  );
}
