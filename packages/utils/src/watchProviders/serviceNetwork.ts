import { connectionServiceOf } from './connectionService';

/**
 * Networks whose series stream on a service you can pick in Settings, besides
 * the services that sync (`connectionServiceOf` knows those by name): the
 * other services that make their own series, and the channels of two that sync
 * (HBO Max, BBC iPlayer). By name, as TMDB has a network once per region.
 */
const SERVICE_NETWORKS = new Set([
  'bbc four',
  'bbc one',
  'bbc three',
  'bbc two',
  'crave',
  'crunchyroll',
  'globoplay',
  'hbo',
  'hulu',
  'peacock',
  'viaplay',
]);

/** No provider's id: a network has an id of its own, so its name decides */
const NO_ID = -1;

/** Whether a network's series are on a streaming service of the same house */
export const isServiceNetwork = (network: string): boolean => {
  const name = network.trim();
  return (
    SERVICE_NETWORKS.has(name.toLowerCase()) ||
    connectionServiceOf({ id: NO_ID, name }) !== null
  );
};
