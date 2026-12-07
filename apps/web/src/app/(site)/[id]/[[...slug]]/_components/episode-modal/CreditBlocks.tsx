import TileLink from '@/components/ui/tile/TileLink';
import { PERSON_PREFETCH } from '@/components/ui/tile/tilePrefetch';
import personPath from '@/lib/routing/personPath';

import type { RollBlock } from '@/lib/series/episodeCredits';

/**
 * The roll draws them twice so the loop has no seam; the copy is hidden from
 * assistive tech and the tab order.
 */
export default function CreditBlocks({
  blocks,
  copy,
}: Readonly<{ blocks: ReadonlyArray<RollBlock>; copy?: boolean }>) {
  const tabIndex = copy ? -1 : undefined;
  const hidden = copy || undefined;
  return (
    <div
      aria-hidden={hidden}
      className="flex flex-col items-stretch gap-8 pt-[120px] lg:gap-11 lg:pt-[300px] max-[56rem]:gap-4 max-[56rem]:pt-8"
    >
      {blocks.map((block) => {
        return (
          <div
            className="flex flex-col items-center gap-2 text-center lg:gap-2.5 max-[56rem]:gap-1.5"
            key={block.role}
          >
            <span className="text-[11px] font-semibold uppercase leading-[normal] tracking-[0.16em] text-white/60 max-[56rem]:leading-5 max-[56rem]:tracking-[0.08em]">
              {block.role}
            </span>
            {block.kind === 'names' ? (
              <span className="flex flex-col items-center gap-2 lg:gap-2.5 max-[56rem]:block">
                {block.people.map((person, index) => {
                  const href = personPath(person.id, person.slug);
                  return (
                    <span key={person.id}>
                      {index > 0 ? (
                        <span className="min-[56rem]:hidden">, </span>
                      ) : null}
                      <TileLink
                        className="font-medium text-[16px] leading-[22px] hover:underline lg:text-[19px] lg:leading-[26px] max-[56rem]:font-normal max-[56rem]:text-body-sm"
                        href={href}
                        prefetchOn={PERSON_PREFETCH}
                        tabIndex={tabIndex}
                      >
                        {person.name}
                      </TileLink>
                    </span>
                  );
                })}
              </span>
            ) : (
              <div className="grid w-full grid-cols-2 gap-x-4 gap-y-1.5 lg:gap-x-6 lg:gap-y-2 max-[56rem]:gap-y-1">
                {block.people.map((person) => (
                  <PairRow
                    key={person.id}
                    person={person}
                    tabIndex={tabIndex}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function PairRow({
  person,
  tabIndex,
}: Readonly<{
  person: Extract<RollBlock, { kind: 'pairs' }>['people'][number];
  tabIndex: number | undefined;
}>) {
  const href = personPath(person.id, person.slug);
  return (
    <>
      <TileLink
        className="text-right font-medium text-[14px] text-white/60 leading-[20px] hover:underline lg:text-[16px] lg:leading-[22px] max-[56rem]:text-body-sm"
        href={href}
        prefetchOn={PERSON_PREFETCH}
        tabIndex={tabIndex}
      >
        {person.name}
      </TileLink>
      <span className="text-left text-[14px] text-white/60 leading-[20px] lg:text-[16px] lg:leading-[22px] max-[56rem]:text-body-sm">
        {person.character}
      </span>
    </>
  );
}
