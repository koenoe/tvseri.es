/**
 * The HBO Max mark (HBO over "max", since the 2025 rename), from the
 * wordmark hbomax.com draws in its own pages (the Disney+, Hulu and HBO Max
 * bundle's lockup), the mark its app icon carries white on black. One
 * colour, so it takes the ink; the viewBox is cropped to the mark. The
 * extension's popup draws the same paths
 * (`apps/extension/icons/services/hbomax.svg`). Decorative: the app's name
 * is the card's heading.
 */
export default function HboMaxLogo({
  className,
}: Readonly<{ className: string }>) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="currentColor"
      viewBox="1063.4 60.4 278.4 200.7"
    >
      <path d="M1114.6 104h-19.8V62.3h-31.4v112.2h31.4V131h19.8v43.5h30.5V62.3h-30.5z" />
      <path d="M1284.8 60.4a57 57 0 0 0-51.4 32.4c0-14-13.8-30.5-30-30.5h-52v112.2h48.5c19.6 0 33.5-17 33.5-31.5 4.5 9.2 20 32 51.4 32s57-26 57-57.5c0-32.1-25.6-57-57-57.1m-89 88h-15.4v-19h15.5c4.5 0 8 4.4 8 9.5s-3.6 9.5-8 9.5Zm.1-42.2h-15.4v-19h15.4c4.5 0 8 4.5 8 9.5s-3.5 9.5-8 9.5m20.6 11.3a24 24 0 0 0 11.5-7 52 52 0 0 0 0 15.6c-2.3-3.7-8-8.1-11.5-8.6m68.3 28.6a28.6 28.6 0 1 1 0-57.2 28.6 28.6 0 0 1 0 57.2" />
      <path d="M1284.8 95a22.5 22.5 0 1 0 0 45 22.5 22.5 0 0 0 0-45" />
      <path d="M1145 188c-9 0-18.7 7.7-24 12.5-2.7-8.3-8.5-12.5-19.1-12.5-8.1 0-16.5 6-22 10.8v-9.1h-16.3v70.8h16.3v-47.4c5.3-4.7 13-10.4 18.8-10.4 6.9 0 8 5.3 8 14.2v43.6h16.3v-47.3c5.2-4.7 13-10.5 18.8-10.5 6.9 0 8 5.3 8 14.2v43.6h16.4V217c0-19.4-5.3-28.9-21.3-28.9Z" />
      <path d="M1302.5 224.1a199 199 0 0 0 29-34.4h-20.7a124 124 0 0 1-18.6 23.8 107 107 0 0 1-18.7-23.8h-20.6a199 199 0 0 0 29 34.4 211 211 0 0 0-30.8 36.4h20.6c5.6-9.4 12.4-17.4 20.4-25.6a135 135 0 0 1 20.5 25.6h20.6q-13.6-20.2-30.7-36.4" />
      <path d="M1230.7 189.7h-.4v8.5a30 30 0 0 0-23.3-10.5c-19 0-34.8 16.4-34.8 36.7s15.8 36.7 34.8 36.7q13.9.1 23.3-10.5v10h16.4v-71zm-6.3 49.7a21 21 0 0 1-23.5 4.6 21.3 21.3 0 0 1-7.3-34.8q6.5-6.4 15.3-6.4c8.8 0 11 2 15.3 6.2q6.3 6 6.3 16 0 8.4-6.1 14.4" />
    </svg>
  );
}
