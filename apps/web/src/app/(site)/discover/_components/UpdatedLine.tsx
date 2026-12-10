import { calendarGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import { isUnavailable } from '@/lib/cache/unavailable';
import { getGoDeeper } from '@/lib/discover/data/goDeeper';
import { updatedLine } from '@/lib/discover/hubFormat';

/** "Updated Nov 10": the day today's rows were picked for */
export default async function UpdatedLine() {
  const goDeeper = await getGoDeeper();
  if (isUnavailable(goDeeper)) {
    return null;
  }
  return <MetaItem icon={calendarGlyph}>{updatedLine(goDeeper.date)}</MetaItem>;
}
