import type { ClampFit } from '@/components/ui/fold/clampLayout';
import ReadMoreText from '@/components/ui/fold/ReadMoreText';

/** Below this many characters three lines of the sidebar always hold it */
const FIT: ClampFit = { base: 120 };

/**
 * TMDB's biography: three lines, Read more opens the whole of it in the
 * panel, the person's `name` under its heading on desktop
 */
export default function Bio({
  name,
  text,
}: Readonly<{ name: string; text: string }>) {
  return (
    <section aria-label="Biography">
      <ReadMoreText
        fit={FIT}
        subtitle={name}
        text={text}
        textClassName="text-body text-white/80"
        title="Biography"
      />
    </section>
  );
}
