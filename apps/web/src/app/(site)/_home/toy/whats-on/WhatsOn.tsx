import { landingSlugForId } from '@tvseri.es/constants';
import type { WhatsOnChannel } from '@tvseri.es/schemas';
import Image from 'next/image';

import { pictureShade } from '@/components/ui/picture/pictureShade';
import { TitleArtShade } from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import landingPath from '@/lib/routing/landingPath';
import { TOY_TITLE } from '../../homeCopy';
import ChannelCaption from './ChannelCaption';
import ChannelMark from './ChannelMark';
import { channelNumber } from './layout';
import WhatsOnRemote from './WhatsOnRemote';

const { backdrop: FEATURE_BACKDROP } = titleArt({ variant: 'feature' });

/** One channel's picture layer: its backdrop under its own shade, in its colour */
const CHANNEL_PICTURE = 'absolute inset-0';

/**
 * What's on: one show airing now per service, as a
 * TV you zap through. The screen on the left (backdrop, CH 01 and the
 * service, the show's logo, facts and actions), the six numbered channels on
 * the right under the remote's label row (the block's heading, with up/down).
 * Everything is rendered here on the server; the remote island (which
 * frames the moment, for its label-row arrows) only picks which channel is
 * on.
 */
export default function WhatsOn({
  channels,
}: Readonly<{ channels: ReadonlyArray<WhatsOnChannel> }>) {
  // each channel brings the Feature variant's shade, in its colour: they
  // cross-fade together
  const backdrops = channels.map(({ series }) => (
    <span
      className={CHANNEL_PICTURE}
      key={series.id}
      style={pictureShade(series.backdropColor)}
    >
      {series.backdropImage ? (
        <Image
          alt=""
          className={FEATURE_BACKDROP}
          fill
          sizes="(min-width: 1024px) 600px, 100vw"
          src={series.backdropImage}
        />
      ) : null}
      {/* "CH 01" and the network's white wordmark sit on the picture's
          top edge: the top layer too (an override) */}
      <TitleArtShade extra="top" variant="feature" />
    </span>
  ));
  const captions = channels.map((channel, index) => {
    const slug = landingSlugForId('network', channel.network.id);
    const networkHref = slug ? landingPath('network', slug) : undefined;
    const number = channelNumber(index);
    return (
      <ChannelCaption
        channel={channel}
        key={channel.series.id}
        networkHref={networkHref}
        number={number}
      />
    );
  });
  const rows = channels.map((channel, index) => ({
    label: `Channel ${channelNumber(index)}, ${channel.network.name}: ${channel.series.title}`,
    mark: <ChannelMark network={channel.network} />,
    network: channel.network.name,
    number: channelNumber(index),
    show: channel.series.title,
  }));

  return (
    <WhatsOnRemote
      backdrops={backdrops}
      captions={captions}
      rows={rows}
      title={TOY_TITLE['whats-on']}
    />
  );
}
