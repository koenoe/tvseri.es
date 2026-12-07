'use client';

import {
  type CSSProperties,
  type MouseEvent,
  memo,
  type PointerEvent,
  useCallback,
  useRef,
  useState,
} from 'react';

import Face, { type FaceLook } from '@/components/ui/faces/Face';
import cn from '@/lib/cn';
import personPath from '@/lib/routing/personPath';

import type { CreditPerson } from '@/lib/series/episodeCredits';

type Props = Readonly<{
  label: string;
  people: ReadonlyArray<CreditPerson>;
  /** 88px guest faces, or the 60px "Starring" row. */
  size: 'large' | 'small';
  className?: string;
}>;

const LABEL =
  'text-[11px] font-semibold uppercase leading-[normal] tracking-[0.16em] text-white/60 max-[56rem]:leading-5 max-[56rem]:tracking-[0.08em]';

const PHOTO =
  'block rounded-full border-2 border-white object-cover shadow-tile-deep transition-transform duration-180 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:scale-115 group-focus-visible:scale-115 group-focus-visible:outline-2 group-focus-visible:outline-white group-focus-visible:outline-offset-2 group-data-revealed:scale-115 max-lg:min-[56rem]:size-[60px] max-[56rem]:size-(--phone-face) max-[56rem]:shadow-none';

/**
 * Below `56rem` no space is held under the faces, so a tapped face's name can
 * land on the watch row: a tighter, darker shadow there keeps it readable
 */
const EPISODE_CAPTION: Omit<FaceLook, 'photo' | 'sizes'> = {
  caption:
    'pointer-events-none absolute top-[calc(100%+14px)] left-1/2 flex -translate-x-1/2 -translate-y-[15px] flex-col items-center gap-1 whitespace-nowrap text-center opacity-0 transition-[opacity,translate] duration-180 ease-[cubic-bezier(0.2,0.8,0.2,1)] [text-shadow:0_1px_8px_rgb(0_0_0/0.8)] group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 group-data-revealed:translate-y-0 group-data-revealed:opacity-100 max-[56rem]:group-first:left-0 max-[56rem]:group-first:translate-x-0 max-[56rem]:group-first:items-start max-[56rem]:group-last:right-0 max-[56rem]:group-last:left-auto max-[56rem]:group-last:translate-x-0 max-[56rem]:group-last:items-end max-[56rem]:[text-shadow:0_1px_2px_rgb(0_0_0/0.9),0_0_14px_rgb(0_0_0/0.95)]',
  link: 'group relative z-0 -mr-3 flex flex-col items-center outline-none hover:z-10 focus-visible:z-10 data-revealed:z-10 lg:-mr-4 max-[56rem]:mr-0 max-[56rem]:-ml-3',
  name: 'font-semibold text-[14px] leading-[18px]',
  role: 'text-[12px] text-white/65 leading-4',
  size: 88,
};

const GUEST_FACE: FaceLook = {
  ...EPISODE_CAPTION,
  photo: `${PHOTO} size-[88px]`,
  sizes: '88px',
};

const STARRING_FACE: FaceLook = {
  ...EPISODE_CAPTION,
  photo: `${PHOTO} size-[60px]`,
  sizes: '60px',
};

/** A tap that reveals first is the row's (`onClick`) */
function EpisodeFace({
  look,
  onClick,
  onPointerDown,
  person,
  revealed,
}: Readonly<{
  look: FaceLook;
  onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  person: CreditPerson;
  revealed: boolean;
}>) {
  const label = `${person.name} as ${person.character}`;
  const href = personPath(person.id, person.slug);
  return (
    <Face
      alt=""
      data-person={person.id}
      data-revealed={revealed ? '' : undefined}
      href={href}
      image={person.image}
      label={label}
      look={look}
      name={person.name}
      onClick={onClick}
      onPointerDown={onPointerDown}
      role={person.character}
    />
  );
}

/**
 * Hover or focus brings one forward (scale 1.15) and fades its name and
 * character in below, like the show page's cast. On touch the first tap reveals
 * the name and the second opens the person.
 */
function EpisodeFaces({ className, label, people, size }: Props) {
  const [revealed, setRevealed] = useState<number | null>(null);
  const touch = useRef(false);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    touch.current = event.pointerType === 'touch';
  }, []);

  const onClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      const id = Number(event.currentTarget.dataset.person);
      if (touch.current && revealed !== id) {
        event.preventDefault();
        setRevealed(id);
      }
    },
    [revealed],
  );

  if (people.length === 0) {
    return null;
  }

  const rowClasses = cn(
    'flex pr-4 max-[56rem]:pb-0 max-[56rem]:pl-3',
    size === 'large' ? 'pb-6 lg:pb-[46px]' : 'pb-10',
  );
  const look = size === 'large' ? GUEST_FACE : STARRING_FACE;
  // Phones: up to 60px, smaller so every face fits the width.
  const rowStyle = {
    '--phone-face': `min(60px, calc((100vw - 40px + ${12 * (people.length - 1)}px) / ${people.length}))`,
  } as CSSProperties;
  const columnClasses = cn(
    'mt-1.5 flex flex-col gap-2.5 lg:gap-3 max-[56rem]:mt-2',
    className,
  );

  return (
    <div className={columnClasses}>
      <span className={LABEL}>{label}</span>
      <div className={rowClasses} style={rowStyle}>
        {people.map((person) => {
          const isRevealed = revealed === person.id;
          return (
            <EpisodeFace
              key={person.id}
              look={look}
              onClick={onClick}
              onPointerDown={onPointerDown}
              person={person}
              revealed={isRevealed}
            />
          );
        })}
      </div>
    </div>
  );
}

const MemoEpisodeFaces = memo(EpisodeFaces);
MemoEpisodeFaces.displayName = 'EpisodeFaces';
export default MemoEpisodeFaces;
