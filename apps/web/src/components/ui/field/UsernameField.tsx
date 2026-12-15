'use client';

import { type ChangeEvent, useId } from 'react';

import {
  checkGlyph,
  closeGlyph,
  linkGlyph,
  pendingGlyph,
} from '@/components/ui/icon/glyphs';
import IconSwap from '@/components/ui/icon/IconSwap';
import type { UsernameHint } from '@/lib/account/usernameHint';
import cn from '@/lib/cn';

import Field from './Field';
import InputShell, { INPUT_CLASS } from './InputShell';

const GLYPH = { bad: closeGlyph, neutral: linkGlyph, ok: checkGlyph } as const;
const ICON_TONE = {
  bad: 'text-danger',
  neutral: 'text-white/60',
  ok: 'text-cyan',
} as const;

/**
 * The username field of Settings → Profile and the welcome: the address
 * before the input, and the live hint under it (`usernameHint`). `marked`
 * leads the hint with its mark (the pending ring while the name's check is
 * out, `checking`), where no visible label sits above it.
 */
export default function UsernameField({
  checking = false,
  className,
  enterKeyHint,
  hideLabel,
  hint,
  label,
  marked = false,
  onChange,
  prefix,
  prefixClassName,
  value,
}: Readonly<{
  checking?: boolean;
  className?: string;
  /** The phone keyboard's Enter: `next` where the form moves on */
  enterKeyHint?: 'done' | 'next';
  hideLabel?: boolean;
  hint: UsernameHint;
  label: string;
  marked?: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  /** The profile address the name ends ("tvseri.es/u/") */
  prefix: string;
  /** The address's own size, where the form's differs */
  prefixClassName?: string;
  value: string;
}>) {
  const id = useId();
  const hintId = `${id}-hint`;
  const tone = checking ? 'neutral' : hint.tone;
  const invalid = tone === 'bad';
  const glyph = checking ? pendingGlyph : GLYPH[tone];
  const iconClass = cn('shrink-0', ICON_TONE[tone]);
  const icon = marked ? (
    <IconSwap className={iconClass} glyph={glyph} size={13} />
  ) : undefined;
  const prefixClass = cn(
    'shrink-0 text-body text-white/60 md:text-body-sm',
    prefixClassName,
  );
  return (
    <Field
      className={className}
      hideLabel={hideLabel}
      hint={hint.message}
      hintId={hintId}
      icon={icon}
      id={id}
      label={label}
      tone={tone}
    >
      <InputShell className="h-12 px-4" invalid={invalid}>
        <span className={prefixClass}>{prefix}</span>
        <input
          aria-describedby={hintId}
          aria-invalid={invalid}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className={INPUT_CLASS}
          data-1p-ignore=""
          enterKeyHint={enterKeyHint}
          id={id}
          onChange={onChange}
          spellCheck={false}
          type="text"
          value={value}
        />
      </InputShell>
    </Field>
  );
}
