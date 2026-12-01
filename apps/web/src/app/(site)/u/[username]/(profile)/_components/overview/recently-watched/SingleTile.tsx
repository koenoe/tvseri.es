import { CAPTION_STACK_GAP } from '@/components/ui/tile/caption/captionStyles';
import PosterLink from '@/components/ui/tile/PosterLink';
import NewToYouTag from '../../blocks/NewToYouTag';

import Slot from './Slot';
import {
  NEW_TAG,
  NEW_TAG_TEXT,
  RECENT_POSTER,
  RECENT_POSTER_SIZES,
  type TileData,
  TileLabel,
} from './tiles';

const STACK = `flex flex-col ${CAPTION_STACK_GAP}`;

/** One episode on its own: the poster, its code and day, a link to the show */
export default function SingleTile({ tile }: Readonly<{ tile: TileData }>) {
  const episode = tile.episodes[0];
  const label = `${tile.title}, ${tile.range}`;
  return (
    <Slot>
      {tile.isNew ? (
        <NewToYouTag
          className={NEW_TAG}
          textClassName={NEW_TAG_TEXT}
          variant="art"
        />
      ) : null}
      <div className={STACK}>
        <PosterLink
          href={tile.href}
          label={label}
          look={RECENT_POSTER}
          poster={tile.poster}
          sizes={RECENT_POSTER_SIZES}
          title={tile.title}
        />
        {episode ? <TileLabel code={episode.code} when={episode.when} /> : null}
      </div>
    </Slot>
  );
}
