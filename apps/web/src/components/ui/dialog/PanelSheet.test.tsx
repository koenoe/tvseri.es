// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import PanelSheet from './PanelSheet';

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
  // jsdom has no showModal/close: stand in for the browser's part
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

const ignore = () => {};

/** The panel: the dialog's box that holds the header */
const panelOf = (name: string): HTMLElement => {
  const header = screen.getByRole('dialog', { name }).querySelector('header');
  if (!header?.parentElement) {
    throw new Error('no panel');
  }
  return header.parentElement;
};

describe('PanelSheet', () => {
  it('is named by its title and carries the subtitle under it', () => {
    render(
      <PanelSheet
        onOpenChange={ignore}
        open
        phoneHeight="tall"
        subtitle="The Bear · 311 people"
        title="All cast & crew"
      >
        body
      </PanelSheet>,
    );
    const sheet = screen.getByRole('dialog', { name: 'All cast & crew' });
    expect(sheet.querySelector('header p')?.textContent).toBe(
      'The Bear · 311 people',
    );
    expect(sheet.textContent).toContain('body');
  });

  it('a tall sheet is always 80% of a phone screen', () => {
    render(
      <PanelSheet onOpenChange={ignore} open phoneHeight="tall" title="Cast">
        body
      </PanelSheet>,
    );
    const classes = panelOf('Cast').classList;
    expect(classes).toContain('max-md:h-[80dvh]');
    expect(classes).not.toContain('max-md:max-h-[80dvh]');
  });

  it('a fit sheet is as tall as its content, up to 80% of a phone screen', () => {
    render(
      <PanelSheet onOpenChange={ignore} open phoneHeight="fit" title="Synopsis">
        A short synopsis.
      </PanelSheet>,
    );
    const classes = panelOf('Synopsis').classList;
    expect(classes).toContain('max-md:max-h-[80dvh]');
    expect(classes).not.toContain('max-md:h-[80dvh]');
    // the side panel stays the full height from md
    expect(classes).toContain('md:h-dvh');
  });

  it('a divider under the header at both widths, edge to edge on a phone', () => {
    render(
      <PanelSheet onOpenChange={ignore} open phoneHeight="tall" title="Cast">
        body
      </PanelSheet>,
    );
    const header = panelOf('Cast').querySelector('header');
    const classes = header?.classList;
    expect(classes).toContain('border-b');
    expect(classes).toContain('border-white/8');
    expect(classes).not.toContain('md:border-b');
    // the phone sheet's gutter is the panel's padding: the line spans it
    expect(classes).toContain('max-md:-mx-gutter');
    expect(classes).toContain('max-md:px-gutter');
  });
});
