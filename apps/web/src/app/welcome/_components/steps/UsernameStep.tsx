'use client';

import type { AppWelcome } from '@tvseri.es/schemas';
import { type FormEvent, useCallback } from 'react';

import Button from '@/components/ui/button/Button';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import UsernameField from '@/components/ui/field/UsernameField';
import { shuffleGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

import { USERNAME_FORM, type UsernameForm } from '../../_lib/useUsernameForm';
import { CARD_STACK, NARROW_COLUMN } from '../layout';
import StepHead from '../StepHead';
import WelcomeScroll from '../WelcomeScroll';
import UsernamePreview from './UsernamePreview';

const CARD_CLASS = cn(CARD_SURFACE, CARD_PAD, 'flex flex-col gap-4 md:p-7');

/**
 * Step 4 (Username): keeps the generated handle or saves a new one, checked
 * live, with alternatives to cycle (Another one). The draft is the stage's
 * (`useUsernameForm`): the bar's Continue submits this form from outside.
 */
/**
 * `text` cut at its last `separator`, which starts the tail; all of it the
 * tail without one. Kept whole (nowrap), the tail takes the word before it
 * along to the next line, never leaving its separator alone at a line start.
 */
const splitLast = (text: string, separator: string): [string, string] => {
  const at = text.lastIndexOf(separator);
  return at === -1 ? ['', text] : [text.slice(0, at), text.slice(at)];
};

export default function UsernameStep({
  form,
  onSubmit,
  welcome,
}: Readonly<{
  form: UsernameForm;
  onSubmit: () => void;
  welcome: AppWelcome;
}>) {
  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      onSubmit();
    },
    [onSubmit],
  );
  const words = welcome.username;
  const handle = form.hint.canSave ? form.draft : form.saved.username;
  // the length ("3 to 30") never breaks across lines
  const [rulesHead, rulesTail] = splitLast(words.rules, ' · ');
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={NARROW_COLUMN}>
          <StepHead body={words.body} title={words.title} />
          <div className={CARD_STACK}>
            <form
              className={CARD_CLASS}
              id={USERNAME_FORM}
              noValidate
              onSubmit={handleSubmit}
            >
              <UsernameField
                checking={form.checking}
                className="gap-4"
                enterKeyHint="next"
                hideLabel
                hint={form.hint}
                label={words.title}
                marked
                onChange={form.change}
                prefix={words.address}
                // the card's small address, as signed off
                prefixClassName="text-body-sm"
                value={form.draft}
              />
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {words.alternatives.length > 0 ? (
                  <Button
                    icon={shuffleGlyph}
                    onClick={form.another}
                    size="sm"
                    variant="tonal"
                  >
                    {words.another}
                  </Button>
                ) : null}
                <span className="text-caption text-pretty text-white/60">
                  {rulesHead}
                  <span className="whitespace-nowrap">{rulesTail}</span>
                </span>
              </div>
            </form>
            <UsernamePreview handle={handle} welcome={welcome} />
          </div>
        </main>
      </WelcomeScroll>
    </div>
  );
}
