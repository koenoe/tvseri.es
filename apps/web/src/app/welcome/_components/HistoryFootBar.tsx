'use client';

import { type ComponentProps, Suspense } from 'react';

import { footBeforeRead, type HistoryFoot } from '@/lib/welcome/historyFoot';

import type { WelcomeConnections } from '../_lib/types';
import useConnections from '../_lib/useConnections';
import ActionBar from './ActionBar';

type BarProps = Omit<
  ComponentProps<typeof ActionBar>,
  'emphasis' | 'label' | 'note'
>;

function FootBar({ foot, ...bar }: BarProps & Readonly<{ foot: HistoryFoot }>) {
  const emphasis = foot.primary ? 'primary' : 'glass';
  return (
    <ActionBar
      {...bar}
      emphasis={emphasis}
      label={foot.label}
      note={foot.line}
    />
  );
}

function ReadFootBar({
  connections,
  ...bar
}: BarProps &
  Readonly<{
    connections: WelcomeConnections | Promise<WelcomeConnections>;
  }>) {
  const { foot } = useConnections(connections);
  return <FootBar {...bar} foot={foot} />;
}

/**
 * The history step's bar: its leave and line are the server's
 * (`historyFoot`, read with the passes). Until they stream in, the bar
 * stands at once on a guess from what the page knew (`footBeforeRead`),
 * never a blank foot.
 */
export default function HistoryFootBar({
  connections,
  done,
  ...bar
}: BarProps &
  Readonly<{
    connections: WelcomeConnections | Promise<WelcomeConnections>;
    /** Something connected, as the page read it (`historyDone`) */
    done: boolean;
  }>) {
  const guess = footBeforeRead(done);
  const fallback = <FootBar {...bar} foot={guess} />;
  return (
    <Suspense fallback={fallback}>
      <ReadFootBar {...bar} connections={connections} />
    </Suspense>
  );
}
