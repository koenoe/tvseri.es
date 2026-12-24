'use client';

import { Component, createRef, type ReactNode } from 'react';

import { fitPanel } from './panelHeight';

type Props = Readonly<{
  children: ReactNode;
  className?: string;
  /** What changes the blocks above it */
  when: unknown;
}>;

/**
 * A block of the opened page that stays where the viewer sees it as `when`
 * changes what is above it: the scroll takes the difference, in the same
 * commit, so before a paint. The browser's own anchoring is off in the stack
 * (`pass.css`). `getSnapshotBeforeUpdate` sees the page as it
 * was, whatever made it change (a press, an Undo, a refused save).
 */
// biome-ignore lint/style/useReactFunctionComponents: no hook reads the page before a commit
export default class HoldsPlace extends Component<Props> {
  private readonly block = createRef<HTMLElement>();

  private top(): number | null {
    const block = this.block.current;
    // Put back meanwhile, the scroll is the stack's
    return block?.closest('[data-wallet="open"] [data-pass-page][data-on]')
      ? block.getBoundingClientRect().top
      : null;
  }

  override getSnapshotBeforeUpdate(before: Props): number | null {
    return before.when === this.props.when ? null : this.top();
  }

  override componentDidUpdate(
    _before: Props,
    _state: unknown,
    was: number | null,
  ) {
    const block = this.block.current;
    if (!block || was === null) {
      return;
    }
    fitPanel(block);
    const top = this.top();
    if (top === null || top === was) {
      return;
    }
    window.scrollBy({ behavior: 'instant', top: top - was });
  }

  override render() {
    const { children, className } = this.props;
    return (
      <section className={className} ref={this.block}>
        {children}
      </section>
    );
  }
}
