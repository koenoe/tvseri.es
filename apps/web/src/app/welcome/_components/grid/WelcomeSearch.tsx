'use client';

import type { ChangeEvent, KeyboardEvent } from 'react';

import InputShell, { INPUT_CLASS } from '@/components/ui/field/InputShell';
import { closeGlyph, searchGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import type { SearchState } from '../../_lib/useWelcomeSearch';

/**
 * The step's in-place search input: filters the same grid, with a clear button
 * and a live result/searching count for assistive tech.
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
  const status =
    state.kind === 'loading'
      ? WELCOME_COPY.search.searching
      : state.kind === 'results'
        ? fill(WELCOME_COPY.search.results, { n: state.items.length })
        : '';

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-2">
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
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            onClick={clear}
            type="button"
          >
            <Icon glyph={closeGlyph} size={14} />
          </button>
        ) : null}
      </InputShell>
      <p aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  );
}
