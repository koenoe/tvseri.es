import { getGoDeeper } from '@/app/(site)/_discover/data/goDeeper';
import { ruleGlyph } from '@/components/ui/icon/glyphs';
import Row from '@/components/ui/row/Row';
import RowError from '@/components/ui/row/RowError';
import { isUnavailable } from '@/lib/cache/unavailable';
import { DISCOVER_SECTIONS } from '@/lib/discover/hubCopy';
import GoDeeperCard from './GoDeeperCard';

export const GO_DEEPER_ID = DISCOVER_SECTIONS.goDeeper.id;

/** The row's title and the line under it, shared with its skeleton */
export const GO_DEEPER_HEADING = {
  description: DISCOVER_SECTIONS.goDeeper.description,
  descriptionGlyph: ruleGlyph,
  title: DISCOVER_SECTIONS.goDeeper.title,
} as const;

/**
 * The API leaves out a card whose shows repeat today's Essentials (in Network,
 * further down). Desktop pages them with the arrows; phones swipe one card at a
 * time.
 */
export default async function GoDeeper() {
  const goDeeper = await getGoDeeper();
  if (isUnavailable(goDeeper)) {
    return (
      <RowError
        id={GO_DEEPER_ID}
        look="hub"
        state="unavailable"
        tiles="card"
        {...GO_DEEPER_HEADING}
      />
    );
  }
  const { cards } = goDeeper;
  if (!cards.length) {
    return null;
  }
  return (
    <Row
      id={GO_DEEPER_ID}
      look="hub"
      name={GO_DEEPER_ID}
      tiles="card"
      {...GO_DEEPER_HEADING}
    >
      {cards.map((card) => {
        const cardId = `${card.kind}-${card.to.id}`;
        return <GoDeeperCard card={card} key={cardId} />;
      })}
    </Row>
  );
}
