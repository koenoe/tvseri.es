import { BLOCK } from '@/components/connections/pass/pageGroups';
import { didNotLoad } from '@/components/ui/error/unavailableCopy';
import RefreshRetry from '@/components/ui/row/RefreshRetry';
import { REVIEW_WORDS } from '@/lib/connections/review/words';

const CLASSES = `${BLOCK} flex min-h-14 items-center justify-between gap-3 py-2.5`;

/** The head counts entries whose list didn't come: said where it would be */
export default function ReviewFailed() {
  const title = didNotLoad(REVIEW_WORDS.title);
  return (
    <section className={CLASSES}>
      <h3 className="text-body-sm font-medium">{title}</h3>
      <RefreshRetry />
    </section>
  );
}
