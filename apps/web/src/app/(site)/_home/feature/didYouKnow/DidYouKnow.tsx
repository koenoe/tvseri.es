import type { Feature } from '@tvseri.es/schemas';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { deckCopy } from '@/lib/home/didYouKnowFacts';
import { MomentFrame } from '../Moment';
import FactDeck from './FactDeck';
import FactSlide from './FactSlide';

type DidYouKnowFeature = Extract<Feature, Readonly<{ kind: 'did-you-know' }>>;

export default function DidYouKnow({
  feature,
}: Readonly<{ feature: DidYouKnowFeature }>) {
  const copy = deckCopy(feature.facts);
  const sentences = copy.map((one) => one.text);
  const titles = feature.facts.map((fact) => fact.series.title);
  const slides = feature.facts.map((fact, index) => (
    <FactSlide copy={copy[index]!} fact={fact} key={fact.series.id} />
  ));
  return (
    <MomentFrame name="feature">
      <div className={PAGE_COLUMN}>
        <FactDeck sentences={sentences} slides={slides} titles={titles} />
      </div>
    </MomentFrame>
  );
}
