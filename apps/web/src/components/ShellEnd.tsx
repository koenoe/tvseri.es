const ID = 'shell-end';
const HREF = `#${ID}`;

/**
 * Holds the first paint until the static shell is parsed. Without it Chrome
 * paints whatever the parser has reached when it yields, and the layouts
 * anchored to an end move as the rest arrives: the header's right-hand row
 * (ml-auto) slides left as Search and the menu button parse, the show hero's
 * text (self-end) climbs as its lower rows parse. That is a real layout
 * shift on a slow device, and it failed the placeholder specs on CI.
 *
 * React's experimental channel does the same for its own shell
 * (`<link rel="expect" href="#_R_">`); the stable one we run leaves it out.
 * The link is hoisted into <head>; the marker closes <body>, so it is in the
 * static shell that is sent in one piece, never behind a streamed hole.
 * Browsers without `rel=expect` ignore it and paint as before.
 */
export default function ShellEnd() {
  return (
    <>
      {/* biome-ignore lint/suspicious/noUnknownAttribute: HTML's `blocking` (React's types have it; Biome's list doesn't yet) */}
      <link blocking="render" href={HREF} rel="expect" />
      <template id={ID} />
    </>
  );
}
