import type { ChangeEvent, KeyboardEvent } from 'react';

import { HIT_ALL } from '@/components/ui/button/hitArea';
import InputShell, { INPUT_CLASS } from '@/components/ui/field/InputShell';
import { closeGlyph, searchGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';

const CLEAR_BUTTON = cn(
  HIT_ALL[8],
  'relative flex size-7 shrink-0 cursor-pointer select-none items-center justify-center rounded-full text-white/60 transition-[background-color,color,scale] duration-150 hover:bg-white/10 hover:text-white active:scale-96',
);

/** Popular's filter: Escape or × empties it */
export default function ServiceFilter({
  className,
  iconClassName,
  onQuery,
  query,
}: Readonly<{
  className: string;
  iconClassName?: string;
  onQuery: (query: string) => void;
  query: string;
}>) {
  const onChange = (event: ChangeEvent<HTMLInputElement>) =>
    onQuery(event.target.value);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && query) {
      event.preventDefault();
      onQuery('');
    }
  };
  const clear = () => onQuery('');
  return (
    <InputShell className={className}>
      <Icon
        className={cn('shrink-0', iconClassName)}
        glyph={searchGlyph}
        size={16}
      />
      <input
        aria-label="Filter services"
        autoComplete="off"
        className={INPUT_CLASS}
        enterKeyHint="search"
        inputMode="search"
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder="Filter services"
        type="text"
        value={query}
      />
      {query ? (
        <button
          aria-label="Clear filter"
          className={CLEAR_BUTTON}
          onClick={clear}
          type="button"
        >
          <Icon glyph={closeGlyph} size={14} />
        </button>
      ) : null}
    </InputShell>
  );
}
