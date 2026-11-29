import type { ReactNode } from 'react';

import cn from '@/lib/cn';

/**
 * Chrome's own screens, drawn small, with the thing to press ringed in cyan.
 * Decoration (each step's line says what to do), in Chrome's dark-theme
 * colours rather than the site's.
 */

const RING = 'shadow-[0_0_0_2px_var(--color-cyan)]';
const CHROME_BUTTON =
  'inline-flex h-6.5 items-center whitespace-nowrap rounded-full bg-[#8ab4f8] px-3 text-[11px] font-semibold leading-6.5 text-[#202124]';
const CHROME_OUTLINE =
  'inline-flex h-5.5 items-center whitespace-nowrap rounded-full px-2.5 text-[10px] font-medium leading-5.5 text-[#8ab4f8] shadow-[inset_0_0_0_1px_#5f6368]';
const BAR_URL =
  'h-4.5 flex-1 overflow-hidden whitespace-nowrap rounded-full bg-[#1c1d20] px-2 font-mono text-[10px] font-medium leading-4.5 text-[#e8eaed]';
const CENTRED = 'absolute inset-0 flex items-center justify-center';
const CHROME_BUTTON_RINGED = cn(CHROME_BUTTON, RING);
const PUZZLE_RING = cn('flex rounded-6 p-0.5', RING);
const PIN_RING = cn('ml-auto flex rounded-6 p-0.5 text-cyan', RING);

function Drawn({
  children,
  size,
  stroke = 1.5,
}: Readonly<{ children: ReactNode; size: number; stroke?: number }>) {
  return (
    <svg
      className="block shrink-0"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={stroke}
      viewBox="0 0 24 24"
      width={size}
    >
      {children}
    </svg>
  );
}

const PUZZLE = (
  <>
    <rect height="7" rx="1.5" width="7" x="3" y="3" />
    <rect height="7" rx="1.5" width="7" x="14" y="3" />
    <rect height="7" rx="1.5" width="7" x="3" y="14" />
    <path d="M17.5 14v7M14 17.5h7" />
  </>
);

function Picture({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div
      aria-hidden="true"
      className="@container image-rim relative h-50 overflow-hidden rounded-12 bg-[#111516]"
    >
      {children}
    </div>
  );
}

function ChromeWindow({
  children,
  url,
  tool,
}: Readonly<{
  children?: ReactNode;
  url: string;
  /** Beside the address: the extensions button */
  tool?: ReactNode;
}>) {
  return (
    <div className="absolute inset-x-3 top-3 bottom-0 rounded-t-8 bg-[#202124] shadow-[0_0_0_1px_rgb(255_255_255/0.08)]">
      <div className="flex h-7 items-center gap-2 rounded-t-8 bg-[#2b2c2f] px-2 text-[#e8eaed]">
        <span className={BAR_URL}>{url}</span>
        {tool}
      </div>
      {children}
    </div>
  );
}

/** The extension's tile as Chrome lists it: the cyan dot on the ground */
function ExtensionTile() {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-[7px] bg-[#1c2223]">
      <span className="size-2 rounded-full bg-cyan" />
    </span>
  );
}

export function StorePicture() {
  return (
    <Picture>
      <ChromeWindow url="chromewebstore.google.com">
        <div className="flex items-center gap-2.5 px-3 py-4.5">
          <ExtensionTile />
          {/* the name gives way at 320px (with a classic scrollbar the card is
              a few px narrower): the button stays whole */}
          <span className="min-w-0 flex-1 truncate font-semibold text-[#e8eaed] text-[12px]">
            tvseri.es
          </span>
          <span className={cn(CHROME_BUTTON_RINGED, 'shrink-0')}>
            Add to Chrome
          </span>
        </div>
      </ChromeWindow>
    </Picture>
  );
}

export function AddExtensionPicture() {
  return (
    <Picture>
      <div className="absolute inset-x-3.5 top-5.5 rounded-10 bg-[#2b2c2f] p-3.5 text-[#e8eaed] text-[12px] leading-4.5 shadow-[0_8px_20px_rgb(0_0_0/0.5)]">
        <b className="mb-5.5 block font-semibold text-[13px]">
          Add “tvseri.es”?
        </b>
        <div className="flex justify-end gap-1.5">
          <span className={CHROME_OUTLINE}>Cancel</span>
          <span className={CHROME_BUTTON_RINGED}>Add extension</span>
        </div>
      </div>
    </Picture>
  );
}

export function PinPicture() {
  const puzzle = (
    <span className={PUZZLE_RING}>
      <Drawn size={14} stroke={1.8}>
        {PUZZLE}
      </Drawn>
    </span>
  );
  return (
    <Picture>
      <ChromeWindow tool={puzzle} url="tvseri.es">
        <div className="absolute top-8.5 right-2 w-40 rounded-8 bg-[#2b2c2f] p-1.5 shadow-[0_8px_16px_rgb(0_0_0/0.5)]">
          <div className="flex items-center gap-2 rounded-6 bg-white/6 p-1.5 text-[#e8eaed] text-[11px]">
            <ExtensionTile />
            tvseri.es
            <span className={PIN_RING}>
              <Drawn size={14} stroke={2}>
                <path d="M12 17v5M9 10.8V4h6v6.8l3 3.2v1H6v-1z" />
              </Drawn>
            </span>
          </div>
        </div>
      </ChromeWindow>
    </Picture>
  );
}

export function ConnectPicture() {
  return (
    <Picture>
      <div className={CENTRED}>
        <div className="flex w-41 flex-col items-center gap-3 rounded-16 bg-white/4 px-4 py-5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]">
          <span className="flex size-10 items-center justify-center rounded-[11px] bg-[#141414] text-white/60">
            <Drawn size={18} stroke={1.8}>
              <rect height="13" rx="3" width="19" x="2.5" y="8" />
              <path d="M7.5 3.5l4 4 5-5" />
            </Drawn>
          </span>
          <b className="whitespace-nowrap font-semibold text-[13px] text-white leading-4.5">
            Your service
          </b>
          <span className="mt-2.5 inline-flex h-7.5 items-center gap-1.5 rounded-full bg-white px-4 font-semibold text-[#171717] text-[12px] leading-7.5 shadow-[0_0_0_2px_rgb(0_255_255/0.55)]">
            <Drawn size={13} stroke={2}>
              <path d="M9 7V2M15 7V2M6 7h12v4a6 6 0 0 1-12 0V7zM12 17v5" />
            </Drawn>
            Connect
          </span>
        </div>
      </div>
    </Picture>
  );
}
