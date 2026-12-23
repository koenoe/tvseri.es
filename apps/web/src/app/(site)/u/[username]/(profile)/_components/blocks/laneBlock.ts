import type { Profile } from '../../_data/profile';

/** `id`: the heading's, given only where a block is drawn a second time (`OwnerLaneColumns`) */
export type LaneBlockProps = Readonly<{ id?: string; profile: Profile }>;
