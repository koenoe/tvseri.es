import ArrowText from './ArrowText';

export type NumberedStepsLayout = Readonly<{
  item: string;
  list: string;
  text: string;
}>;

const NUMBER =
  'flex size-6 items-center justify-center rounded-full bg-white/10 text-caption';

export default function NumberedSteps({
  layout,
  lines,
}: Readonly<{ layout: NumberedStepsLayout; lines: ReadonlyArray<string> }>) {
  return (
    <ol className={layout.list}>
      {lines.map((line, index) => (
        <li className={layout.item} key={line}>
          <span className={NUMBER}>{index + 1}</span>
          <span className={layout.text}>
            <ArrowText text={line} />
          </span>
        </li>
      ))}
    </ol>
  );
}
