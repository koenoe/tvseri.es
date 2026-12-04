'use client';

import type { SeriesCirclePerson } from '@tvseri.es/schemas';

import { LIST } from '@/components/circle/rowBoxes';
import { SHEET_SECTION_TITLE } from '@/components/ui/dialog/dialogStyles';
import PanelSheet from '@/components/ui/dialog/PanelSheet';
import cn from '@/lib/cn';
import CircleSheetRow from './CircleSheetRow';
import { circleGroups } from './circleRules';

/** The rows are cards with their own padding: the name sits on the text edge with no bleed */
const SECTION_TITLE = cn(SHEET_SECTION_TITLE, 'pt-5 pb-2.5');

const SUBTITLE = 'People you follow, closest taste match first';

/**
 * Your circle's sheet: everyone you follow who has the show, grouped by
 * what they do with it (Likes it, Watching, Up to date, Finished, Wants to watch),
 * closest taste match first within each, the group's name staying at the
 * top while its rows scroll under it. Opened by "+N in your circle"
 * (`CircleSheetTrigger`); its people came with the page, so it never loads.
 */
export default function CircleSheet({
  onOpenChange,
  open,
  people,
  title,
}: Readonly<{
  onOpenChange: (open: boolean) => void;
  open: boolean;
  people: ReadonlyArray<SeriesCirclePerson>;
  /** the show's title */
  title: string;
}>) {
  const groups = circleGroups(people);
  const sheetTitle = `Your circle · ${title}`;
  return (
    <PanelSheet
      onOpenChange={onOpenChange}
      open={open}
      phoneHeight="fit"
      subtitle={SUBTITLE}
      title={sheetTitle}
    >
      {groups.map((group) => (
        <section key={group.state}>
          <h3 className={SECTION_TITLE}>{group.label}</h3>
          <ul className={LIST}>
            {group.people.map((person) => (
              <CircleSheetRow key={person.id} person={person} />
            ))}
          </ul>
        </section>
      ))}
    </PanelSheet>
  );
}
