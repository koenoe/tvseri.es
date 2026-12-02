'use client';

import { useEffect, useId } from 'react';

import { shieldGlyph } from '@/components/ui/icon/glyphs';

import KeyButton from './KeyButton';
import KeyRow from './KeyRow';
import SectionHead from './SectionHead';
import type { RemoteSection } from './types';

/**
 * The Admin row: a rule, the shield, the overline title and the note on
 * the right, then its keys in equal columns.
 */
export default function ExtraSection({
  section,
}: Readonly<{ section: RemoteSection }>) {
  const noteId = useId();
  const { onShow } = section;
  useEffect(() => {
    onShow?.();
  }, [onShow]);
  return (
    <>
      <SectionHead
        glyph={shieldGlyph}
        note={section.note}
        noteId={noteId}
        title={section.title}
      />
      {/* the drawn row is decoration; the note reaches screen readers as the group's description */}
      <KeyRow
        describedBy={section.note ? noteId : undefined}
        label={section.title}
      >
        {section.keys.map((key) => (
          <KeyButton key={key.id} {...key} />
        ))}
      </KeyRow>
    </>
  );
}
