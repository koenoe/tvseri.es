import { GLYPH_BY_NAME } from '@/components/ui/icon/glyphByName';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';

import { FACT_LOOK, type UpNextFact } from './upNextCopy';
import { UP_NEXT_FACTS } from './upNextLayout';

function Fact({ fact }: Readonly<{ fact: UpNextFact }>) {
  const look = FACT_LOOK[fact.kind];
  // what only a wide line has room for: a phone leaves it out
  const className = look.wideOnly ? 'max-md:hidden' : undefined;
  const tone = fact.highlight ? 'highlight' : undefined;
  return (
    <MetaItem className={className} icon={GLYPH_BY_NAME[look.icon]} tone={tone}>
      {fact.text}
    </MetaItem>
  );
}

/** Facts that don't fit drop whole from the end */
export default function UpNextFacts({
  facts,
}: Readonly<{ facts: ReadonlyArray<UpNextFact> }>) {
  return (
    <MetaRow className={UP_NEXT_FACTS} fit="drop" numbers="tabular">
      {facts.map((fact) => (
        <Fact fact={fact} key={fact.kind} />
      ))}
    </MetaRow>
  );
}
