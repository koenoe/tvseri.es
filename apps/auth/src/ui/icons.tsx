/** @jsxImportSource hono/jsx */
import { LOGO_PATH, LOGO_VIEWBOX } from '@tvseri.es/constants';
import type { Child } from 'hono/jsx';
import type { JSX } from 'hono/jsx/jsx-runtime';

// The site's icon set: 24px grid, 2px round strokes, sized by the caller's class.

function Line({ children, size }: Readonly<{ children: Child; size: number }>) {
  return (
    <svg
      aria-hidden="true"
      class="ico"
      fill="none"
      height={size}
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="2"
      viewBox="0 0 24 24"
      width={size}
    >
      {children}
    </svg>
  );
}

export const CloseIcon = () => (
  <Line size={16}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Line>
);

export const InboxIcon = () => (
  <Line size={16}>
    <path d="M22 12h-6l-2 3h-4l-2-3H2" />
    <path d="M5.45 5.11 2 12v5a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-5l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
  </Line>
);

export const WarnIcon = () => (
  <Line size={16}>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3zM12 9v4" />
    <circle cx="12" cy="17" fill="currentColor" r="1.1" stroke="none" />
  </Line>
);

export const KeyIcon = () => (
  <Line size={16}>
    <path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" />
    <circle cx="16.5" cy="7.5" fill="currentColor" r=".5" />
  </Line>
);

export const InfoIcon = () => (
  <Line size={16}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4M12 8h.01" />
  </Line>
);

export const ClockIcon = () => (
  <Line size={16}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </Line>
);

export const CheckIcon = () => (
  <Line size={16}>
    <path d="M20 6 9 17l-5-5" />
  </Line>
);

export const RefreshIcon = () => (
  <Line size={16}>
    <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8M21 3v5h-5" />
  </Line>
);

export const HomeIcon = () => (
  <Line size={16}>
    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  </Line>
);

export const LockIcon = () => (
  <Line size={13}>
    <rect height="10" rx="2" width="14" x="5" y="11" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Line>
);

export const ExternalIcon = () => (
  <Line size={13}>
    <path d="M7 17 17 7M8 7h9v9" />
  </Line>
);

export const Spinner = () => (
  <svg
    aria-hidden="true"
    class="a-spin"
    fill="none"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-width="2"
    viewBox="0 0 24 24"
  >
    <path d="M21 12a9 9 0 1 1-6.2-8.56" />
  </svg>
);

export const Logo = () => (
  <svg
    aria-label="tvseri.es"
    fill="currentColor"
    height="18"
    role="img"
    viewBox={LOGO_VIEWBOX}
    width="93.0"
  >
    <g transform="scale(1 -1)">
      <path d={LOGO_PATH} />
    </g>
  </svg>
);

/** Provider marks: Google's full-colour G untouched (its branding rules) */
export const PROVIDER_ICONS: Readonly<Record<string, () => JSX.Element>> = {
  apple: () => (
    <svg aria-hidden="true" class="g" fill="currentColor" viewBox="0 0 24 24">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  ),
  google: () => (
    <svg aria-hidden="true" class="g" viewBox="0 0 24 24">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  ),
};
