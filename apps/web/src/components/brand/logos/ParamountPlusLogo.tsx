/**
 * The Paramount+ mark (the mountain under its arc of stars, on its dome),
 * traced from the app icon paramountplus.com's web manifest serves:
 * https://www.paramountplus.com/assets/images/paramount-plus-app-store-logo-512.png
 * (white on #0064ff; simple-icons' mark is the older mountain). One colour,
 * so it takes the ink; the viewBox is cropped to the mark. The extension's
 * popup draws the same path (`apps/extension/icons/services/paramount.svg`).
 * Decorative: the app's name is the card's heading.
 */
export default function ParamountPlusLogo({
  className,
}: Readonly<{ className: string }>) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="currentColor"
      viewBox="0 0 371.5 303.7"
    >
      <path
        d="M172.1 .2l26-.2l17 1.9l11 2.2l23 6.7l15 6.2l13 6.8l21 14l12 10l10.5 10.4l7.9 9l9.9 13l12 20l10 23l4.1 13l3.9 17l2 14l1 15l-1 25l-4.2 24l-6.7 22l-11 24l-13.4 20.6l-6-3.2l-6-5.4l-28.6-35l-26.4-30.2l-9-7.2l-9-4.2l-2-1.6l-39.6-69.8l-7.4-7.5l-11-7.7l-2-.3l-3 1l-8.5 6.5l-17.1 24l-8.6 7l-55.4 71l-9.4 6l-35.5 46l-6.5 6.4l-6 3.8l-2 .3l-7.3-10.5l-6.9-12l-10.3-23l-6.6-22l-4.1-25l-.8-22l1.8-23l3.9-20l7.1-22l9.8-21l14-22l11.4-14l8-8.4l11-9.9l19-14l14-8.2l22-9.8l24-7zM185.4 20.2l.7-.8l4 11.2l10 0l1.4 .6l-9.2 7l3.1 10l-.3 1.4l-9-6.7l-10.3 6.3l3.6-11l-9.3-7l11.8-1zM134.1 28.2l1-.1l5.9 8.1l1.1 .5l9-2.9l1.6 .4l-6.3 9l6.2 9l0 1l-10.5-3.3l-7 8.8l-1-.5l0-10l-.6-1l-10.6-4l11.1-4zM236.4 28.2l.7-.6l.3 .6l.1 11l11 4l-10.5 4l-.9 12.2l-7-9.2l-1-.3l-10.2 3.3l6.2-10l-6.5-9l1.5-.4l10 2.9zM88 51.2l10.1 6.6l8-5.9l1-.6l.4 .9l-2.7 8l-.2 3l8.3 6l-.8 1l-10 0l-4 11.2l-1.1-1.2l-2.8-9l-1.1-1l-10 0l-.5-1l8.7-7zM263.9 52.2l.2-1l9 6.5l1 0l8-5.8l1-.5l.4 .8l-2.7 8l-.2 3l8.2 6l-.7 1l-10 0l-4 10.8l-1.1-.8l-2.9-9l-1-1l-10 0l-.5-1l8.6-7zM68.7 83.2l1.1 0l.4 11l11.2 4l-11.1 4l-.5 11l-.7 .5l-7-9l-8 2.8l-2 .5l-.5-.8l6.2-9l-6.2-9l.5-.7l10 3.2l1-.5zM301.6 83.2l.5-.7l7 9.2l9-3l1.8 .5l-6.3 9l6.5 10.1l-11-3.6l-7 9.3l-.9-11.8l-11.1-4l11.3-4zM42.8 124.2l.3-.5l1.1 1.5l2.9 9l12.3 1l-9.3 7l3 11.3l-10-6.2l-8.1 5.9l-.9 .5l-.5-.5l3.1-11l-9.2-7l11.6-.4zM327.6 124.2l.5-.6l.5 .6l3.5 10.5l11.9 .5l-9.3 7l2.9 10l-.5 1.5l-9-6.6l-9 6.6l-.8-.5l3.2-11l-9.3-7l11.9-.6zM182.9 148.2l1.2-1l1 .6l8.5 7.4l46.1 80l1.7 0l0-4l.7-1.2l10.5 6.2l22.8 25l35.3 42l-18.6 .4l-23-.8l-12.7-19.6l-13-16l-3.3-3l-2 2l9.3 25l.9 6l-1.2 3.5l-13-1.2l-25-4.7l-.9 .4l1.4 8l-.5 .5l-32.5-.5l-.9-9l1.1-8l3.9-13l8.8-21l-.2-1l-8.2-3.2l-9-2l-24.5-.8l19-44l-.1-4l-3.8-3zM30.9 171.2l7.2 9.3l11.4-3.3l-6.7 10l6.6 9l-.3 .5l-11-3l-7 9.2l-.5-11.7l-11.1-4l10.6-4zM339.4 172.2l.7-1l.6 1l.4 10.8l10.8 4.2l-11.2 4l-.6 11.5l-7-9.1l-10 3.1l-1-.5l6.5-9l-6.8-10l11.3 3.3zM148.5 215.2l1.2 0l-.4 2l-13.4 28l-.1 7l2.9 3l-5.6 13.7l-7 2.8l-7 5.5l-6.3 7l-8.2 12l-1.5 .3l-2-2.3l-.4-3l12.1-21l.2-1l-1.3-2l22-36l3.4-4.5zM33.9 220.2l9.2 6.5l10-6.7l-3.3 11.2l9 7l-.7 .8l-10.4 .2l-4.6 11l-4-11.2l-10 0l-1.1-.8l8.9-7zM318.4 221.2l.7-.9l9 6.4l9-6.4l.6 .9l-3.1 10l9 7l-.5 .7l-11 .4l-4 11.1l-4-11l-11-.5l-.5-.7l9-7z"
        fillRule="evenodd"
      />
    </svg>
  );
}
