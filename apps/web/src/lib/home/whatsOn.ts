import { pad2 } from '@/lib/format/pad2';

/** What's on's words: the remote's numbers and each channel's spoken name */

/** "01" … "06": the channel numbers on the remote */
export const channelNumber = (index: number) => pad2(index + 1);

/** A channel's name: "Channel 01, HBO: The Wire" */
export const channelLabel = (index: number, network: string, show: string) =>
  `Channel ${channelNumber(index)}, ${network}: ${show}`;

/** The remote's arrows and the channel list's name */
export const CHANNEL_UP = 'Channel up';
export const CHANNEL_DOWN = 'Channel down';
export const CHANNELS_LABEL = 'Channels';

/** On the screen's top edge: "CH 01" */
export const channelScreen = (number: string) => `CH ${number}`;

/** Beside Open, to the network's landing: "All on HBO" */
export const allOnLabel = (network: string) => `All on ${network}`;
