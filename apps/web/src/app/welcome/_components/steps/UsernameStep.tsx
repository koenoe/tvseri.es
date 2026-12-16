'use client';

import type { AppWelcome } from '@tvseri.es/schemas';
import { type FormEvent, useCallback } from 'react';

import Button from '@/components/ui/button/Button';
import { CARD_SURFACE } from '@/components/ui/card/cardStyles';
import UsernameField from '@/components/ui/field/UsernameField';
import { shuffleGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

import { RULES_CLASS, rulesLine } from '../../_lib/rulesLine';
import { USERNAME_FORM, type UsernameForm } from '../../_lib/useUsernameForm';
import { CARD_STACK, NARROW_COLUMN, USERNAME_CARD } from '../layout';
import StepHead from '../StepHead';
import WelcomeScroll from '../WelcomeScroll';
import UsernamePreview from './UsernamePreview';

const CARD_CLASS = cn(CARD_SURFACE, USERNAME_CARD);

/**
 * Step 4 (Username): keeps the generated handle or saves a new one, checked
 * live, with alternatives to cycle (Another one). The draft is the stage's
 * (`useUsernameForm`): the bar's Continue submits this form from outside.
 */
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
  const [rulesHead, rulesTail] = rulesLine(words.rules);
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={NARROW_COLUMN}>
          <StepHead body={words.body} title={words.title} />
          <div className={CARD_STACK}>
            <form
              className={CARD_CLASS}
              data-slot="welcome-username-card"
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
                <span className={RULES_CLASS}>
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
