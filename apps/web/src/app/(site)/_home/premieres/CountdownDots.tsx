import { dotLabels } from '@/components/ui/dots/dotLabels';
import PageDots from '@/components/ui/dots/PageDots';

import { COUNTDOWN_DOTS } from './countdownLayout';

/** What a premiere's dot says (only these fields reach the client) */
export type CountdownDot = Readonly<{
  /** "In 3 days": said with the title */
  label: string;
  title: string;
}>;

/**
 * The Countdown's switch: the shared page dots (`PageDots`, solid), one per
 * premiere, its title over it on hover and said with its day.
 */
export default function CountdownDots({
  current,
  dots,
  onChoose,
  onWarm,
}: Readonly<{
  current: number;
  dots: ReadonlyArray<CountdownDot>;
  onChoose: (index: number) => void;
  /** first hover or focus: mount the other backdrops */
  onWarm: () => void;
}>) {
  const titles = dots.map((dot) => dot.title);
  const labels = dotLabels(dots.map((dot) => `${dot.title}, ${dot.label}`));
  return (
    <div className={COUNTDOWN_DOTS}>
      <PageDots
        current={current}
        label="Next premieres"
        labels={labels}
        onIntent={onWarm}
        onSelect={onChoose}
        tipAlign="start-until-lg"
        titles={titles}
      />
    </div>
  );
}
