import HowItWorksDrawing from '@/components/extension/HowItWorksDrawing';
import { HOW_IT_WORKS } from '@/components/extension/howItWorksWords';

/**
 * How it works in full (`passes-spec` §1.8), while nothing is connected:
 * the shipped drawing, top to bottom in the column, drawn on the server (no
 * chunk to load). It builds at once (`late`): nothing opens it.
 */
export default function RailHowItWorks() {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="mt-0.5 text-title-3">{HOW_IT_WORKS.title}</h2>
      <figure className="flex flex-col gap-3.5">
        <HowItWorksDrawing column late />
        <figcaption className="text-meta text-pretty text-white/80">
          {HOW_IT_WORKS.caption}
        </figcaption>
      </figure>
    </section>
  );
}
