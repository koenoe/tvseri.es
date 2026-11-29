'use client';

import PanelSheet from '@/components/ui/dialog/PanelSheet';

import paragraphs from './paragraphs';

/**
 * A long text read whole (`ReadMoreText`) in the side panel the cast & crew
 * use (`PanelSheet`): headed by what the text is ("Synopsis", "Biography")
 * and, on desktop, whose (`subtitle`); a bottom sheet as tall as the text on
 * phones, up to 80% of the screen. Its paragraphs kept apart. Loaded with
 * the first Read more.
 */
export default function TextSheet({
  onOpenChange,
  open,
  restoreFocus,
  subtitle,
  text,
  title,
}: Readonly<{
  onOpenChange: (open: boolean) => void;
  open: boolean;
  /** Read more, also for an opening from a tap on the text */
  restoreFocus: () => HTMLElement | null;
  subtitle: string;
  text: string;
  title: string;
}>) {
  const parts = paragraphs(text);
  return (
    <PanelSheet
      onOpenChange={onOpenChange}
      open={open}
      phoneHeight="fit"
      restoreFocus={restoreFocus}
      subtitle={subtitle}
      title={title}
    >
      {/* the cast list's first heading sits as far under the header */}
      <div className="flex flex-col gap-4 pt-4 md:pt-6">
        {parts.map((part, index) => (
          <p className="m-0 text-pretty text-body text-white/80" key={index}>
            {part}
          </p>
        ))}
      </div>
    </PanelSheet>
  );
}
