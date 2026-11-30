// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HERO_PROMPT_SLOT } from '../hero/heroLayout';
import PromptCard from './PromptCard';

const ignore = () => {};
const ANSWERS = {
  onFinished: ignore,
  onNotNow: ignore,
  onStarting: ignore,
  onUpTo: ignore,
};

/** Tailwind's spacing step, 4px */
const STEP = 4;

/** A class's length in px: `h-8`, `h-[34px]`, `-inset-y-1.5`, `-inset-y-[5px]` */
const lengthOf = (classes: DOMTokenList, prefix: RegExp) => {
  for (const name of classes) {
    const match = prefix.exec(name);
    if (match?.[1]) {
      const value = match[1];
      return value.startsWith('[')
        ? Number.parseFloat(value.slice(1))
        : Number.parseFloat(value) * STEP;
    }
  }
  return 0;
};

/** Classes that move a box sideways on a phone: a margin or a left/right offset without an md+ prefix */
const PHONE_SIDEWAYS =
  /^(?:max-md:)?-?(?:m|mx|ml|mr|ms|me|left|right|inset-x)-/;

describe('PromptCard', () => {
  // On a phone the card sat 4px left of the 24px gutter (e06d7bb3f): its
  // slot pulled it out with `-mx-1`. Neither moves it sideways there.
  it('on a phone, sits on the page gutter: neither the card nor its slot moves it sideways', () => {
    render(<PromptCard answers={ANSWERS} seriesTitle="The Bear" />);

    const card = screen.getByRole('group', {
      name: 'Where are you in this series?',
    });
    const sideways = [...HERO_PROMPT_SLOT.split(' '), ...card.classList].filter(
      (name) => PHONE_SIDEWAYS.test(name),
    );
    expect(sideways).toEqual([]);
  });

  it.each(['Just starting', 'I’m up to…', 'Finished it all', 'Not now'])(
    'on a phone, %s is a 44px touch target around its smaller pill',
    (name) => {
      render(<PromptCard answers={ANSWERS} seriesTitle="The Bear" />);

      const { classList } = screen.getByRole('button', { name });
      expect(classList).toContain('max-md:after:absolute');
      const box = lengthOf(classList, /^h-(\[\d+px\]|\d+(?:\.\d+)?)$/);
      const reach = lengthOf(
        classList,
        /^max-md:after:-inset-y-(\[\d+px\]|\d+(?:\.\d+)?)$/,
      );
      expect(box).toBeLessThan(44);
      expect(box + 2 * reach).toBe(44);
    },
  );
});
