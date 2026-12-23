import { FEATURES } from '../../../../../../e2e/fixtures/home/feature.ts';
import Feature from '../../../_home/feature/Feature';
import { FeatureSkeleton } from '../../../_home/Skeletons';

/** Each feature of the day through the dispatcher, in its own `id`, and its placeholder beside the loaded card */
const KINDS = ['stills', 'archive', 'did-you-know', 'countdown'] as const;

/** What the day draws: the stills the fixture has, else the Countdown's three premieres */
const ghostCount = (kind: (typeof KINDS)[number]) => {
  const feature = FEATURES[kind];
  return feature?.kind === 'stills' ? feature.stills.length : 3;
};

/**
 * The feature of the day, every kind with the sample data (Mon 9 stills,
 * Tue 10 archive, Wed 11 Did you know, the Countdown).
 * Then the placeholders of the kinds that carry their label inside or keep
 * room for their longest text: on Home they only show when the API is slow,
 * so their boxes are compared with the loaded card's here
 * (`e2e/placeholders-home.spec.ts`).
 */
export default function FeaturePreview() {
  return (
    <>
      {KINDS.map((kind) => {
        const feature = FEATURES[kind];
        const anchor = `feature-${kind}`;
        return feature ? (
          <div id={anchor} key={kind}>
            <Feature feature={feature} />
          </div>
        ) : null;
      })}
      {KINDS.map((kind) => {
        const anchor = `feature-ghost-${kind}`;
        const count = ghostCount(kind);
        return (
          <div id={anchor} key={kind}>
            <FeatureSkeleton count={count} kind={kind} />
          </div>
        );
      })}
    </>
  );
}
