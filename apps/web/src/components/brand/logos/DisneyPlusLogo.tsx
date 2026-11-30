/**
 * A plain mark for Disney+: an arc over a plus. Simple-icons carries no
 * Disney+ icon (Disney had it removed), and the wordmark isn't ours to
 * redraw. The extension's popup draws the same mark
 * (`apps/extension/icons/services/disney.svg`). Decorative: the app's name
 * is the card's heading.
 */
export default function DisneyPlusLogo({
  className,
}: Readonly<{ className: string }>) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2.4"
      viewBox="0 0 24 24"
    >
      <path d="M2.5 17C5 9.5 12 5.5 19.5 8.5" />
      <path d="M17 12v7m-3.5-3.5h7" />
    </svg>
  );
}
