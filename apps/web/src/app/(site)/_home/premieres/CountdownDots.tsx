import { dotLabels } from '@/components/ui/dots/dotLabels';
import PageDots from '@/components/ui/dots/PageDots';

/** What a premiere's dot says (only these fields reach the client) */
export type CountdownDot = Readonly<{
  /** "In 3 days": said with the title */
  label: string;
  title: string;
}>;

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
  // Top right on a card that clips: the title opens below, at the end
  return (
    <PageDots
      current={current}
      label="Next premieres"
      labels={labels}
      onIntent={onWarm}
      onSelect={onChoose}
      tipAlign="end"
      tipSide="below"
      titles={titles}
    />
  );
}
