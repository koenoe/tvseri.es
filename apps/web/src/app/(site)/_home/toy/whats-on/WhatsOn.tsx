import { landingSlugForId } from '@tvseri.es/constants';
import type { WhatsOnChannel } from '@tvseri.es/schemas';
import Image from 'next/image';

import { pictureShade } from '@/components/ui/picture/pictureShade';
import { TitleArtShade } from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import { TOY_TITLE } from '@/lib/home/homeCopy';
import { channelLabel, channelNumber } from '@/lib/home/whatsOn';
import landingPath from '@/lib/routing/landingPath';
import ChannelCaption from './ChannelCaption';
import ChannelMark from './ChannelMark';
import WhatsOnRemote from './WhatsOnRemote';

const { backdrop: FEATURE_BACKDROP } = titleArt({ variant: 'feature' });

const CHANNEL_PICTURE = 'absolute inset-0';

/**
 * Everything is rendered here on the server; the remote island (which frames
 * the moment, for its label-row arrows) only picks which channel is on.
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
    label: channelLabel(index, channel.network.name, channel.series.title),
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
